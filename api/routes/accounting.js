// api/routes/accounting.js (Phase 14, ONCE)
// The company books: accounts, transactions, bank lines (CSV import) and invoices.
// Every path starts /api/accounting/companies/:companyId. Allowed: admin, and accountants/bookkeepers who imported that company.
// Clients are blocked here (they use the read-only endpoints from Phase 9).
//
//   GET    .../transactions        ?from&to&q&status&foreign&accountId&uncategorised&page&pageSize   (page starts at 0, pageSize up to 200)
//            foreign = any | a 2-letter country code      uncategorised = 1       -> { transactions, total, page, pageSize }
//   POST   .../transactions        { date, description, amount, currency?, accountId?, category?, foreign_country?, status? }
//   PATCH  .../transactions/:id    any of those fields
//   DELETE .../transactions/:id    refused while a bank line is matched to it
//   POST   .../transactions/import { rows: [{ date, description, amount, ... }], target?: 'transactions' | 'bank_lines' }
//            up to 1000 rows. Nothing is imported if any row is bad. Rows already in the books (same date, description and
//            amount) are skipped.                                    -> { imported, skipped }
//   GET    .../accounts            the chart of accounts            POST { code, name, type, parentId? }     PATCH /:id
//   GET    .../invoices            ?status&q&page&pageSize          POST { number, customer, issue_date, due_date, lines? | total, status? }
//   PATCH  .../invoices/:id        any of those fields
//   POST   .../invoices/:id/send-reminder   { message? }  -> a notification (no email in V1)
// Amounts: positive = money in, negative = money out. Writes happen here after explicit company checks (company_staff),
// every change writes the audit log, and database errors are never sent to the browser.
import { Router } from 'express'
import { z } from 'zod'
import { requireRole } from '../middleware/requireRole.js'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { writeAudit } from '../lib/audit.js'
import { sendInvoiceReminder } from '../lib/appliers/invoice_reminder.js'

export const mount = '/api/accounting'
export const router = Router()

const db = supabaseAdmin
const TX_COLUMNS = 'id, company_id, date, description, amount, currency, account_id, category, foreign_country, source, status'
const BANK_COLUMNS = 'id, company_id, date, description, amount, matched_transaction_id'
const ACCOUNT_COLUMNS = 'id, company_id, code, name, type, parent_id'
const INVOICE_COLUMNS = 'id, company_id, number, customer, issue_date, due_date, total, status'
const ACCOUNT_TYPES = ['asset', 'liability', 'equity', 'income', 'expense']
const INVOICE_STATUSES = ['draft', 'sent', 'paid', 'overdue']
const MAX_IMPORT = 1000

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
    await checkCompany(req, res, next)
  } catch (err) {
    next(err)
  }
}
async function checkCompany(req, res, next) {
  const parsed = z.string().uuid().safeParse(req.params.companyId)
  if (!parsed.success) return fail(res, 404, 'not_found', 'Company not found')
  const companyId = parsed.data
  const { data: company, error } = await db.from('companies').select('id, currency, tax_country').eq('id', companyId).maybeSingle()
  if (error) throw error
  if (!company) return fail(res, 404, 'not_found', 'Company not found')
  if (req.user.role !== 'admin') {
    const { data: link, error: linkError } = await db.from('company_staff').select('company_id').eq('company_id', companyId).eq('staff_id', req.user.id).maybeSingle()
    if (linkError) throw linkError
    if (!link) return fail(res, 403, 'not_allowed', 'Not allowed')
  }
  req.company = company
  next()
}
const guard = [staffRoles, withCompany]

// ---------- input checks ----------
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), 'Not a real date')
const amount = z.number().finite().refine((v) => v !== 0, 'The amount cannot be zero').refine((v) => Math.abs(v) < 1e12, 'The amount is too large')
const currency = z
  .string()
  .trim()
  .length(3)
  .transform((v) => v.toUpperCase())
const country = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => v === '' || /^[A-Z]{2}$/.test(v), 'Use a 2-letter country code')
  .transform((v) => v || null)
  .nullable()
const uuid = z.string().uuid()
const category = z
  .string()
  .trim()
  .max(120)
  .transform((v) => v || null)
  .nullable()

