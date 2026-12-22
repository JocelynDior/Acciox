// api/routes/tax-reports.js (Phase 16, ONCE)
// The tax report library. Admin and accountants write, bookkeepers read, clients never see it.
// Life of a report: draft -> pending (submitted) -> active (admin approves) -> archived. One active per country and year.
//   GET    /                 ?country=&year=&status=      -> { reports: [{ ...report, openWarnings }] }
//   GET    /:id              -> { report, warnings }
//   POST   /                 { title, country, taxYear, notes? }
//   PATCH  /:id              { title?, country?, taxYear?, notes? }
//   POST   /:id/submit       /:id/approve (admin)    /:id/archive    /:id/check
//   POST   /:id/warnings/:warningId/resolve
// An accountant who changes an active report sends it back to draft, so it is approved again before it is used.
import { Router } from 'express'
import { z } from 'zod'
import { requireRole } from '../middleware/requireRole.js'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { writeAudit } from '../lib/audit.js'
import { checkTaxReport } from '../ai/taxCheck.js'
import { fail, handle, uuid } from './payroll.js'

export const mount = '/api/tax-reports'
export const router = Router()

const db = supabaseAdmin
const COLUMNS = 'id, title, country, tax_year, notes, status, created_by, approved_by, updated_at'
const WARNING_COLUMNS = 'id, tax_report_id, severity, message, quoted_lines, resolved, created_at'

const read = requireRole('admin', 'accountant', 'bookkeeper')
const write = requireRole('admin', 'accountant')

const country = z.string().trim().regex(/^[A-Za-z]{2}$/, 'Use a 2-letter country code').transform((v) => v.toUpperCase())
const year = z.coerce.number().int().min(2000).max(2100)
const fields = z.object({ title: z.string().trim().min(1).max(200), country, taxYear: year, notes: z.string().max(50_000) })
const listQuery = z.object({ country: country.optional(), year: year.optional(), status: z.enum(['draft', 'pending', 'active', 'archived']).optional() })

async function find(req, res) {
  const id = uuid.safeParse(req.params.id)
  if (id.success) {
    const { data, error } = await db.from('tax_reports').select(COLUMNS).eq('id', id.data).maybeSingle()
    if (error) throw error
    if (data) return data
  }
  fail(res, 404, 'not_found', 'Tax report not found')
  return null
}

async function warningsOf(reportId) {
  const { data, error } = await db.from('tax_report_warnings').select(WARNING_COLUMNS).eq('tax_report_id', reportId).order('created_at', { ascending: true })
  if (error) throw error
  return data ?? []
}

// replaces the open warnings; one a person already resolved does not come back. A failed check never blocks saving.
async function runCheck(report) {
  try {
    const found = await checkTaxReport(report)
    const signature = (w) => JSON.stringify([...(w.quoted_lines ?? [])].sort())
    const done = new Set((await warningsOf(report.id)).filter((w) => w.resolved).map(signature))
    const removed = await db.from('tax_report_warnings').delete().eq('tax_report_id', report.id).eq('resolved', false)
    if (removed.error) throw removed.error
    const fresh = found.filter((w) => !done.has(signature(w))).map((w) => ({ ...w, tax_report_id: report.id, resolved: false }))
    if (fresh.length) {
      const added = await db.from('tax_report_warnings').insert(fresh)
      if (added.error) throw added.error
    }
    return true
  } catch (err) {
    console.error('[tax] check failed:', err?.message ?? err)
    return false
  }
}

const answer = async (res, report, status = 200, extra = {}) => res.status(status).json({ report, warnings: await warningsOf(report.id), ...extra })

async function update(id, changes) {
  const { data, error } = await db.from('tax_reports').update(changes).eq('id', id).select(COLUMNS).single()
  if (error) throw error
  return data
}

router.get('/', read, handle(async (req, res) => {
  const q = listQuery.safeParse(req.query)
  if (!q.success) return fail(res, 400, 'bad_query', 'Check the filters and try again')
  let query = db.from('tax_reports').select(COLUMNS)
  if (q.data.country) query = query.eq('country', q.data.country)
  if (q.data.year) query = query.eq('tax_year', q.data.year)
  if (q.data.status) query = query.eq('status', q.data.status)
  const { data, error } = await query.order('tax_year', { ascending: false }).order('country').limit(500)
  if (error) throw error
  const ids = data.map((r) => r.id)
  const open = ids.length ? await db.from('tax_report_warnings').select('tax_report_id').in('tax_report_id', ids).eq('resolved', false) : { data: [] }
  if (open.error) throw open.error
  res.json({ reports: data.map((r) => ({ ...r, openWarnings: open.data.filter((w) => w.tax_report_id === r.id).length })) })
}))

router.get('/:id', read, handle(async (req, res) => {
  const report = await find(req, res)
  if (report) await answer(res, report)
}))

