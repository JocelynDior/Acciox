// api/routes/reconciliation.js (Phase 14, ONCE)
// Bank reconciliation: match each bank line to the ledger transaction it pays, month by month.
// Every path starts /api/reconciliation/companies/:companyId. Allowed: admin, and accountants/bookkeepers who imported
// that company. Clients are blocked here.
//
//   GET    /                      -> { reconciliations: [{ id, period, status }], counts: { bankLines, unmatchedBankLines } }
//   POST   /                      { period: 'YYYY-MM' }  starts a month                          -> 201 { reconciliation }
//   PATCH  /:id                   { status: 'open' | 'closed', allowUnmatched? }
//                                 closing is refused while bank lines of that month are unmatched, unless allowUnmatched is true
//   GET    /board                 ?period=YYYY-MM  (or ?from=&to=)  both sides of the screen:
//                                 -> { from, to, bankLines, transactions, suggestions, truncated, closed }
//                                 bankLines: bank lines in the dates (matched ones carry matchedTransaction)
//                                 transactions: posted ledger transactions in the dates that no bank line uses yet
//                                 suggestions: [{ bankLineId, transactionId }] same amount, dates within 5 days, only
//                                 where there is exactly one candidate (a hint; a person still decides)
//   POST   /match                 { bankLineId, transactionId, allowMismatch? }
//                                 amounts that differ are refused (409 amount_mismatch) unless allowMismatch is true
//   POST   /unmatch               { bankLineId }
// A closed month cannot be changed: match and unmatch answer 409 period_closed until it is opened again.
// Amounts: positive = money in, negative = money out. Writes happen after explicit company checks, every change writes the
// audit log, and database errors are never sent to the browser.
import { Router } from 'express'
import { z } from 'zod'
import { requireRole } from '../middleware/requireRole.js'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { writeAudit } from '../lib/audit.js'

export const mount = '/api/reconciliation'
export const router = Router()

const db = supabaseAdmin
const SIDE_LIMIT = 200
const FETCH_LIMIT = 1000
const CHUNK = 200
const SUGGEST_DAYS = 5

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    next(err)
  }
}
const fail = (res, status, code, error, extra = {}) => res.status(status).json({ error, code, ...extra })
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100

// ---------- who may touch which company ----------
const staffRoles = requireRole('admin', 'accountant', 'bookkeeper')

const withCompany = async (req, res, next) => {
  try {
    const parsed = z.string().uuid().safeParse(req.params.companyId)
    if (!parsed.success) return fail(res, 404, 'not_found', 'Company not found')
    const { data: company, error } = await db.from('companies').select('id').eq('id', parsed.data).maybeSingle()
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
const guard = [staffRoles, withCompany]

// ---------- input checks ----------
const uuid = z.string().uuid()
const period = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM')
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), 'Not a real date')
const boardQuery = z
  .object({ period: period.optional(), from: date.optional(), to: date.optional() })
  .refine((q) => !(q.period && (q.from || q.to)), 'Use either a period or from and to')
  .refine((q) => !q.from || !q.to || q.from <= q.to, 'The first date is after the last date')

// 'YYYY-MM' -> first and last day of that month
export function monthRange(p) {
  const [y, m] = p.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { from: `${p}-01`, to: `${p}-${String(last).padStart(2, '0')}` }
}
const periodOf = (isoDate) => String(isoDate).slice(0, 7)
const dayNumber = (d) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86_400_000)

// a hint only: bank lines and transactions with the same amount and dates within a few days, where it is unambiguous
export function suggest(bankLines, transactions) {
  const out = []
  const used = new Set()
  const near = (l, t) => Math.abs(round2(l.amount) - round2(t.amount)) < 0.005 && Math.abs(dayNumber(l.date) - dayNumber(t.date)) <= SUGGEST_DAYS
  for (const l of bankLines) {
    if (l.matched_transaction_id) continue
    const candidates = transactions.filter((t) => near(l, t))
    if (candidates.length !== 1) continue
    const t = candidates[0]
    // the transaction must not fit another bank line too
    if (bankLines.filter((o) => !o.matched_transaction_id && near(o, t)).length !== 1) continue
    if (used.has(t.id)) continue
    used.add(t.id)
    out.push({ bankLineId: l.id, transactionId: t.id })
  }
  return out
}

async function isClosed(companyId, p) {
  const { data, error } = await db.from('reconciliations').select('id').eq('company_id', companyId).eq('period', p).eq('status', 'closed')
  if (error) throw error
  return (data ?? []).length > 0
}

async function unmatchedCount(companyId, from, to) {
  const { count, error } = await db
    .from('bank_lines')
    .select('id', { count: 'exact', head: true })
    .eq('company_id', companyId)
    .is('matched_transaction_id', null)
    .gte('date', from)
    .lte('date', to)
  if (error) throw error
  return count ?? 0
}