const txFields = {
  date,
  description: z.string().trim().min(1).max(500),
  amount,
  currency,
  accountId: uuid.nullable(),
  category,
  foreign_country: country,
  status: z.enum(['posted', 'draft']),
}
const txCreate = z.object({ ...txFields, currency: txFields.currency.optional(), accountId: txFields.accountId.optional(), category: category.optional(), foreign_country: country.optional(), status: txFields.status.optional() }).strict()
const txPatch = z.object(txFields).partial().strict().refine((v) => Object.keys(v).length > 0, 'Nothing to change')

const page = z.coerce.number().int().min(0).max(100000).default(0)
const pageSize = z.coerce.number().int().min(1).max(200).default(50)
const flag = z.enum(['1', 'true']).optional()
const txQuery = z.object({
  from: date.optional(),
  to: date.optional(),
  q: z.string().trim().max(100).optional(),
  status: z.enum(['posted', 'draft']).optional(),
  foreign: z.string().trim().regex(/^(any|[A-Za-z]{2})$/, 'Use "any" or a 2-letter country code').optional(),
  accountId: uuid.optional(),
  uncategorised: flag,
  page,
  pageSize,
})

const idParam = (req) => z.string().uuid().safeParse(req.params.id)

// a % or _ the person typed is searched for literally
const likePattern = (text) => `%${String(text).replace(/[\\%_]/g, (c) => `\\${c}`)}%`

// ---------- helpers ----------
async function accountsExist(companyId, ids) {
  const list = [...new Set(ids.filter(Boolean))]
  if (!list.length) return true
  const { data, error } = await db.from('accounts').select('id').eq('company_id', companyId).in('id', list)
  if (error) throw error
  return (data ?? []).length === list.length
}

function toRow(input, companyId, defaults) {
  const row = { company_id: companyId }
  if ('date' in input) row.date = input.date
  if ('description' in input) row.description = input.description
  if ('amount' in input) row.amount = round2(input.amount)
  if ('currency' in input && input.currency) row.currency = input.currency
  if ('accountId' in input) row.account_id = input.accountId ?? null
  if ('category' in input) row.category = input.category ?? null
  if ('foreign_country' in input) row.foreign_country = input.foreign_country ?? null
  if ('status' in input && input.status) row.status = input.status
  return { ...defaults, ...row }
}

// ============================== transactions ==============================
router.get(
  '/companies/:companyId/transactions',
  ...guard,
  handle(async (req, res) => {
    const parsed = txQuery.safeParse(req.query)
    if (!parsed.success) return fail(res, 400, 'bad_query', 'Check the filters and try again')
    const q = parsed.data
    let query = db.from('transactions').select(TX_COLUMNS, { count: 'exact' }).eq('company_id', req.company.id)
    if (q.from) query = query.gte('date', q.from)
    if (q.to) query = query.lte('date', q.to)
    if (q.status) query = query.eq('status', q.status)
    if (q.accountId) query = query.eq('account_id', q.accountId)
    if (q.uncategorised) query = query.is('category', null)
    if (q.q) query = query.ilike('description', likePattern(q.q))
    if (q.foreign) query = q.foreign === 'any' ? query.not('foreign_country', 'is', null) : query.eq('foreign_country', q.foreign.toUpperCase())
    const from = q.page * q.pageSize
    const { data, error, count } = await query.order('date', { ascending: false }).order('id', { ascending: true }).range(from, from + q.pageSize - 1)
    if (error) throw error
    res.json({ transactions: data ?? [], total: count ?? (data ?? []).length, page: q.page, pageSize: q.pageSize })
  }),
)

router.post(
  '/companies/:companyId/transactions',
  ...guard,
  handle(async (req, res) => {
    const parsed = txCreate.safeParse(req.body)
    if (!parsed.success) return fail(res, 400, 'invalid', 'Check the transaction details and try again')
    if (!(await accountsExist(req.company.id, [parsed.data.accountId]))) return fail(res, 400, 'bad_account', 'That account is not in this company')
    const row = toRow(parsed.data, req.company.id, { currency: req.company.currency ?? 'USD', category: null, foreign_country: null, account_id: null, source: 'manual', status: 'posted' })
    const { data, error } = await db.from('transactions').insert(row).select(TX_COLUMNS).single()
    if (error) throw error
    await writeAudit(req.user.id, 'transaction.add', 'transaction', data.id, { companyId: req.company.id, amount: data.amount })
    res.status(201).json({ transaction: data })
  }),
)