router.post('/', write, handle(async (req, res) => {
  const body = fields.extend({ notes: fields.shape.notes.default('') }).parse(req.body)
  const { data, error } = await db
    .from('tax_reports')
    .insert({ title: body.title, country: body.country, tax_year: body.taxYear, notes: body.notes, status: 'draft', created_by: req.user.id })
    .select(COLUMNS)
    .single()
  if (error) throw error
  await writeAudit(req.user.id, 'tax_report.create', 'tax_report', data.id, { country: data.country, year: data.tax_year })
  const checked = await runCheck(data)
  await answer(res, data, 201, { checked })
}))

router.patch('/:id', write, handle(async (req, res) => {
  const body = fields.partial().parse(req.body)
  const report = await find(req, res)
  if (!report) return
  if (report.status === 'archived') return fail(res, 409, 'archived', 'An archived report cannot be changed')

  const changes = {}
  if (body.title !== undefined) changes.title = body.title
  if (body.country !== undefined) changes.country = body.country
  if (body.taxYear !== undefined) changes.tax_year = body.taxYear
  if (body.notes !== undefined) changes.notes = body.notes
  if (!Object.keys(changes).length) return fail(res, 400, 'invalid', 'Nothing to change')
  const moved = (changes.country ?? report.country) !== report.country || (changes.tax_year ?? report.tax_year) !== report.tax_year
  if (req.user.role !== 'admin' && report.status !== 'draft') Object.assign(changes, { status: 'draft', approved_by: null })
  // an admin moving an active report must approve it again: there may already be one active there
  else if (report.status === 'active' && moved) Object.assign(changes, { status: 'draft', approved_by: null })

  const saved = await update(report.id, changes)
  await writeAudit(req.user.id, 'tax_report.edit', 'tax_report', report.id, { changed: Object.keys(changes), from: report.status, to: saved.status })
  const checked = body.notes === undefined ? undefined : await runCheck(saved)
  await answer(res, saved, 200, { checked })
}))

router.post('/:id/submit', write, handle(async (req, res) => {
  const report = await find(req, res)
  if (!report) return
  if (report.status !== 'draft') return fail(res, 409, 'wrong_status', 'Only a draft can be submitted')
  if (!report.notes?.trim()) return fail(res, 400, 'empty', 'Write the notes first')
  const saved = await update(report.id, { status: 'pending' })
  await writeAudit(req.user.id, 'tax_report.submit', 'tax_report', report.id, {})
  await answer(res, saved)
}))

router.post('/:id/approve', requireRole('admin'), handle(async (req, res) => {
  const report = await find(req, res)
  if (!report) return
  if (report.status !== 'pending') return fail(res, 409, 'wrong_status', 'Only a submitted report can be approved')

  // the old active report for this country and year makes way
  const old = await db.from('tax_reports').update({ status: 'archived' }).eq('country', report.country).eq('tax_year', report.tax_year).eq('status', 'active').select('id')
  if (old.error) throw old.error
  let saved
  try {
    saved = await update(report.id, { status: 'active', approved_by: req.user.id })
  } catch (err) {
    const ids = old.data.map((r) => r.id)
    if (ids.length) await db.from('tax_reports').update({ status: 'active' }).in('id', ids) // put it back
    throw err
  }
  await writeAudit(req.user.id, 'tax_report.approve', 'tax_report', report.id, { replaced: old.data.map((r) => r.id) })
  await answer(res, saved)
}))

router.post('/:id/archive', write, handle(async (req, res) => {
  const report = await find(req, res)
  if (!report) return
  if (report.status === 'archived') return fail(res, 409, 'wrong_status', 'This report is already archived')
  if (report.status === 'active' && req.user.role !== 'admin') return fail(res, 403, 'not_allowed', 'Only an admin can archive an active report')
  const saved = await update(report.id, { status: 'archived' })
  await writeAudit(req.user.id, 'tax_report.archive', 'tax_report', report.id, { from: report.status })
  await answer(res, saved)
}))

router.post('/:id/check', write, handle(async (req, res) => {
  const report = await find(req, res)
  if (!report) return
  if (!(await runCheck(report))) return fail(res, 502, 'check_failed', 'The check could not finish. Please try again.')
  await answer(res, report)
}))

router.post('/:id/warnings/:warningId/resolve', write, handle(async (req, res) => {
  const report = await find(req, res)
  if (!report) return
  const warningId = uuid.safeParse(req.params.warningId)
  if (!warningId.success) return fail(res, 404, 'not_found', 'Warning not found')
  const { data, error } = await db.from('tax_report_warnings').update({ resolved: true }).eq('id', warningId.data).eq('tax_report_id', report.id).select('id')
  if (error) throw error
  if (!data.length) return fail(res, 404, 'not_found', 'Warning not found')
  await writeAudit(req.user.id, 'tax_report.warning_resolved', 'tax_report', report.id, { warningId: warningId.data })
  await answer(res, report)
}))
