// api/routes/reports.js (Phase 15, ONCE)
// Every path starts /api/reports/companies/:companyId. Same access rule as payroll.
//   GET .../data?type=profit_loss|balance|cashflow|vat&from&to  -> { currency, summary, rows, series, notes }
//   GET / POST  -> saved reports. A saved report is a pending suggestion; clients see it only after approval.
// Figures always come from the books, never from the browser.
import { Router } from 'express'
import { z } from 'zod'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { writeAudit } from '../lib/audit.js'
import { date, guard, handle } from './payroll.js'

export const mount = '/api/reports'
export const router = Router()

const PAGE = 1000
const MAX_ROWS = 20_000
export const REPORT_TYPES = ['profit_loss', 'balance', 'cashflow', 'vat']
export const reportRequest = z
  .object({ type: z.enum(REPORT_TYPES), from: date, to: date })
  .refine((q) => q.from <= q.to, 'The start date is after the end date')

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

async function readAll(build) {
  const rows = []
  for (let at = 0; at < MAX_ROWS; at += PAGE) {
    const { data, error } = await build().range(at, at + PAGE - 1)
    if (error) throw error
    rows.push(...data)
    if (data.length < PAGE) return { rows, truncated: false }
  }
  return { rows, truncated: true }
}

// pure sums. Positive amounts are money in, negative are money out.
export function buildReport(type, { currency, transactions, invoices = [], unpaidPayroll = 0, truncated = false }) {
  const own = transactions.filter((t) => !t.currency || t.currency === currency)
  const notes = []
  if (own.length < transactions.length) notes.push('other_currency')
  if (truncated) notes.push('truncated')

  let income = 0
  let expenses = 0
  const categories = new Map()
  const months = new Map()
  for (const t of own) {
    const amount = Number(t.amount)
    const month = String(t.date).slice(0, 7)
    const m = months.get(month) ?? { label: month, income: 0, expenses: 0 }
    if (amount >= 0) {
      income += amount
      m.income = round2(m.income + amount)
    } else {
      expenses -= amount
      m.expenses = round2(m.expenses - amount)
    }
    months.set(month, m)
    const label = t.category || 'Uncategorised'
    categories.set(label, (categories.get(label) ?? 0) + amount)
  }
  const item = (key, value) => ({ key, value: round2(value) })
  const rows = [...categories].map(([label, value]) => ({ label, value: round2(value) })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
  const series = [...months.values()].sort((a, b) => a.label.localeCompare(b.label))

  if (type === 'balance') {
    const cash = income - expenses
    const receivables = invoices.reduce((s, i) => s + Number(i.total), 0)
    return {
      currency,
      summary: [item('cash', cash), item('receivables', receivables), item('payables', unpaidPayroll), item('net', cash + receivables - unpaidPayroll)],
      rows: [],
      series: [],
      notes: ['balance_simple', ...notes],
    }
  }
  const summary =
    type === 'cashflow'
      ? [item('cash_in', income), item('cash_out', expenses), item('net_cash', income - expenses)]
      : type === 'vat'
        ? [item('sales', income), item('purchases', expenses)]
        : [item('income', income), item('expenses', expenses), item('profit', income - expenses)]
  return { currency, summary, rows, series, notes: type === 'vat' ? ['no_vat', ...notes] : notes }
}

// db may be the service client (routes) or the user's own client (AI tool)
export async function computeReport(company, request, db = supabaseAdmin) {
  const { type, from, to } = reportRequest.parse(request)
  const currency = company.currency || 'ZAR'
  const tx = await readAll(() => {
    let q = db.from('transactions').select('date, amount, currency, category').eq('company_id', company.id).eq('status', 'posted').lte('date', to)
    if (type !== 'balance') q = q.gte('date', from) // a balance counts everything up to the end date
    return q.order('date').order('id')
  })
  let invoices = []
  let unpaidPayroll = 0
  if (type === 'balance') {
    invoices = (await readAll(() => db.from('invoices').select('total').eq('company_id', company.id).in('status', ['sent', 'overdue']).lte('issue_date', to).order('id'))).rows
    const runs = await db.from('payroll_runs').select('id').eq('company_id', company.id).eq('status', 'approved').lte('period_end', to)
    if (runs.error) throw runs.error
    if (runs.data.length) {
      const lines = await db.from('payroll_lines').select('net').in('run_id', runs.data.map((r) => r.id))
      if (lines.error) throw lines.error
      unpaidPayroll = lines.data.reduce((s, l) => s + Number(l.net), 0)
    }
  }
  return buildReport(type, { currency, transactions: tx.rows, invoices, unpaidPayroll, truncated: tx.truncated })
}

// the stored shape. period is text because the client pages print it as is.
export const reportPayload = ({ type, from, to, title, data, summaryText }) => ({ type, period: `${from} – ${to}`, from, to, title, data, summaryText: summaryText ?? '' })

router.get('/companies/:companyId/data', guard, handle(async (req, res) => {
  res.json(await computeReport(req.company, req.query))
}))

router.get('/companies/:companyId', guard, handle(async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from('proposals')
    .select('id, title, payload, status')
    .eq('company_id', req.company.id)
    .eq('kind', 'report_draft')
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  res.json({
    reports: data.map((p) => ({
      id: p.id,
      status: p.status,
      type: p.payload?.type,
      period: { from: p.payload?.from, to: p.payload?.to },
      title: p.payload?.title ?? p.title,
      data: p.payload?.data ?? {},
      summaryText: p.payload?.summaryText ?? '',
    })),
  })
}))

router.post('/companies/:companyId', guard, handle(async (req, res) => {
  const body = z
    .object({ type: z.enum(REPORT_TYPES), period: z.object({ from: date, to: date }), title: z.string().trim().min(1).max(200), summaryText: z.string().max(4000).optional() })
    .parse(req.body)
  const request = { type: body.type, ...body.period }
  const figures = await computeReport(req.company, request)
  const { data, error } = await supabaseAdmin
    .from('proposals')
    .insert({
      company_id: req.company.id,
      kind: 'report_draft',
      title: body.title,
      explanation: 'Saved by a person. The figures were calculated from the books.',
      payload: reportPayload({ ...request, title: body.title, data: figures, summaryText: body.summaryText }),
      confidence: 100,
      confidence_checks: [{ name: 'values_valid', passed: true }],
      sources: [],
      status: 'pending',
    })
    .select('id')
    .single()
  if (error) throw error
  await writeAudit(req.user.id, 'proposal.create', 'proposal', data.id, { kind: 'report_draft' })
  res.status(201).json({ id: data.id })
}))