router.post(
  '/companies/:companyId/transactions/import',
  ...guard,
  handle(async (req, res) => {
    const target = req.body?.target === 'bank_lines' ? 'bank_lines' : 'transactions'
    const rows = req.body?.rows
    if (!Array.isArray(rows) || rows.length === 0) return fail(res, 400, 'invalid', 'There are no rows to import')
    if (rows.length > MAX_IMPORT) return fail(res, 400, 'too_many', `Import at most ${MAX_IMPORT} rows at a time`)

    const schema = z
      .object({
        date,
        description: z.string().trim().min(1).max(500),
        amount,
        ...(target === 'transactions' ? { currency: currency.optional(), accountId: uuid.nullable().optional(), category: category.optional(), foreign_country: country.optional() } : {}),
      })
      .strict()
    const clean = []
    const problems = []
    rows.forEach((raw, n) => {
      const parsed = schema.safeParse(raw)
      if (parsed.success) clean.push(parsed.data)
      else if (problems.length < 20) problems.push({ row: n + 1, error: parsed.error.issues[0]?.message ?? 'Not valid' })
    })
    if (clean.length !== rows.length) {
      const bad = rows.length - clean.length
      return fail(res, 400, 'invalid_rows', `${bad} row${bad === 1 ? ' is' : 's are'} not valid, so nothing was imported`, { rows: problems })
    }
    if (target === 'transactions' && !(await accountsExist(req.company.id, clean.map((r) => r.accountId)))) return fail(res, 400, 'bad_account', 'An account in the file is not in this company')

    // rows already in the books are skipped (one existing row cancels one incoming row)
    const dates = clean.map((r) => r.date).sort()
    const have = new Map()
    const key = (r) => `${r.date}|${String(r.description).trim().toLowerCase()}|${round2(r.amount)}`
    for (let from = 0; from < 20000; from += 1000) {
      const { data, error } = await db
        .from(target)
        .select('date, description, amount')
        .eq('company_id', req.company.id)
        .gte('date', dates[0])
        .lte('date', dates[dates.length - 1])
        .order('id', { ascending: true })
        .range(from, from + 999)
      if (error) throw error
      for (const r of data ?? []) have.set(key(r), (have.get(key(r)) ?? 0) + 1)
      if ((data ?? []).length < 1000) break
    }
    const fresh = clean.filter((r) => {
      const k = key(r)
      const n = have.get(k) ?? 0
      if (n > 0) {
        have.set(k, n - 1)
        return false
      }
      return true
    })

    if (fresh.length) {
      const insert =
        target === 'transactions'
          ? fresh.map((r) => toRow(r, req.company.id, { currency: req.company.currency ?? 'USD', category: null, foreign_country: null, account_id: null, source: 'import', status: 'posted' }))
          : fresh.map((r) => ({ company_id: req.company.id, date: r.date, description: r.description, amount: round2(r.amount) }))
      const { error } = await db.from(target).insert(insert)
      if (error) throw error
    }
    await writeAudit(req.user.id, target === 'transactions' ? 'transaction.import' : 'bank_line.import', 'company', req.company.id, { imported: fresh.length, skipped: clean.length - fresh.length })
    res.json({ imported: fresh.length, skipped: clean.length - fresh.length })
  }),
)

router.patch(
  '/companies/:companyId/transactions/:id',
  ...guard,
  handle(async (req, res) => {
    const id = idParam(req)
    if (!id.success) return fail(res, 404, 'not_found', 'Transaction not found')
    const parsed = txPatch.safeParse(req.body)
    if (!parsed.success) return fail(res, 400, 'invalid', 'Check the transaction details and try again')
    if (!(await accountsExist(req.company.id, [parsed.data.accountId]))) return fail(res, 400, 'bad_account', 'That account is not in this company')
    const { data: before, error: readError } = await db.from('transactions').select(TX_COLUMNS).eq('id', id.data).eq('company_id', req.company.id).maybeSingle()
    if (readError) throw readError
    if (!before) return fail(res, 404, 'not_found', 'Transaction not found')

    const changes = toRow(parsed.data, req.company.id, {})
    delete changes.company_id
    const { data, error } = await db.from('transactions').update(changes).eq('id', id.data).eq('company_id', req.company.id).select(TX_COLUMNS).single()
    if (error) throw error
    const changed = Object.keys(changes).filter((k) => String(before[k] ?? '') !== String(data[k] ?? ''))
    await writeAudit(req.user.id, 'transaction.edit', 'transaction', id.data, { companyId: req.company.id, changed })
    res.json({ transaction: data })
  }),
)

