// api/ai/tools/invoices.js (Phase 14, ONCE)
// Invoices for the assistant:
//   get_invoices     (read)     list a company's invoices, optionally only unpaid or overdue ones
//   draft_invoice    (propose)  "create this invoice as a draft"      -> 'invoice_draft' proposal
//   draft_reminder   (propose)  "chase this unpaid invoice"           -> 'invoice_reminder' proposal
// Nothing is created or sent until an accountant or bookkeeper approves the proposal (appliers: invoice_draft.js and
// invoice_reminder.js in api/lib/appliers). An approved reminder is a notification only: no email is sent in V1.
// The invoice TOTAL is always worked out here from the lines, never taken from the model. Checks are computed by code.
// Payloads (must match the appliers):
//   invoice_draft:    { number, customer, issue_date, due_date, lines: [{ description, qty, unitPrice }], total }
//   invoice_reminder: { invoiceId, message }
import { canSeeCompany } from './companySummary.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/
const DEFAULT_LIMIT = 25
const MAX_LIMIT = 50
const MAX_LINES = 100
const BOOKS_ROLES = ['accountant', 'bookkeeper']
const STATUSES = ['draft', 'sent', 'paid', 'overdue']

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100
const today = () => new Date().toISOString().slice(0, 10)
const confidenceFrom = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 0), 100) : 50
}
const realDate = (v) => typeof v === 'string' && DATE.test(v) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v)

function companyOf(args, ctx) {
  const companyId = args?.companyId
  if (typeof companyId !== 'string' || !UUID.test(companyId)) throw new Error('companyId must be an id of one of the companies you can see')
  if (!canSeeCompany(ctx, companyId)) throw new Error('You do not have access to that company')
  return companyId
}
function booksOnly(ctx) {
  if (!BOOKS_ROLES.includes(ctx.role)) throw new Error("Only an accountant or bookkeeper can ask for changes to a company's books")
}
const reasonOf = (args) => {
  const reason = String(args?.reason ?? '').trim().slice(0, 1500)
  if (!reason) throw new Error('reason is required')
  return reason
}
async function companyName(ctx, companyId) {
  const { data, error } = await ctx.db.from('companies').select('id, name').eq('id', companyId).maybeSingle()
  if (error || !data) throw new Error('Company not found')
  return data.name
}

// the lines exactly as the applier wants them, and the total worked out from them
export function cleanLines(raw) {
  if (!Array.isArray(raw) || raw.length === 0) throw new Error('lines must be a list with at least one { description, qty, unitPrice }')
  if (raw.length > MAX_LINES) throw new Error(`Too many lines. An invoice can have at most ${MAX_LINES}.`)
  const lines = raw.map((l, n) => {
    const description = typeof l?.description === 'string' ? l.description.trim().slice(0, 500) : ''
    const qty = Number(l?.qty)
    const unitPrice = Number(l?.unitPrice)
    if (!description) throw new Error(`Line ${n + 1}: description is required`)
    if (!Number.isFinite(qty) || qty <= 0 || qty > 1e9) throw new Error(`Line ${n + 1}: qty must be a number above zero`)
    if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 1e9) throw new Error(`Line ${n + 1}: unitPrice must be a number, zero or more`)
    return { description, qty, unitPrice }
  })
  return { lines, total: round2(lines.reduce((s, l) => s + l.qty * l.unitPrice, 0)) }
}

