// api/routes/connectors.js (Phase 11, ONCE)
// Xero / QuickBooks plug-ins. Tokens are stored encrypted and never leave the server.
//   GET    /api/connectors?companyId=         one entry per provider for that company:
//                                             { provider, label, configured, status, last_sync_at, last_result, last_message }
//                                             status: 'not_connected' | 'connected' | 'needs_attention'
//                                             WITHOUT companyId: only the existing connections of every company you may see,
//                                             each as { company_id, provider, status, last_sync_at }   (admin, accountant, bookkeeper)
//   POST   /api/connectors/:provider/start    { companyId }  -> { url }  open it to sign in on the provider's page     (admin)
//   GET    /api/connectors/:provider/callback ?code&state    the provider sends the browser here; we answer with a
//                                             redirect back to the website (/admin/connectors?connected=... or ?error=...)
//   DELETE /api/connectors/:provider?companyId=             deletes the stored tokens                                  (admin)
//   POST   /api/connectors/:provider/sync     { companyId }  -> { added, updated, detail }       (admin, accountant, bookkeeper)
//
// The callback is the one route here that cannot carry a login token (the provider redirects the browser to it),
// so this file is "open" and adds the login checks itself. The callback is protected by the signed "state" ticket instead.
import { Router } from 'express'
import { z } from 'zod'
import { env } from '../lib/env.js'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { signTicket, verifyTicket } from '../lib/adminKey.js'
import { writeAudit } from '../lib/audit.js'
import { getProvider, providerIds, ProviderError } from '../lib/providers/index.js'
import { storeConnection, syncConnection, SyncError } from '../lib/syncService.js'
import { verifyToken } from '../middleware/verifyToken.js'
import { requireApproved } from '../middleware/requireApproved.js'
import { requireRole } from '../middleware/requireRole.js'

export const mount = '/api/connectors'
export const open = true
export const router = Router()

const STATE_SECONDS = 600
const STATE_PURPOSE = 'connector'
const auth = [verifyToken, requireApproved]
const staffOrAdmin = requireRole('admin', 'accountant', 'bookkeeper')

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    next(err)
  }
}

const uuid = z.string().uuid()
const companyBody = z.object({ companyId: uuid })
const listQuery = z.object({ companyId: uuid.optional() })
const deleteQuery = z.object({ companyId: uuid })

// ---------- who may touch which company ----------
// null = every company (admin); otherwise the ids of the companies this person imported
async function visibleCompanyIds(user) {
  if (user.role === 'admin') return null
  const { data, error } = await supabaseAdmin.from('company_staff').select('company_id').eq('staff_id', user.id)
  if (error) throw error
  return (data ?? []).map((r) => r.company_id)
}

async function canAccess(user, companyId) {
  if (user.role === 'admin') return true
  const { data, error } = await supabaseAdmin
    .from('company_staff')
    .select('company_id')
    .eq('company_id', companyId)
    .eq('staff_id', user.id)
    .maybeSingle()
  if (error) throw error
  return Boolean(data)
}

const companyExists = async (companyId) => {
  const { data, error } = await supabaseAdmin.from('companies').select('id').eq('id', companyId).maybeSingle()
  if (error) throw error
  return Boolean(data)
}

// Never select the *_enc columns in this file except inside syncService.
const SAFE_COLUMNS = 'id, company_id, provider, status, last_sync_at'

// ---------- list ----------
router.get(
  '/',
  ...auth,
  staffOrAdmin,
  handle(async (req, res) => {
    const { companyId } = listQuery.parse(req.query)

    if (!companyId) {
      const ids = await visibleCompanyIds(req.user)
      if (ids && ids.length === 0) return res.json([])
      let query = supabaseAdmin.from('connector_connections').select(SAFE_COLUMNS).limit(1000)
      if (ids) query = query.in('company_id', ids)
      const { data, error } = await query
      if (error) throw error
      return res.json((data ?? []).map(({ id, ...row }) => row))
    }

    if (!(await canAccess(req.user, companyId))) return res.status(404).json({ error: 'Company not found' })

    const { data: rows, error } = await supabaseAdmin
      .from('connector_connections')
      .select(SAFE_COLUMNS)
      .eq('company_id', companyId)
    if (error) throw error
    const byProvider = new Map((rows ?? []).map((r) => [r.provider, r]))

    // the most recent sync result of each connection, so the card can say what went wrong
    const latest = new Map()
    if (rows?.length) {
      const { data: logs, error: logError } = await supabaseAdmin
        .from('sync_logs')
        .select('connection_id, status, message, created_at')
        .in('connection_id', rows.map((r) => r.id))
        .order('created_at', { ascending: false })
        .limit(50)
      if (logError) throw logError
      for (const log of logs ?? []) if (!latest.has(log.connection_id)) latest.set(log.connection_id, log)
    }

    const out = []
    for (const id of providerIds()) {
      const provider = await getProvider(id)
      const row = byProvider.get(id)
      const log = row ? latest.get(row.id) : null
      out.push({
        provider: id,
        label: provider.label,
        configured: provider.isConfigured(),
        status: row?.status ?? 'not_connected',
        last_sync_at: row?.last_sync_at ?? null,
        last_result: log?.status ?? null,
        last_message: log?.message ?? null,
      })
    }
    res.json(out)
  }),
)