// ============================== sessions ==============================
router.get(
  '/companies/:companyId',
  ...guard,
  handle(async (req, res) => {
    const { data, error } = await db.from('reconciliations').select('id, company_id, period, status').eq('company_id', req.company.id).order('period', { ascending: false }).limit(120)
    if (error) throw error
    const [all, open] = await Promise.all([
      db.from('bank_lines').select('id', { count: 'exact', head: true }).eq('company_id', req.company.id),
      db.from('bank_lines').select('id', { count: 'exact', head: true }).eq('company_id', req.company.id).is('matched_transaction_id', null),
    ])
    if (all.error || open.error) throw all.error || open.error
    res.json({ reconciliations: data ?? [], counts: { bankLines: all.count ?? 0, unmatchedBankLines: open.count ?? 0 } })
  }),
)

router.post(
  '/companies/:companyId',
  ...guard,
  handle(async (req, res) => {
    const parsed = z.object({ period }).strict().safeParse(req.body)
    if (!parsed.success) return fail(res, 400, 'invalid', 'Use a month like 2026-03')
    const { data: same, error: sameError } = await db.from('reconciliations').select('id').eq('company_id', req.company.id).eq('period', parsed.data.period)
    if (sameError) throw sameError
    if ((same ?? []).length) return fail(res, 409, 'period_exists', `${parsed.data.period} has already been started`)
    const { data, error } = await db.from('reconciliations').insert({ company_id: req.company.id, period: parsed.data.period, status: 'open' }).select('id, company_id, period, status').single()
    if (error) throw error
    await writeAudit(req.user.id, 'reconciliation.start', 'reconciliation', data.id, { companyId: req.company.id, period: data.period })
    res.status(201).json({ reconciliation: data })
  }),
)

router.patch(
  '/companies/:companyId/:id',
  ...guard,
  handle(async (req, res) => {
    const id = uuid.safeParse(req.params.id)
    if (!id.success) return fail(res, 404, 'not_found', 'Reconciliation not found')
    const parsed = z.object({ status: z.enum(['open', 'closed']), allowUnmatched: z.boolean().optional() }).strict().safeParse(req.body)
    if (!parsed.success) return fail(res, 400, 'invalid', "Status must be 'open' or 'closed'")
    const { data: row, error } = await db.from('reconciliations').select('id, company_id, period, status').eq('id', id.data).eq('company_id', req.company.id).maybeSingle()
    if (error) throw error
    if (!row) return fail(res, 404, 'not_found', 'Reconciliation not found')
    if (row.status === parsed.data.status) return res.json({ reconciliation: row })

    if (parsed.data.status === 'closed' && !parsed.data.allowUnmatched) {
      const { from, to } = monthRange(row.period)
      const left = await unmatchedCount(req.company.id, from, to)
      if (left > 0) return fail(res, 409, 'unmatched_left', `${left} bank line${left === 1 ? ' is' : 's are'} not matched yet in ${row.period}`, { unmatched: left })
    }
    const { data, error: updateError } = await db.from('reconciliations').update({ status: parsed.data.status }).eq('id', row.id).eq('company_id', req.company.id).select('id, company_id, period, status').single()
    if (updateError) throw updateError
    await writeAudit(req.user.id, parsed.data.status === 'closed' ? 'reconciliation.close' : 'reconciliation.reopen', 'reconciliation', row.id, { companyId: req.company.id, period: row.period })
    res.json({ reconciliation: data })
  }),
)

// ============================== the two sides of the screen ==============================
router.get(
  '/companies/:companyId/board',
  ...guard,
  handle(async (req, res) => {
    const parsed = boardQuery.safeParse(req.query)
    if (!parsed.success) return fail(res, 400, 'bad_query', 'Choose a month, or a first and last date')
    const q = parsed.data
    const range = q.period ? monthRange(q.period) : { from: q.from ?? '1900-01-01', to: q.to ?? '2999-12-31' }

    const [lineRes, txRes] = await Promise.all([
      db
        .from('bank_lines')
        .select('id, date, description, amount, matched_transaction_id')
        .eq('company_id', req.company.id)
        .gte('date', range.from)
        .lte('date', range.to)
        .order('date', { ascending: false })
        .order('id', { ascending: true })
        .limit(FETCH_LIMIT),
      db
        .from('transactions')
        .select('id, date, description, amount, currency, category')
        .eq('company_id', req.company.id)
        .eq('status', 'posted')
        .gte('date', range.from)
        .lte('date', range.to)
        .order('date', { ascending: false })
        .order('id', { ascending: true })
        .limit(FETCH_LIMIT),
    ])
    if (lineRes.error) throw lineRes.error
    if (txRes.error) throw txRes.error
    const lines = lineRes.data ?? []
    const txs = txRes.data ?? []

    // which of these transactions does a bank line already use? (a line from any date may use one)
    const used = new Set()
    for (let i = 0; i < txs.length; i += CHUNK) {
      const ids = txs.slice(i, i + CHUNK).map((t) => t.id)
      const { data, error } = await db.from('bank_lines').select('matched_transaction_id').eq('company_id', req.company.id).in('matched_transaction_id', ids)
      if (error) throw error
      for (const r of data ?? []) used.add(r.matched_transaction_id)
    }
    const free = txs.filter((t) => !used.has(t.id))

    // matched lines say what they are matched to
    const matchedIds = [...new Set(lines.map((l) => l.matched_transaction_id).filter(Boolean))]
    const names = new Map(txs.map((t) => [t.id, t]))
    const missing = matchedIds.filter((id) => !names.has(id))
    for (let i = 0; i < missing.length; i += CHUNK) {
      const { data, error } = await db.from('transactions').select('id, date, description, amount, currency, category').eq('company_id', req.company.id).in('id', missing.slice(i, i + CHUNK))
      if (error) throw error
      for (const t of data ?? []) names.set(t.id, t)
    }

    const bankLines = lines.slice(0, SIDE_LIMIT).map((l) => ({ ...l, amount: round2(l.amount), matchedTransaction: l.matched_transaction_id ? names.get(l.matched_transaction_id) ?? null : null }))
    const transactions = free.slice(0, SIDE_LIMIT).map((t) => ({ ...t, amount: round2(t.amount) }))
    const closed = q.period ? await isClosed(req.company.id, q.period) : false
    res.json({
      from: range.from,
      to: range.to,
      bankLines,
      transactions,
      suggestions: suggest(bankLines, transactions),
      truncated: lines.length > SIDE_LIMIT || free.length > SIDE_LIMIT || lines.length >= FETCH_LIMIT || txs.length >= FETCH_LIMIT,
      closed,
    })
  }),
)

