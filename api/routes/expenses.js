// api/routes/expenses.js (Phase 15, ONCE)
// Every path starts /api/expenses/companies/:companyId. Same access rule as payroll.
//   GET / POST { staffName, amount, category }     PATCH /:id { status: approved | rejected }
//   POST /:id/receipt { fileName, dataBase64 }     GET /:id/receipt -> { url } (short-lived)
import { Router } from 'express'
import { z } from 'zod'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { writeAudit } from '../lib/audit.js'
import { fail, guard, handle, uuid } from './payroll.js'

export const mount = '/api/expenses'
export const router = Router()

const db = supabaseAdmin
const BUCKET = 'receipts'
const MAX_BYTES = 10 * 1024 * 1024
const COLUMNS = 'id, company_id, staff_name, amount, category, receipt_url, status'

// the file's first bytes decide its type, not its name
export function receiptType(buf) {
  if (buf.subarray(0, 4).toString('hex') === '89504e47') return ['png', 'image/png']
  if (buf.subarray(0, 3).toString('hex') === 'ffd8ff') return ['jpg', 'image/jpeg']
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return ['webp', 'image/webp']
  if (buf.subarray(0, 5).toString() === '%PDF-') return ['pdf', 'application/pdf']
  return null
}

// only a submitted claim can be decided, and only once
export async function decideClaim(companyId, claimId, status) {
  const { data, error } = await db.from('expense_claims').update({ status }).eq('id', claimId).eq('company_id', companyId).eq('status', 'submitted').select(COLUMNS).maybeSingle()
  if (error) throw error
  if (!data) throw Object.assign(new Error('This claim was not found or has already been decided'), { status: 409 })
  return data
}

async function findClaim(req) {
  const id = uuid.parse(req.params.id)
  const { data, error } = await db.from('expense_claims').select(COLUMNS).eq('id', id).eq('company_id', req.company.id).maybeSingle()
  if (error) throw error
  return data
}

router.get('/companies/:companyId', guard, handle(async (req, res) => {
  const { data, error } = await db.from('expense_claims').select(COLUMNS).eq('company_id', req.company.id).limit(500)
  if (error) throw error
  res.json({ claims: data })
}))

router.post('/companies/:companyId', guard, handle(async (req, res) => {
  const body = z
    .object({ staffName: z.string().trim().min(1).max(200), amount: z.number().finite().positive().max(1e12), category: z.string().trim().min(1).max(100) })
    .parse(req.body)
  const { data, error } = await db
    .from('expense_claims')
    .insert({ company_id: req.company.id, staff_name: body.staffName, amount: body.amount, category: body.category, status: 'submitted' })
    .select(COLUMNS)
    .single()
  if (error) throw error
  await writeAudit(req.user.id, 'expense.add', 'expense_claim', data.id, { companyId: req.company.id })
  res.status(201).json({ claim: data })
}))

router.patch('/companies/:companyId/:id', guard, handle(async (req, res) => {
  const id = uuid.parse(req.params.id)
  const { status } = z.object({ status: z.enum(['approved', 'rejected']) }).parse(req.body)
  try {
    const claim = await decideClaim(req.company.id, id, status)
    await writeAudit(req.user.id, `expense.${status}`, 'expense_claim', id, { companyId: req.company.id })
    res.json({ claim })
  } catch (err) {
    if (err.status === 409) return fail(res, 409, 'already_decided', err.message)
    throw err
  }
}))

router.post('/companies/:companyId/:id/receipt', guard, handle(async (req, res) => {
  const claim = await findClaim(req)
  if (!claim) return fail(res, 404, 'not_found', 'Claim not found')
  if (claim.status !== 'submitted') return fail(res, 409, 'already_decided', 'A receipt cannot be changed after a decision')
  const body = z.object({ fileName: z.string().max(300), dataBase64: z.string().min(1) }).parse(req.body)
  const file = Buffer.from(body.dataBase64, 'base64')
  const type = receiptType(file)
  if (!type || file.length > MAX_BYTES) return fail(res, 400, 'bad_file', 'Use a PNG, JPEG, WebP or PDF file up to 10 MB')
  const path = `${req.company.id}/${claim.id}/receipt.${type[0]}`
  const upload = await db.storage.from(BUCKET).upload(path, file, { contentType: type[1], upsert: true })
  if (upload.error) throw upload.error
  const { error } = await db.from('expense_claims').update({ receipt_url: path }).eq('id', claim.id)
  if (error) throw error
  await writeAudit(req.user.id, 'expense.receipt', 'expense_claim', claim.id, { companyId: req.company.id })
  res.json({ ok: true })
}))

router.get('/companies/:companyId/:id/receipt', guard, handle(async (req, res) => {
  const claim = await findClaim(req)
  if (!claim?.receipt_url) return fail(res, 404, 'not_found', 'No receipt')
  const { data, error } = await db.storage.from(BUCKET).createSignedUrl(claim.receipt_url, 120)
  if (error) throw error
  res.json({ url: data.signedUrl })
}))