// ---------- start: returns the provider's sign-in address ----------
router.post(
  '/:provider/start',
  ...auth,
  requireRole('admin'),
  handle(async (req, res) => {
    const provider = await getProvider(req.params.provider)
    if (!provider) return res.status(404).json({ error: 'Unknown accounting app' })
    const { companyId } = companyBody.parse(req.body)
    if (!(await companyExists(companyId))) return res.status(404).json({ error: 'Company not found' })

    let url
    try {
      const state = signTicket({ purpose: STATE_PURPOSE, provider: provider.id, companyId, adminId: req.user.id }, STATE_SECONDS)
      url = provider.authUrl(state)
    } catch (err) {
      if (err instanceof ProviderError && err.code === 'not_configured') {
        return res.status(503).json({ error: err.message, code: 'not_configured' })
      }
      throw err
    }
    res.json({ url })
  }),
)

// ---------- callback: the provider sends the admin's browser here ----------
const backToWebsite = (res, params) => {
  const query = new URLSearchParams(params).toString()
  res.redirect(`${env.APP_URL.replace(/\/+$/, '')}/admin/connectors?${query}`)
}

router.get('/:provider/callback', async (req, res) => {
  try {
    const provider = await getProvider(req.params.provider)
    if (!provider) return backToWebsite(res, { error: 'failed' })

    const ticket = verifyTicket(typeof req.query.state === 'string' ? req.query.state : '')
    if (!ticket || ticket.purpose !== STATE_PURPOSE || ticket.provider !== provider.id) {
      return backToWebsite(res, { error: 'invalid_state' })
    }
    if (req.query.error || typeof req.query.code !== 'string' || !req.query.code) {
      return backToWebsite(res, { error: 'denied', companyId: ticket.companyId })
    }

    const tokens = await provider.exchangeCode(req.query.code, req.query)
    const connectionId = await storeConnection({ companyId: ticket.companyId, providerId: provider.id, tokens })
    await writeAudit(ticket.adminId, 'connector.connect', 'connector_connections', connectionId, {
      provider: provider.id,
      companyId: ticket.companyId,
    })
    backToWebsite(res, { connected: provider.id, companyId: ticket.companyId })
  } catch (err) {
    console.error(`[connectors] callback failed for ${req.params.provider}:`, err?.message ?? err) // never log tokens or codes
    backToWebsite(res, { error: 'failed' })
  }
})

// ---------- disconnect ----------
router.delete(
  '/:provider',
  ...auth,
  requireRole('admin'),
  handle(async (req, res) => {
    const provider = await getProvider(req.params.provider)
    if (!provider) return res.status(404).json({ error: 'Unknown accounting app' })
    const { companyId } = deleteQuery.parse(req.query)

    const { data: row, error } = await supabaseAdmin
      .from('connector_connections')
      .select('id')
      .eq('company_id', companyId)
      .eq('provider', provider.id)
      .maybeSingle()
    if (error) throw error
    if (!row) return res.json({ ok: true }) // already gone

    const { error: logError } = await supabaseAdmin.from('sync_logs').delete().eq('connection_id', row.id)
    if (logError) throw logError
    const { error: deleteError } = await supabaseAdmin.from('connector_connections').delete().eq('id', row.id)
    if (deleteError) throw deleteError

    await writeAudit(req.user.id, 'connector.disconnect', 'connector_connections', row.id, { provider: provider.id, companyId })
    res.json({ ok: true })
  }),
)

// ---------- sync now ----------
router.post(
  '/:provider/sync',
  ...auth,
  staffOrAdmin,
  handle(async (req, res) => {
    const provider = await getProvider(req.params.provider)
    if (!provider) return res.status(404).json({ error: 'Unknown accounting app' })
    const { companyId } = companyBody.parse(req.body)
    if (!(await canAccess(req.user, companyId))) return res.status(404).json({ error: 'Company not found' })

    try {
      const result = await syncConnection({ companyId, providerId: provider.id, actorId: req.user.id })
      res.json(result)
    } catch (err) {
      if (err instanceof SyncError) return res.status(err.status).json({ error: err.message, code: err.code })
      throw err
    }
  }),
)