router.delete(
  '/companies/:companyId/transactions/:id',
  ...guard,
  handle(async (req, res) => {
    const id = idParam(req)
    if (!id.success) return fail(res, 404, 'not_found', 'Transaction not found')
    const { data: row, error } = await db.from('transactions').select('id, amount, description').eq('id', id.data).eq('company_id', req.company.id).maybeSingle()
    if (error) throw error
    if (!row) return fail(res, 404, 'not_found', 'Transaction not found')
    const { data: matched, error: matchError } = await db.from('bank_lines').select('id').eq('company_id', req.company.id).eq('matched_transaction_id', id.data)
    if (matchError) throw matchError
    if ((matched ?? []).length) return fail(res, 409, 'matched', 'A bank line is matched to this transaction. Unmatch it first.')
    const { error: deleteError } = await db.from('transactions').delete().eq('id', id.data).eq('company_id', req.company.id)
    if (deleteError) throw deleteError
    await writeAudit(req.user.id, 'transaction.delete', 'transaction', id.data, { companyId: req.company.id, amount: row.amount })
    res.json({ ok: true })
  }),
)

// ============================== accounts ==============================
const accountFields = {
  code: z.string().trim().min(1).max(30),
  name: z.string().trim().min(1).max(120),
  type: z.enum(ACCOUNT_TYPES),
  parentId: uuid.nullable(),
}
const accountCreate = z.object({ ...accountFields, parentId: accountFields.parentId.optional() }).strict()
const accountPatch = z.object(accountFields).partial().strict().refine((v) => Object.keys(v).length > 0, 'Nothing to change')

// is `candidate` the account itself or one of its descendants? (a parent must not be)
async function wouldLoop(companyId, accountId, newParentId) {
  let current = newParentId
  for (let hops = 0; current && hops < 100; hops++) {
    if (current === accountId) return true
    const { data, error } = await db.from('accounts').select('parent_id').eq('id', current).eq('company_id', companyId).maybeSingle()
    if (error) throw error
    current = data?.parent_id ?? null
  }
  return false
}

router.get(
  '/companies/:companyId/accounts',
  ...guard,
  handle(async (req, res) => {
    const { data, error } = await db.from('accounts').select(ACCOUNT_COLUMNS).eq('company_id', req.company.id).order('code', { ascending: true }).limit(2000)
    if (error) throw error
    res.json({ accounts: data ?? [] })
  }),
)

async function codeTaken(companyId, code, exceptId = null) {
  const { data, error } = await db.from('accounts').select('id').eq('company_id', companyId).eq('code', code)
  if (error) throw error
  return (data ?? []).some((a) => a.id !== exceptId)
}

router.post(
  '/companies/:companyId/accounts',
  ...guard,
  handle(async (req, res) => {
    const parsed = accountCreate.safeParse(req.body)
    if (!parsed.success) return fail(res, 400, 'invalid', 'Check the account details and try again')
    const a = parsed.data
    if (await codeTaken(req.company.id, a.code)) return fail(res, 409, 'code_taken', `The code ${a.code} is already used`)
    if (a.parentId && !(await accountsExist(req.company.id, [a.parentId]))) return fail(res, 400, 'bad_parent', 'The parent account is not in this company')
    const { data, error } = await db.from('accounts').insert({ company_id: req.company.id, code: a.code, name: a.name, type: a.type, parent_id: a.parentId ?? null }).select(ACCOUNT_COLUMNS).single()
    if (error) throw error
    await writeAudit(req.user.id, 'account.add', 'account', data.id, { companyId: req.company.id, code: a.code })
    res.status(201).json({ account: data })
  }),
)

