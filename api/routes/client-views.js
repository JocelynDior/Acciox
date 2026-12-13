// api/routes/client-views.js (Phase 9, ONCE)
// Read-only data for CLIENTS. A client only ever gets companies listed for them in company_clients, and only these safe views:
//   GET /api/client/companies                   -> [{ id, name, logo_url, currency }]
//   GET /api/client/companies/:id/summary       -> { revenue, expenses, profit, cash, openInvoices, lastUpdated }
//   GET /api/client/reports?companyId=          -> [{ id, title, period, created_at, data }]   only reports an accountant approved
//   GET /api/client/advice?companyId=           -> [{ id, title, body, created_at }]           only advice an accountant approved
// Clients cannot read the raw books, so these routes read with the service role but ONLY after checking the company is theirs.
// Reports and advice notes are stored as proposals (kind report_draft / advice_draft); "applied" means a person approved and published them.
// revenue / expenses / profit cover the current calendar year. cash is the total of the bank lines.
import { Router } from 'express'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { requireRole } from '../middleware/requireRole.js'
import { lastUpdatedByCompany } from './dashboard.js'

export const mount = '/api/client'
export const router = Router()
router.use(requireRole('client'))

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PAGE = 1000
const MAX_PAGES = 50
const MAX_LIST = 50

const rows = ({ data, error }) => {
  if (error) throw error
  return data ?? []
}
const round2 = (n) => Math.round(n * 100) / 100

// The ids of the companies shared with this client. Everything below is limited to these.
async function companyIdsFor(userId) {
  const list = rows(await supabaseAdmin.from('company_clients').select('company_id').eq('client_id', userId))
  return list.map((r) => r.company_id)
}

// Checks :id / ?companyId= is a real id AND one of the client's own. Sends the error itself and returns null if not.
async function ownCompany(req, res, raw) {
  const id = String(raw ?? '')
  if (!UUID.test(id)) {
    res.status(400).json({ error: 'Invalid company' })
    return null
  }
  const ids = await companyIdsFor(req.user.id)
  if (!ids.includes(id)) {
    res.status(404).json({ error: 'Not found' }) // same answer for "does not exist" and "not yours"
    return null
  }
  return id
}

// Adds up one column, a page of 1000 rows at a time (the most Supabase returns in one request)
async function sumRows(buildQuery, column, predicate = () => true) {
  let sum = 0
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const batch = rows(await buildQuery().range(page * PAGE, page * PAGE + PAGE - 1))
    for (const row of batch) {
      const n = Number(row[column])
      if (Number.isFinite(n) && predicate(n)) sum += n
    }
    if (batch.length < PAGE) break
  }
  return sum
}

router.get('/companies', async (req, res, next) => {
  try {
    const ids = await companyIdsFor(req.user.id)
    if (ids.length === 0) return res.json([])
    const list = rows(await supabaseAdmin.from('companies').select('id, name, logo_url, currency').in('id', ids).order('name'))
    res.json(list)
  } catch (err) {
    next(err)
  }
})

router.get('/companies/:id/summary', async (req, res, next) => {
  try {
    const id = await ownCompany(req, res, req.params.id)
    if (!id) return

    const yearStart = `${new Date().getFullYear()}-01-01`
    const posted = () => supabaseAdmin.from('transactions').select('amount').eq('company_id', id).eq('status', 'posted').gte('date', yearStart).order('id')
    const bank = () => supabaseAdmin.from('bank_lines').select('amount').eq('company_id', id).order('id')

    const [revenue, outgoing, cash, open, company] = await Promise.all([
      sumRows(posted, 'amount', (n) => n > 0),
      sumRows(posted, 'amount', (n) => n < 0),
      sumRows(bank, 'amount'),
      supabaseAdmin.from('invoices').select('id', { count: 'exact', head: true }).eq('company_id', id).in('status', ['sent', 'overdue']),
      supabaseAdmin.from('companies').select('id, created_at').eq('id', id).maybeSingle(),
    ])
    if (open.error) throw open.error

    const updated = await lastUpdatedByCompany(supabaseAdmin, company.data ? [company.data] : [])
    res.json({
      revenue: round2(revenue),
      expenses: round2(Math.abs(outgoing)),
      profit: round2(revenue + outgoing),
      cash: round2(cash),
      openInvoices: open.count ?? 0,
      lastUpdated: updated.get(id) ?? null,
    })
  } catch (err) {
    next(err)
  }
})

router.get('/reports', async (req, res, next) => {
  try {
    const id = await ownCompany(req, res, req.query.companyId)
    if (!id) return
    const list = rows(
      await supabaseAdmin
        .from('proposals')
        .select('id, title, payload, created_at, reviewed_at')
        .eq('company_id', id)
        .eq('kind', 'report_draft')
        .eq('status', 'applied')
        .order('created_at', { ascending: false })
        .limit(MAX_LIST),
    )
    res.json(
      list.map((p) => ({
        id: p.id,
        title: p.payload?.title ?? p.title,
        period: p.payload?.period ?? null,
        created_at: p.reviewed_at ?? p.created_at,
        data: p.payload?.data ?? null,
      })),
    )
  } catch (err) {
    next(err)
  }
})

router.get('/advice', async (req, res, next) => {
  try {
    const id = await ownCompany(req, res, req.query.companyId)
    if (!id) return
    const list = rows(
      await supabaseAdmin
        .from('proposals')
        .select('id, title, payload, created_at, reviewed_at')
        .eq('company_id', id)
        .eq('kind', 'advice_draft')
        .eq('status', 'applied')
        .order('created_at', { ascending: false })
        .limit(MAX_LIST),
    )
    res.json(
      list.map((p) => ({
        id: p.id,
        title: p.payload?.title ?? p.title,
        body: p.payload?.body ?? '',
        created_at: p.reviewed_at ?? p.created_at,
      })),
    )
  } catch (err) {
    next(err)
  }
})