const getInvoices = {
  name: 'get_invoices',
  description:
    "List a company's invoices, newest first: id, number, customer, issueDate, dueDate, total and status (draft, sent, paid, overdue). " +
    'displayStatus is "overdue" for a sent invoice that is past its due date. Optionally only unpaid ones (sent or overdue) or one status. Returns at most 50 and says how many matched. Read only.',
  access: 'read',
  parameters: {
    type: 'object',
    properties: {
      companyId: { type: 'string', description: 'The company id' },
      unpaidOnly: { type: 'boolean', description: 'Optional: true = only sent or overdue invoices' },
      status: { type: 'string', enum: STATUSES, description: 'Optional: only this status' },
      limit: { type: 'number', description: `Optional: how many to return, up to ${MAX_LIMIT} (default ${DEFAULT_LIMIT})` },
    },
    required: ['companyId'],
  },
  run: async (args, ctx) => {
    const companyId = companyOf(args, ctx)
    if (args.status && !STATUSES.includes(args.status)) throw new Error(`status must be one of: ${STATUSES.join(', ')}`)
    const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(Number(args.limit) || DEFAULT_LIMIT)))
    let q = ctx.db.from('invoices').select('id, number, customer, issue_date, due_date, total, status', { count: 'exact' }).eq('company_id', companyId)
    if (args.status) q = q.eq('status', args.status)
    if (args.unpaidOnly === true) q = q.in('status', ['sent', 'overdue'])
    const { data, error, count } = await q.order('issue_date', { ascending: false }).order('id', { ascending: true }).limit(limit)
    if (error) throw new Error('Could not read the invoices for this company')
    const now = today()
    const rows = (data ?? []).map((i) => ({
      id: i.id,
      number: i.number,
      customer: i.customer,
      issueDate: i.issue_date,
      dueDate: i.due_date,
      total: round2(i.total),
      status: i.status,
      displayStatus: i.status === 'sent' && i.due_date < now ? 'overdue' : i.status,
    }))
    return { total: count ?? rows.length, returned: rows.length, truncated: (count ?? rows.length) > rows.length, invoices: rows }
  },
}

const draftInvoice = {
  name: 'draft_invoice',
  description:
    'Suggest a new invoice, created as a DRAFT. This does NOT create anything: it saves a proposal that an accountant or bookkeeper must approve, and nothing is sent to anyone. ' +
    'Give a number not used yet (look at get_invoices and continue the pattern), the customer, the dates and the lines. The total is worked out from the lines for you. ' +
    'Give a plain-language reason and your honest confidence from 0 to 100.',
  access: 'propose',
  parameters: {
    type: 'object',
    properties: {
      companyId: { type: 'string', description: 'The company id' },
      number: { type: 'string', description: 'Invoice number, not used yet in this company' },
      customer: { type: 'string', description: 'Who the invoice is for' },
      issueDate: { type: 'string', description: 'YYYY-MM-DD (default: today)' },
      dueDate: { type: 'string', description: 'YYYY-MM-DD, on or after the issue date' },
      lines: {
        type: 'array',
        items: {
          type: 'object',
          properties: { description: { type: 'string' }, qty: { type: 'number' }, unitPrice: { type: 'number' } },
          required: ['description', 'qty', 'unitPrice'],
        },
      },
      reason: { type: 'string', description: 'Plain language: why this invoice, and where the figures came from' },
      confidence: { type: 'number', description: 'Your own confidence, 0 to 100' },
    },
    required: ['companyId', 'number', 'customer', 'dueDate', 'lines', 'reason', 'confidence'],
  },
  run: async (args, ctx) => {
    booksOnly(ctx)
    const companyId = companyOf(args, ctx)
    const reason = reasonOf(args)
    const number = String(args?.number ?? '').trim().slice(0, 50)
    const customer = String(args?.customer ?? '').trim().slice(0, 200)
    if (!number) throw new Error('number is required')
    if (!customer) throw new Error('customer is required')
    const issue_date = args?.issueDate ?? today()
    const due_date = args?.dueDate
    if (!realDate(issue_date) || !realDate(due_date)) throw new Error('issueDate and dueDate must be real dates like 2026-01-31')
    if (due_date < issue_date) throw new Error('The due date is before the issue date')
    const { lines, total } = cleanLines(args?.lines)

    const name = await companyName(ctx, companyId)
    const { data: same, error } = await ctx.db.from('invoices').select('id').eq('company_id', companyId).eq('number', number)
    if (error) throw new Error('Could not check the invoice number')
    if ((same ?? []).length) throw new Error(`Invoice number ${number} is already used in this company. Pick the next free number (see get_invoices).`)

    const shown = lines.slice(0, 10).map((l) => `${l.qty} x ${l.description} at ${l.unitPrice}`)
    const proposal = await ctx.propose({
      companyId,
      kind: 'invoice_draft',
      title: `Draft invoice ${number} for ${customer}`.slice(0, 200),
      explanation: `${reason}\n\nCustomer: ${customer}\nIssued ${issue_date}, due ${due_date}\n${shown.join('\n')}${lines.length > 10 ? `\n...and ${lines.length - 10} more lines` : ''}\nTotal: ${total}\n(${name})`,
      payload: { number, customer, issue_date, due_date, lines, total },
      modelConfidence: confidenceFrom(args?.confidence),
      checks: [
        { name: 'company_access', passed: true },
        { name: 'payload_valid', passed: true },
        { name: 'number_unused', passed: true },
      ],
      sources: [],
    })
    return { proposed: true, proposalId: proposal?.id ?? null, status: 'pending', confidence: proposal?.confidence ?? null, total, note: 'An accountant or bookkeeper must approve this. It will be created as a draft and nothing is sent.' }
  },
}

