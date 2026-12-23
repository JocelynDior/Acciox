// api/routes/account.js (Phase 18)
//   GET  /api/account/export            everything stored about the caller, as JSON
//   GET  /api/account/deletion-request  -> { requested }
//   POST /api/account/deletion-request  tells every admin; an admin does the deleting in User management
// There is no table for requests (the schema is fixed), so the admin notification is the record.
import { Router } from 'express'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { writeAudit } from '../lib/audit.js'

export const mount = '/api/account'
export const router = Router()
export const allowPending = true

const KIND = 'account_delete_request'
const linkFor = (userId) => `/admin/users?request=${userId}`

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    next(err)
  }
}

// table -> the column that holds the person's id
const EXPORTS = {
  profiles: 'id',
  company_clients: 'client_id',
  company_staff: 'staff_id',
  conversation_members: 'user_id',
  messages: 'sender_id',
  notifications: 'user_id',
  spreadsheets: 'owner_id',
  ai_runs: 'user_id',
  audit_logs: 'actor_id',
}

// reads in pages, because one query returns at most 1000 rows
async function allRows(table, column, userId) {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabaseAdmin.from(table).select('*').eq(column, userId).range(from, from + 999)
    if (error) throw error
    rows.push(...data)
    if (data.length < 1000) return rows
  }
}

router.get(
  '/export',
  handle(async (req, res) => {
    const out = { exported_at: new Date().toISOString() }
    for (const [table, column] of Object.entries(EXPORTS)) out[table] = await allRows(table, column, req.user.id)
    await writeAudit(req.user.id, 'account.export', 'profile', req.user.id)
    res.json(out)
  }),
)

async function alreadyRequested(userId) {
  const { data, error } = await supabaseAdmin.from('notifications').select('id').eq('kind', KIND).eq('link', linkFor(userId)).limit(1)
  if (error) throw error
  return data.length > 0
}

router.get(
  '/deletion-request',
  handle(async (req, res) => res.json({ requested: await alreadyRequested(req.user.id) })),
)

router.post(
  '/deletion-request',
  handle(async (req, res) => {
    if (await alreadyRequested(req.user.id)) return res.json({ requested: true })
    const { data: admins, error } = await supabaseAdmin.from('profiles').select('id').eq('role', 'admin').eq('status', 'active')
    if (error) throw error
    if (!admins.length) return res.status(503).json({ error: 'No admin is available to review the request' })
    const { error: insertError } = await supabaseAdmin.from('notifications').insert(
      admins.map((a) => ({
        user_id: a.id,
        kind: KIND,
        title: 'Account deletion requested',
        body: `${req.user.name || req.user.email} (${req.user.email}) asked for their account to be deleted.`,
        link: linkFor(req.user.id),
      })),
    )
    if (insertError) throw insertError
    await writeAudit(req.user.id, 'account.delete_request', 'profile', req.user.id)
    res.status(201).json({ requested: true })
  }),
)