// ============================== match and unmatch ==============================
router.post(
  '/companies/:companyId/match',
  ...guard,
  handle(async (req, res) => {
    const parsed = z.object({ bankLineId: uuid, transactionId: uuid, allowMismatch: z.boolean().optional() }).strict().safeParse(req.body)
    if (!parsed.success) return fail(res, 400, 'invalid', 'Choose one bank line and one transaction')
    const { bankLineId, transactionId, allowMismatch } = parsed.data

    const { data: line, error: lineError } = await db.from('bank_lines').select('id, date, amount, matched_transaction_id').eq('id', bankLineId).eq('company_id', req.company.id).maybeSingle()
    if (lineError) throw lineError
    if (!line) return fail(res, 404, 'not_found', 'Bank line not found')
    const { data: tx, error: txError } = await db.from('transactions').select('id, amount').eq('id', transactionId).eq('company_id', req.company.id).maybeSingle()
    if (txError) throw txError
    if (!tx) return fail(res, 404, 'not_found', 'Transaction not found')

    if (line.matched_transaction_id) return fail(res, 409, 'already_matched', 'That bank line is already matched')
    const { data: taken, error: takenError } = await db.from('bank_lines').select('id').eq('company_id', req.company.id).eq('matched_transaction_id', transactionId)
    if (takenError) throw takenError
    if ((taken ?? []).length) return fail(res, 409, 'transaction_taken', 'That transaction is already matched to another bank line')
    if (await isClosed(req.company.id, periodOf(line.date))) return fail(res, 409, 'period_closed', `${periodOf(line.date)} is closed. Open it to change matches.`)
    if (!allowMismatch && Math.abs(round2(line.amount) - round2(tx.amount)) > 0.005) {
      return fail(res, 409, 'amount_mismatch', 'The amounts are different', { bankAmount: round2(line.amount), transactionAmount: round2(tx.amount) })
    }

    // only a line that is still unmatched changes, so two people matching at once cannot overwrite each other
    const { data, error } = await db.from('bank_lines').update({ matched_transaction_id: transactionId }).eq('id', bankLineId).eq('company_id', req.company.id).is('matched_transaction_id', null).select('id')
    if (error) throw error
    if (!(data ?? []).length) return fail(res, 409, 'already_matched', 'That bank line was just matched by someone else')
    await writeAudit(req.user.id, 'reconciliation.match', 'bank_line', bankLineId, { companyId: req.company.id, transactionId, mismatch: Boolean(allowMismatch && Math.abs(round2(line.amount) - round2(tx.amount)) > 0.005), by: 'person' })
    res.json({ ok: true })
  }),
)

router.post(
  '/companies/:companyId/unmatch',
  ...guard,
  handle(async (req, res) => {
    const parsed = z.object({ bankLineId: uuid }).strict().safeParse(req.body)
    if (!parsed.success) return fail(res, 400, 'invalid', 'Choose a bank line')
    const { data: line, error } = await db.from('bank_lines').select('id, date, matched_transaction_id').eq('id', parsed.data.bankLineId).eq('company_id', req.company.id).maybeSingle()
    if (error) throw error
    if (!line) return fail(res, 404, 'not_found', 'Bank line not found')
    if (!line.matched_transaction_id) return fail(res, 409, 'not_matched', 'That bank line is not matched')
    if (await isClosed(req.company.id, periodOf(line.date))) return fail(res, 409, 'period_closed', `${periodOf(line.date)} is closed. Open it to change matches.`)
    const { error: updateError } = await db.from('bank_lines').update({ matched_transaction_id: null }).eq('id', line.id).eq('company_id', req.company.id)
    if (updateError) throw updateError
    await writeAudit(req.user.id, 'reconciliation.unmatch', 'bank_line', line.id, { companyId: req.company.id, transactionId: line.matched_transaction_id })
    res.json({ ok: true })
  }),
)