const draftReminder = {
  name: 'draft_reminder',
  description:
    'Suggest a payment reminder for an unpaid invoice (sent or overdue). This does NOT send anything: it saves a proposal that an accountant or bookkeeper must approve, and an approved reminder only creates a notification (no email). ' +
    'Use an invoice id from get_invoices. Write the message politely and plainly, as it should be read by the customer. Give your honest confidence from 0 to 100.',
  access: 'propose',
  parameters: {
    type: 'object',
    properties: {
      companyId: { type: 'string', description: 'The company id' },
      invoiceId: { type: 'string', description: 'An invoice id from get_invoices' },
      message: { type: 'string', description: 'The reminder text (up to 1000 characters)' },
      reason: { type: 'string', description: 'Plain language: why this invoice should be chased now' },
      confidence: { type: 'number', description: 'Your own confidence, 0 to 100' },
    },
    required: ['companyId', 'invoiceId', 'message', 'reason', 'confidence'],
  },
  run: async (args, ctx) => {
    booksOnly(ctx)
    const companyId = companyOf(args, ctx)
    const reason = reasonOf(args)
    const invoiceId = args?.invoiceId
    if (typeof invoiceId !== 'string' || !UUID.test(invoiceId)) throw new Error('invoiceId must be an id from get_invoices')
    const message = String(args?.message ?? '').trim().slice(0, 1000)
    if (!message) throw new Error('message is required')

    const name = await companyName(ctx, companyId)
    const { data: invoice, error } = await ctx.db.from('invoices').select('id, number, customer, total, due_date, status').eq('id', invoiceId).eq('company_id', companyId).maybeSingle()
    if (error) throw new Error('Could not read the invoice')
    if (!invoice) throw new Error('That invoice does not exist in this company. Use an id from get_invoices.')
    if (invoice.status === 'paid') throw new Error(`Invoice ${invoice.number} is already paid`)
    if (invoice.status === 'draft') throw new Error(`Invoice ${invoice.number} is still a draft, so it cannot be chased yet`)
    const overdue = invoice.due_date < today()

    const proposal = await ctx.propose({
      companyId,
      kind: 'invoice_reminder',
      title: `Remind ${invoice.customer} about invoice ${invoice.number}`.slice(0, 200),
      explanation: `${reason}\n\nInvoice ${invoice.number}, ${round2(invoice.total)}, due ${invoice.due_date} (${name})\n\nMessage:\n${message}`,
      payload: { invoiceId, message },
      modelConfidence: confidenceFrom(args?.confidence),
      checks: [
        { name: 'company_access', passed: true },
        { name: 'payload_valid', passed: true },
        { name: 'references_exist', passed: true },
        { name: 'invoice_overdue', passed: overdue, cap: 60 },
      ],
      sources: [],
    })
    return { proposed: true, proposalId: proposal?.id ?? null, status: 'pending', confidence: proposal?.confidence ?? null, overdue, note: 'An accountant or bookkeeper must approve this. An approved reminder creates a notification; no email is sent.' }
  },
}

export default [getInvoices, draftInvoice, draftReminder]
