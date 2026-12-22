// api/ai/tools/payroll.js (Phase 15, ONCE)
//   get_employees     (read)     staff only: salaries are never shown to clients
//   prepare_payroll   (propose)  -> 'payroll_run' proposal. Net pay is worked out here, never taken from the model.
import { canSeeCompany } from './companySummary.js'

const STAFF = ['admin', 'accountant', 'bookkeeper']
const BOOKS = ['accountant', 'bookkeeper']
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100

// shared by the other Phase 15 tool files
export function companyFor(args, ctx, roles = STAFF) {
  if (!roles.includes(ctx.role)) throw new Error('This person is not allowed to do that')
  if (!args.companyId || !canSeeCompany(ctx, args.companyId)) throw new Error('You do not have access to that company')
  return args.companyId
}
export const confidence = (v) => (Number.isFinite(Number(v)) ? Math.min(100, Math.max(0, Math.round(Number(v)))) : 50)
export const words = (v, label, max) => {
  const s = String(v ?? '').trim().slice(0, max)
  if (!s) throw new Error(`${label} is required`)
  return s
}
export const realDate = (v, label) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) throw new Error(`${label} must be a date like 2026-01-31`)
  return v
}
export const passed = (...names) => names.map((name) => ({ name, passed: true }))
export const waiting = (proposal) => ({ proposed: true, proposalId: proposal?.id ?? null, confidence: proposal?.confidence ?? null, note: 'An accountant or bookkeeper must approve this before anything changes.' })

const getEmployees = {
  name: 'get_employees',
  description: "List a company's active employees: id, name, job title, pay type and base pay. Read only.",
  access: 'read',
  parameters: { type: 'object', properties: { companyId: { type: 'string' } }, required: ['companyId'] },
  run: async (args, ctx) => {
    const companyId = companyFor(args, ctx)
    const { data, error } = await ctx.db.from('employees').select('id, name, job_title, pay_type, base_pay').eq('company_id', companyId).eq('active', true).order('name').limit(200)
    if (error) throw new Error('Could not read the employees')
    return { employees: data }
  },
}

const amount = (v, label) => {
  const n = Number(v ?? 0)
  if (!Number.isFinite(n) || n < 0) throw new Error(`${label} must be zero or more`)
  return round2(n)
}

const preparePayroll = {
  name: 'prepare_payroll',
  description:
    'Suggest a pay run. It does NOT pay or create anything until an accountant or bookkeeper approves it, and then it is only a draft. ' +
    'Use employee ids from get_employees. Never invent tax: if there is no tax report to quote, send tax 0 and say in reason that tax needs a tax report. ' +
    'For hourly staff, only use hours the person gave you.',
  access: 'propose',
  parameters: {
    type: 'object',
    properties: {
      companyId: { type: 'string' },
      periodStart: { type: 'string', description: 'YYYY-MM-DD' },
      periodEnd: { type: 'string', description: 'YYYY-MM-DD' },
      lines: {
        type: 'array',
        items: {
          type: 'object',
          properties: { employeeId: { type: 'string' }, gross: { type: 'number' }, tax: { type: 'number' }, pension: { type: 'number' }, other: { type: 'number' } },
          required: ['employeeId', 'gross'],
        },
      },
      sources: { type: 'array', description: 'Quotes from the tax report behind the tax figures', items: { type: 'object', properties: { taxReportId: { type: 'string' }, quote: { type: 'string' } }, required: ['quote'] } },
      reason: { type: 'string' },
      confidence: { type: 'number', description: '0 to 100' },
    },
    required: ['companyId', 'periodStart', 'periodEnd', 'lines', 'reason', 'confidence'],
  },
  run: async (args, ctx) => {
    const companyId = companyFor(args, ctx, BOOKS)
    const periodStart = realDate(args.periodStart, 'periodStart')
    const periodEnd = realDate(args.periodEnd, 'periodEnd')
    if (periodStart > periodEnd) throw new Error('The period start is after the end')
    if (!args.lines?.length || args.lines.length > 500) throw new Error('lines must have 1 to 500 employees')

    const lines = args.lines.map((l) => {
      const gross = amount(l.gross, 'gross')
      const deductions = { tax: amount(l.tax, 'tax'), pension: amount(l.pension, 'pension'), other: amount(l.other, 'other') }
      const net = round2(gross - deductions.tax - deductions.pension - deductions.other)
      if (net < 0) throw new Error('Deductions are more than gross pay')
      return { employeeId: l.employeeId, gross, deductions, net }
    })
    const ids = [...new Set(lines.map((l) => l.employeeId))]
    if (ids.length !== lines.length) throw new Error('An employee is listed twice')
    const { data, error } = await ctx.db.from('employees').select('id').eq('company_id', companyId).in('id', ids)
    if (error || data.length !== ids.length) throw new Error('Use employee ids from get_employees for this company')

    const sources = (args.sources ?? []).filter((s) => String(s?.quote ?? '').trim()).slice(0, 10).map((s) => ({ taxReportId: s.taxReportId, quote: String(s.quote).slice(0, 500) }))
    const total = round2(lines.reduce((s, l) => s + l.net, 0))
    return waiting(
      await ctx.propose({
        companyId,
        kind: 'payroll_run',
        title: `Payroll ${periodStart} to ${periodEnd}: ${lines.length} employees`,
        explanation: `${words(args.reason, 'reason', 1500)}\n\nTotal net pay: ${total}`,
        payload: { periodStart, periodEnd, lines },
        modelConfidence: confidence(args.confidence),
        checks: [...passed('company_access', 'payload_valid', 'references_exist'), { name: 'tax_report_cited', passed: sources.length > 0, cap: 40 }],
        sources,
      }),
    )
  },
}

export default [getEmployees, preparePayroll]