router.patch(
  '/companies/:companyId/accounts/:id',
  ...guard,
  handle(async (req, res) => {
    const id = idParam(req)
    if (!id.success) return fail(res, 404, 'not_found', 'Account not found')
    const parsed = accountPatch.safeParse(req.body)
    if (!parsed.success) return fail(res, 400, 'invalid', 'Check the account details and try again')
    const a = parsed.data
    const { data: before, error: readError } = await db.from('accounts').select(ACCOUNT_COLUMNS).eq('id', id.data).eq('company_id', req.company.id).maybeSingle()
    if (readError) throw readError
    if (!before) return fail(res, 404, 'not_found', 'Account not found')
    if (a.code !== undefined && (await codeTaken(req.company.id, a.code, id.data))) return fail(res, 409, 'code_taken', `The code ${a.code} is already used`)
    if (a.parentId) {
      if (!(await accountsExist(req.company.id, [a.parentId]))) return fail(res, 400, 'bad_parent', 'The parent account is not in this company')
      if (await wouldLoop(req.company.id, id.data, a.parentId)) return fail(res, 400, 'bad_parent', 'An account cannot sit under itself')
    }
    const changes = {}
    if (a.code !== undefined) changes.code = a.code
    if (a.name !== undefined) changes.name = a.name
    if (a.type !== undefined) changes.type = a.type
    if (a.parentId !== undefined) changes.parent_id = a.parentId
    const { data, error } = await db.from('accounts').update(changes).eq('id', id.data).eq('company_id', req.company.id).select(ACCOUNT_COLUMNS).single()
    if (error) throw error
    await writeAudit(req.user.id, 'account.edit', 'account', id.data, { companyId: req.company.id, changed: Object.keys(changes) })
    res.json({ account: data })
  }),
)

// ============================== invoices ==============================
const line = z.object({ description: z.string().trim().min(1).max(500), qty: z.number().finite().positive().max(1e9), unitPrice: z.number().finite().min(0).max(1e9) }).strict()
const invoiceFields = {
  number: z.string().trim().min(1).max(50),
  customer: z.string().trim().min(1).max(200),
  issue_date: date,
  due_date: date,
  total: z.number().finite().min(0).max(1e12),
  status: z.enum(INVOICE_STATUSES),
  lines: z.array(line).min(1).max(100),
}
const invoiceCreate = z
  .object({ ...invoiceFields, total: invoiceFields.total.optional(), status: z.enum(['draft', 'sent']).optional(), lines: invoiceFields.lines.optional() })
  .strict()
const invoicePatch = z
  .object({ number: invoiceFields.number, customer: invoiceFields.customer, issue_date: date, due_date: date, total: invoiceFields.total, status: invoiceFields.status })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to change')

const invoiceQuery = z.object({ status: z.enum(INVOICE_STATUSES).optional(), q: z.string().trim().max(100).optional(), page, pageSize })
const today = () => new Date().toISOString().slice(0, 10)
// a sent invoice that is past its due date shows as overdue, even before anyone changes the stored status
const withDisplay = (i) => ({ ...i, displayStatus: i.status === 'sent' && i.due_date < today() ? 'overdue' : i.status })

async function numberTaken(companyId, number, exceptId = null) {
  const { data, error } = await db.from('invoices').select('id').eq('company_id', companyId).eq('number', number)
  if (error) throw error
  return (data ?? []).some((i) => i.id !== exceptId)
}

