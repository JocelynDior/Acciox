// api/routes/payroll.js (Phase 15, ONCE)
// Every path starts /api/payroll/companies/:companyId. Admin, or accountants/bookkeepers who imported the company.
//   GET/POST .../employees     PATCH .../employees/:id
//   GET/POST .../runs          PATCH .../runs/:runId { status }   (draft -> approved -> paid)
//   GET      .../runs/:runId/lines
// Also exports the company guard (used by expenses and reports) and createRun (used by the applier).
import { Router } from 'express'
import { z } from 'zod'
import { requireRole } from '../middleware/requireRole.js'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { writeAudit } from '../lib/audit.js'

export const mount = '/api/payroll'
export const router = Router()

const db = supabaseAdmin
const EMPLOYEE_COLUMNS = 'id, company_id, name, job_title, pay_type, base_pay, active'
const RUN_COLUMNS = 'id, company_id, period_start, period_end, status'
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100

export const uuid = z.string().uuid()
export const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), 'Not a real date')

export const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    next(err)
  }
}
export const fail = (res, status, code, error) => res.status(status).json({ error, code })

async function checkCompany(req, res, next) {
  try {
    const id = uuid.safeParse(req.params.companyId)
    if (!id.success) return fail(res, 404, 'not_found', 'Company not found')
    const { data: company, error } = await db.from('companies').select('id, currency').eq('id', id.data).maybeSingle()
    if (error) throw error
    if (!company) return fail(res, 404, 'not_found', 'Company not found')
    if (req.user.role !== 'admin') {
      const { data: link, error: linkError } = await db.from('company_staff').select('company_id').eq('company_id', company.id).eq('staff_id', req.user.id).maybeSingle()
      if (linkError) throw linkError
      if (!link) return fail(res, 403, 'not_allowed', 'Not allowed')
    }
    req.company = company
    next()
  } catch (err) {
    next(err)
  }
}
export const guard = [requireRole('admin', 'accountant', 'bookkeeper'), checkCompany]

const money = z.number().finite().min(0).max(1e12)
const employee = z.object({
  name: z.string().trim().min(1).max(200),
  job_title: z.string().trim().max(200).optional(),
  pay_type: z.enum(['salary', 'hourly']),
  base_pay: money,
  active: z.boolean().optional(),
})

export const runInput = z
  .object({
    periodStart: date,
    periodEnd: date,
    lines: z
      .array(z.object({ employeeId: uuid, gross: money, deductions: z.object({ tax: money, pension: money, other: money }), net: money }))
      .min(1)
      .max(500),
  })
  .refine((r) => r.periodStart <= r.periodEnd, 'The period start is after the end')
  .refine((r) => new Set(r.lines.map((l) => l.employeeId)).size === r.lines.length, 'An employee is listed twice')
  .refine((r) => r.lines.every((l) => Math.abs(l.gross - l.deductions.tax - l.deductions.pension - l.deductions.other - l.net) < 0.01), 'Net pay does not match gross minus deductions')

// always creates a DRAFT run
export async function createRun(companyId, input) {
  const run = runInput.parse(input)
  const ids = run.lines.map((l) => l.employeeId)
  const found = await db.from('employees').select('id').eq('company_id', companyId).in('id', ids)
  if (found.error) throw found.error
  if (found.data.length !== ids.length) throw Object.assign(new Error('An employee does not belong to this company'), { status: 400 })

  const created = await db.from('payroll_runs').insert({ company_id: companyId, period_start: run.periodStart, period_end: run.periodEnd, status: 'draft' }).select(RUN_COLUMNS).single()
  if (created.error) throw created.error
  const lines = run.lines.map((l) => ({ run_id: created.data.id, employee_id: l.employeeId, gross: round2(l.gross), deductions: l.deductions, net: round2(l.net) }))
  const { error } = await db.from('payroll_lines').insert(lines)
  if (error) {
    await db.from('payroll_runs').delete().eq('id', created.data.id) // no half-made runs
    throw error
  }
  return created.data
}

