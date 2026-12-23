// api/routes/spreadsheets.js (Phase 18, ONCE)
// Saved sheets. A sheet is either personal (only its owner) or belongs to a company (admin and the staff who imported it).
//   GET    /?companyId=  -> { spreadsheets: [{ id, title, updated_at }] }
//   GET    /:id          -> { spreadsheet: { id, company_id, title, data, updated_at } }
//   POST   / { title, data, companyId? } and PATCH /:id { title?, data? } -> { spreadsheet }
//   DELETE /:id
// Also exports the helpers used by the AI sheet tool and the sheet_edit applier.
import { Router } from 'express'
import { z } from 'zod'
import { requireRole } from '../middleware/requireRole.js'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { MAX_COLS, MAX_ROWS, parseRef } from '../../src/components/spreadsheet/formulaEngine.js'
import { fail, handle, uuid } from './payroll.js'

export const mount = '/api/spreadsheets'
export const router = Router()

const db = supabaseAdmin
const COLUMNS = 'id, company_id, owner_id, title, data, updated_at'
const MAX_CELLS = 20_000
const STAFF = ['admin', 'accountant', 'bookkeeper']
const must = ({ data, error }) => {
  if (error) throw error
  return data
}

const cell = z.object({
  v: z.union([z.string().max(5000), z.number().finite(), z.null()]),
  f: z.string().max(2000).nullable(),
  fmt: z.enum(['number', 'money', 'percent']).nullable().optional(),
  b: z.boolean().optional(),
})
const inGrid = (ref) => {
  const p = parseRef(ref)
  return Boolean(p) && p.col < MAX_COLS && p.row < MAX_ROWS
}
export const sheetData = z.object({
  rows: z.number().int().min(1).max(MAX_ROWS),
  cols: z.number().int().min(1).max(MAX_COLS),
  cells: z.record(z.string().refine(inGrid), cell).refine((c) => Object.keys(c).length <= MAX_CELLS, 'The sheet is too large'),
})
const title = z.string().trim().min(1).max(120)

export async function canUseCompany(user, companyId) {
  if (!STAFF.includes(user.role) || !uuid.safeParse(companyId).success) return false
  if (user.role === 'admin') return true
  return Boolean(must(await db.from('company_staff').select('company_id').eq('company_id', companyId).eq('staff_id', user.id).maybeSingle()))
}

// The sheet, if this person may use it right now. Otherwise null.
export async function findSheet(user, id) {
  if (!STAFF.includes(user.role) || !uuid.safeParse(id).success) return null
  const sheet = must(await db.from('spreadsheets').select(COLUMNS).eq('id', id).maybeSingle())
  if (!sheet) return null
  const ok = sheet.company_id ? await canUseCompany(user, sheet.company_id) : sheet.owner_id === user.id
  return ok ? sheet : null
}

// companyId = null lists the person's own sheets
export async function listSheets(user, companyId) {
  let query = db.from('spreadsheets').select('id, company_id, title, updated_at')
  query = companyId ? query.eq('company_id', companyId) : query.eq('owner_id', user.id).is('company_id', null)
  return must(await query.order('updated_at', { ascending: false }).limit(200)) ?? []
}

export async function updateSheet(id, changes) {
  return must(await db.from('spreadsheets').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', id).select(COLUMNS).single())
}

router.use(requireRole(STAFF))

router.get('/', handle(async (req, res) => {
  const companyId = req.query.companyId ?? null
  if (companyId && !(await canUseCompany(req.user, companyId))) return fail(res, 403, 'not_allowed', 'Not allowed')
  res.json({ spreadsheets: await listSheets(req.user, companyId) })
}))

router.get('/:id', handle(async (req, res) => {
  const spreadsheet = await findSheet(req.user, req.params.id)
  if (!spreadsheet) return fail(res, 404, 'not_found', 'Sheet not found')
  res.json({ spreadsheet })
}))

router.post('/', handle(async (req, res) => {
  const body = z.object({ title, data: sheetData, companyId: uuid.optional() }).safeParse(req.body)
  if (!body.success) return fail(res, 400, 'invalid', 'The sheet is not valid or is too large')
  const { companyId = null, ...fields } = body.data
  if (companyId && !(await canUseCompany(req.user, companyId))) return fail(res, 403, 'not_allowed', 'Not allowed')
  const spreadsheet = must(await db.from('spreadsheets').insert({ ...fields, company_id: companyId, owner_id: req.user.id }).select(COLUMNS).single())
  res.status(201).json({ spreadsheet })
}))

router.patch('/:id', handle(async (req, res) => {
  const body = z.object({ title: title.optional(), data: sheetData.optional() }).safeParse(req.body)
  if (!body.success || !Object.keys(body.data).length) return fail(res, 400, 'invalid', 'The sheet is not valid or is too large')
  const sheet = await findSheet(req.user, req.params.id)
  if (!sheet) return fail(res, 404, 'not_found', 'Sheet not found')
  res.json({ spreadsheet: await updateSheet(sheet.id, body.data) })
}))

router.delete('/:id', handle(async (req, res) => {
  const sheet = await findSheet(req.user, req.params.id)
  if (!sheet) return fail(res, 404, 'not_found', 'Sheet not found')
  must(await db.from('spreadsheets').delete().eq('id', sheet.id))
  res.json({ ok: true })
}))