router.get(
  '/companies/:companyId/invoices',
  ...guard,
  handle(async (req, res) => {
    const parsed = invoiceQuery.safeParse(req.query)
    if (!parsed.success) return fail(res, 400, 'bad_query', 'Check the filters and try again')
    const q = parsed.data
    let query = db.from('invoices').select(INVOICE_COLUMNS, { count: 'exact' }).eq('company_id', req.company.id)
    if (q.status) query = query.eq('status', q.status)
    // only plain letters, digits and a few marks reach the search, so it cannot change the shape of the filter
    const words = (q.q ?? '').replace(/[^\p{L}\p{N} .\-/#&']/gu, '').trim()
    if (words) query = query.or(`customer.ilike.%${words}%,number.ilike.%${words}%`)
    const from = q.page * q.pageSize
    const { data, error, count } = await query.order('issue_date', { ascending: false }).order('id', { ascending: true }).range(from, from + q.pageSize - 1)
    if (error) throw error
    res.json({ invoices: (data ?? []).map(withDisplay), total: count ?? (data ?? []).length, page: q.page, pageSize: q.pageSize })
  }),
)

router.post(
  '/companies/:companyId/invoices',
  ...guard,
  handle(async (req, res) => {
    const parsed = invoiceCreate.safeParse(req.body)
    if (!parsed.success) return fail(res, 400, 'invalid', 'Check the invoice details and try again')
    const b = parsed.data
    if (b.due_date < b.issue_date) return fail(res, 400, 'invalid', 'The due date is before the issue date')
    let total = b.total
    if (b.lines) {
      const sum = round2(b.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0))
      if (total !== undefined && Math.abs(sum - total) > 0.005) return fail(res, 400, 'total_mismatch', `The total (${total}) does not match the lines (${sum})`)
      total = sum
    }
    if (total === undefined) return fail(res, 400, 'invalid', 'Give the lines or a total')
    if (await numberTaken(req.company.id, b.number)) return fail(res, 409, 'number_taken', `Invoice number ${b.number} is already used`)
    const { data, error } = await db
      .from('invoices')
      .insert({ company_id: req.company.id, number: b.number, customer: b.customer, issue_date: b.issue_date, due_date: b.due_date, total: round2(total), status: b.status ?? 'draft' })
      .select(INVOICE_COLUMNS)
      .single()
    if (error) throw error
    await writeAudit(req.user.id, 'invoice.create', 'invoice', data.id, { companyId: req.company.id, number: b.number, total: data.total })
    res.status(201).json({ invoice: withDisplay(data) })
  }),
)

router.patch(
  '/companies/:companyId/invoices/:id',
  ...guard,
  handle(async (req, res) => {
    const id = idParam(req)
    if (!id.success) return fail(res, 404, 'not_found', 'Invoice not found')
    const parsed = invoicePatch.safeParse(req.body)
    if (!parsed.success) return fail(res, 400, 'invalid', 'Check the invoice details and try again')
    const b = parsed.data
    const { data: before, error: readError } = await db.from('invoices').select(INVOICE_COLUMNS).eq('id', id.data).eq('company_id', req.company.id).maybeSingle()
    if (readError) throw readError
    if (!before) return fail(res, 404, 'not_found', 'Invoice not found')
    if ((b.due_date ?? before.due_date) < (b.issue_date ?? before.issue_date)) return fail(res, 400, 'invalid', 'The due date is before the issue date')
    if (b.number !== undefined && (await numberTaken(req.company.id, b.number, id.data))) return fail(res, 409, 'number_taken', `Invoice number ${b.number} is already used`)
    const changes = { ...b }
    if (changes.total !== undefined) changes.total = round2(changes.total)
    const { data, error } = await db.from('invoices').update(changes).eq('id', id.data).eq('company_id', req.company.id).select(INVOICE_COLUMNS).single()
    if (error) throw error
    await writeAudit(req.user.id, 'invoice.edit', 'invoice', id.data, { companyId: req.company.id, changed: Object.keys(changes), ...(b.status ? { status: { from: before.status, to: b.status } } : {}) })
    res.json({ invoice: withDisplay(data) })
  }),
)

router.post(
  '/companies/:companyId/invoices/:id/send-reminder',
  ...guard,
  handle(async (req, res) => {
    const id = idParam(req)
    if (!id.success) return fail(res, 404, 'not_found', 'Invoice not found')
    const parsedMessage = z.object({ message: z.string().trim().min(1).max(1000).optional() }).strict().safeParse(req.body ?? {})
    if (!parsedMessage.success) return fail(res, 400, 'invalid', 'The message must be 1 to 1000 characters')
    const { data: invoice, error } = await db.from('invoices').select(INVOICE_COLUMNS).eq('id', id.data).eq('company_id', req.company.id).maybeSingle()
    if (error) throw error
    if (!invoice) return fail(res, 404, 'not_found', 'Invoice not found')
    if (invoice.status === 'paid') return fail(res, 409, 'not_remindable', `Invoice ${invoice.number} is already paid`)
    if (invoice.status === 'draft') return fail(res, 409, 'not_remindable', `Invoice ${invoice.number} is still a draft, so it cannot be chased yet`)

    const message = parsedMessage.data.message ?? `Friendly reminder: invoice ${invoice.number} for ${invoice.total} was due on ${invoice.due_date}. Please arrange payment.`
    const out = await sendInvoiceReminder(db, { companyId: req.company.id, invoiceId: invoice.id, message, requesterId: req.user.id, reviewerId: req.user.id })
    await writeAudit(req.user.id, 'invoice.reminder', 'invoice', invoice.id, { companyId: req.company.id, number: invoice.number, notified: out.notified })
    res.json({ ok: true, notified: out.notified })
  }),
)