router.get('/companies/:companyId/employees', guard, handle(async (req, res) => {
  const { data, error } = await db.from('employees').select(EMPLOYEE_COLUMNS).eq('company_id', req.company.id).order('name')
  if (error) throw error
  res.json({ employees: data })
}))

router.post('/companies/:companyId/employees', guard, handle(async (req, res) => {
  const body = employee.parse(req.body)
  const { data, error } = await db.from('employees').insert({ ...body, company_id: req.company.id }).select(EMPLOYEE_COLUMNS).single()
  if (error) throw error
  await writeAudit(req.user.id, 'employee.add', 'employee', data.id, { companyId: req.company.id })
  res.status(201).json({ employee: data })
}))

router.patch('/companies/:companyId/employees/:id', guard, handle(async (req, res) => {
  const id = uuid.parse(req.params.id)
  const body = employee.partial().parse(req.body)
  const { data, error } = await db.from('employees').update(body).eq('id', id).eq('company_id', req.company.id).select(EMPLOYEE_COLUMNS).maybeSingle()
  if (error) throw error
  if (!data) return fail(res, 404, 'not_found', 'Employee not found')
  await writeAudit(req.user.id, 'employee.edit', 'employee', id, { companyId: req.company.id })
  res.json({ employee: data })
}))

router.get('/companies/:companyId/runs', guard, handle(async (req, res) => {
  const runs = await db.from('payroll_runs').select(RUN_COLUMNS).eq('company_id', req.company.id).order('period_start', { ascending: false }).limit(100)
  if (runs.error) throw runs.error
  const ids = runs.data.map((r) => r.id)
  const lines = ids.length ? await db.from('payroll_lines').select('run_id, gross, net').in('run_id', ids) : { data: [] }
  if (lines.error) throw lines.error
  res.json({
    runs: runs.data.map((r) => {
      const own = lines.data.filter((l) => l.run_id === r.id)
      const sum = (key) => round2(own.reduce((s, l) => s + Number(l[key]), 0))
      return { ...r, employees: own.length, totals: { gross: sum('gross'), net: sum('net'), deductions: round2(sum('gross') - sum('net')) } }
    }),
  })
}))

router.post('/companies/:companyId/runs', guard, handle(async (req, res) => {
  const run = await createRun(req.company.id, req.body)
  await writeAudit(req.user.id, 'payroll.create', 'payroll_run', run.id, { companyId: req.company.id })
  res.status(201).json({ run })
}))

router.patch('/companies/:companyId/runs/:runId', guard, handle(async (req, res) => {
  const id = uuid.parse(req.params.runId)
  const { status } = z.object({ status: z.enum(['approved', 'paid']) }).parse(req.body)
  const before = status === 'approved' ? 'draft' : 'approved'
  const { data, error } = await db.from('payroll_runs').update({ status }).eq('id', id).eq('company_id', req.company.id).eq('status', before).select(RUN_COLUMNS).maybeSingle()
  if (error) throw error
  if (!data) return fail(res, 409, 'wrong_status', `Only a ${before} pay run can be marked ${status}`)
  await writeAudit(req.user.id, `payroll.${status}`, 'payroll_run', id, { companyId: req.company.id })
  res.json({ run: data })
}))

router.get('/companies/:companyId/runs/:runId/lines', guard, handle(async (req, res) => {
  const id = uuid.parse(req.params.runId)
  const run = await db.from('payroll_runs').select('id').eq('id', id).eq('company_id', req.company.id).maybeSingle()
  if (run.error) throw run.error
  if (!run.data) return fail(res, 404, 'not_found', 'Pay run not found')
  const lines = await db.from('payroll_lines').select('run_id, employee_id, gross, deductions, net').eq('run_id', id)
  if (lines.error) throw lines.error
  const people = await db.from('employees').select('id, name, job_title').eq('company_id', req.company.id)
  if (people.error) throw people.error
  const byId = new Map(people.data.map((p) => [p.id, p]))
  res.json({ lines: lines.data.map((l) => ({ ...l, id: l.employee_id, name: byId.get(l.employee_id)?.name ?? '', job_title: byId.get(l.employee_id)?.job_title ?? '' })) })
}))
