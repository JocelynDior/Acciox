// api/routes/dashboard.js (Phase 9, ONCE)
// Summary numbers for the home screens. Everything is read AS the signed-in person (req.db), so the database rules decide
// which companies and rows they can see. These routes only add up what the rules already allow.
//   GET /api/dashboard/admin   -> { pendingCount, users: { admin, accountant, bookkeeper, client }, companyCount,
//                                   proposalsPending, connectorsNeedingAttention }
//   GET /api/dashboard/staff   -> { proposalsPending, companies: [{ id, name, logo_url, last_updated, pendingProposals }],
//                                   recentProposals: [Proposal] }
//   GET /api/dashboard/client  -> { companies: [{ id, name, logo_url, last_updated }] }
// users.* counts ACTIVE accounts of each role. Needs an approved account (server.js default guard) plus the role below.
import { Router } from 'express'
import { requireRole } from '../middleware/requireRole.js'

export const mount = '/api/dashboard'
export const router = Router()

const RECENT_PROPOSALS = 5

// Throws if a query failed, otherwise returns the rows
const rows = ({ data, error }) => {
  if (error) throw error
  return data ?? []
}
const total = ({ count, error }) => {
  if (error) throw error
  return count ?? 0
}
const countOf = (query) => query.then(total)

// companies has no "updated" column, so "last updated" is the newest of: the latest transaction date,
// the latest connector sync, or (when there is nothing yet) the day the company was created.
// Also used by routes/client-views.js for the company summary.
export async function lastUpdatedByCompany(db, companies) {
  const ids = companies.map((c) => c.id)
  const result = new Map(companies.map((c) => [c.id, c.created_at ?? null]))
  if (ids.length === 0) return result

  const bump = (companyId, value) => {
    if (!value) return
    const current = result.get(companyId)
    if (!current || new Date(value) > new Date(current)) result.set(companyId, value)
  }

  const [transactions, syncs] = await Promise.all([
    db.from('transactions').select('company_id, date').in('company_id', ids).order('date', { ascending: false }).limit(1000),
    db.from('connector_connections').select('company_id, last_sync_at').in('company_id', ids),
  ])
  for (const t of rows(transactions)) bump(t.company_id, t.date)
  for (const c of rows(syncs)) bump(c.company_id, c.last_sync_at)
  return result
}

router.get('/admin', requireRole('admin'), async (req, res, next) => {
  try {
    const db = req.db
    const active = (role) => countOf(db.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'active').eq('role', role))
    const [pendingCount, admin, accountant, bookkeeper, client, companyCount, proposalsPending, connectorsNeedingAttention] = await Promise.all([
      countOf(db.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'pending')),
      active('admin'),
      active('accountant'),
      active('bookkeeper'),
      active('client'),
      countOf(db.from('companies').select('id', { count: 'exact', head: true })),
      countOf(db.from('proposals').select('id', { count: 'exact', head: true }).eq('status', 'pending')),
      countOf(db.from('connector_connections').select('id', { count: 'exact', head: true }).neq('status', 'connected')),
    ])
    res.json({ pendingCount, users: { admin, accountant, bookkeeper, client }, companyCount, proposalsPending, connectorsNeedingAttention })
  } catch (err) {
    next(err)
  }
})

router.get('/staff', requireRole('admin', 'accountant', 'bookkeeper'), async (req, res, next) => {
  try {
    const db = req.db
    const [companyRows, pendingRows, recent, proposalsPending] = await Promise.all([
      db.from('companies').select('id, name, logo_url, created_at').order('name'),
      db.from('proposals').select('company_id').eq('status', 'pending'),
      db
        .from('proposals')
        .select('id, company_id, kind, title, confidence, status, created_at')
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(RECENT_PROPOSALS),
      countOf(db.from('proposals').select('id', { count: 'exact', head: true }).eq('status', 'pending')),
    ])

    const companies = rows(companyRows)
    const updated = await lastUpdatedByCompany(db, companies)
    const perCompany = new Map()
    for (const p of rows(pendingRows)) perCompany.set(p.company_id, (perCompany.get(p.company_id) ?? 0) + 1)

    res.json({
      proposalsPending,
      companies: companies.map((c) => ({
        id: c.id,
        name: c.name,
        logo_url: c.logo_url,
        last_updated: updated.get(c.id) ?? null,
        pendingProposals: perCompany.get(c.id) ?? 0,
      })),
      recentProposals: rows(recent),
    })
  } catch (err) {
    next(err)
  }
})

router.get('/client', requireRole('client'), async (req, res, next) => {
  try {
    const companies = rows(await req.db.from('companies').select('id, name, logo_url, created_at').order('name'))
    const updated = await lastUpdatedByCompany(req.db, companies)
    res.json({
      companies: companies.map((c) => ({ id: c.id, name: c.name, logo_url: c.logo_url, last_updated: updated.get(c.id) ?? null })),
    })
  } catch (err) {
    next(err)
  }
})
