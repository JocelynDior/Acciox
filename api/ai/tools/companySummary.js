// api/ai/tools/companySummary.js (Phase 12, ONCE)
// Read tool: totals and counts for ONE company, so the AI can answer "how is this company doing?" with real numbers.
// It reads through ctx.db, which acts AS the signed-in person, so the database rules decide what is visible.
// Amounts: positive = money in, negative = money out.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/
const PAGE = 1000
const MAX_PAGES = 10 // totals look at up to 10 000 rows; beyond that they are flagged as partial

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const fail = (what) => new Error(`Could not read ${what} for this company`)

// ctx.companyIds = the companies this person may see; null means all of them (admin)
export const canSeeCompany = (ctx, companyId) => ctx.companyIds == null || ctx.companyIds.includes(companyId)

async function countOf(query, what) {
  const { count, error } = await query
  if (error) throw fail(what)
  return count ?? 0
}

// Reads rows in pages and gives them to `take`; stops after MAX_PAGES and says if it did.
async function readPages(build, what, take) {
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await build().range(page * PAGE, page * PAGE + PAGE - 1)
    if (error) throw fail(what)
    data.forEach(take)
    if (data.length < PAGE) return false
  }
  return true
}

export default {
  name: 'get_company_summary',
  description:
    'Totals and counts for one company: money in and out, transaction counts, invoices by status and what is still owed, unmatched bank lines, active employees and pending proposals. ' +
    'Optionally limit the money totals to a date range. Read only. Positive amounts are money in, negative are money out.',
  access: 'read',
  parameters: {
    type: 'object',
    properties: {
      companyId: { type: 'string', description: 'The company id' },
      from: { type: 'string', description: 'Optional first date, YYYY-MM-DD' },
      to: { type: 'string', description: 'Optional last date, YYYY-MM-DD' },
    },
    required: ['companyId'],
  },
  run: async (args, ctx) => {
    const { companyId, from, to } = args
    if (!UUID.test(companyId)) throw new Error('companyId must be an id of one of the companies you can see')
    if (!canSeeCompany(ctx, companyId)) throw new Error('You do not have access to that company')
    if ((from && !DATE.test(from)) || (to && !DATE.test(to))) throw new Error('Dates must look like 2026-01-31')

    const db = ctx.db
    const count = (table, filter = (q) => q) => countOf(filter(db.from(table).select('id', { count: 'exact', head: true }).eq('company_id', companyId)), table)

    const { data: company, error: companyError } = await db.from('companies').select('id, name, currency, tax_country').eq('id', companyId).maybeSingle()
    if (companyError) throw fail('the company')
    if (!company) throw new Error('Company not found')

    let moneyIn = 0
    let moneyOut = 0
    let rowsInTotals = 0
    let lastDate = null
    const invoices = { draft: 0, sent: 0, paid: 0, overdue: 0 }
    let owed = 0
    let overdueOwed = 0

    const [txPartial, invoicePartial, transactions, uncategorised, drafts, unmatchedBankLines, accounts, employees, pendingProposals] = await Promise.all([
      readPages(
        () => {
          let q = db.from('transactions').select('amount, date').eq('company_id', companyId).order('id')
          if (from) q = q.gte('date', from)
          if (to) q = q.lte('date', to)
          return q
        },
        'transactions',
        (t) => {
          const amount = Number(t.amount) || 0
          rowsInTotals++
          if (amount >= 0) moneyIn += amount
          else moneyOut += -amount
          if (!lastDate || t.date > lastDate) lastDate = t.date
        },
      ),
      readPages(
        () => db.from('invoices').select('status, total').eq('company_id', companyId).order('id'),
        'invoices',
        (i) => {
          if (i.status in invoices) invoices[i.status]++
          const total = Number(i.total) || 0
          if (i.status === 'sent' || i.status === 'overdue') owed += total
          if (i.status === 'overdue') overdueOwed += total
        },
      ),
      count('transactions', (q) => {
        if (from) q = q.gte('date', from)
        return to ? q.lte('date', to) : q
      }),
      count('transactions', (q) => q.is('category', null)),
      count('transactions', (q) => q.eq('status', 'draft')),
      count('bank_lines', (q) => q.is('matched_transaction_id', null)),
      count('accounts'),
      count('employees', (q) => q.eq('active', true)),
      count('proposals', (q) => q.eq('status', 'pending')),
    ])

    return {
      company: { id: company.id, name: company.name, currency: company.currency, taxCountry: company.tax_country },
      period: { from: from ?? null, to: to ?? null },
      transactions: {
        count: transactions,
        moneyIn: round2(moneyIn),
        moneyOut: round2(moneyOut),
        net: round2(moneyIn - moneyOut),
        latestDate: lastDate,
        uncategorised, // all dates
        drafts, // all dates
        totalsArePartial: txPartial, // true when there were more than 10 000 rows, so the money totals cover only the first 10 000
        rowsInTotals,
      },
      invoices: { ...invoices, outstandingTotal: round2(owed), overdueTotal: round2(overdueOwed), partial: invoicePartial },
      unmatchedBankLines,
      accounts,
      activeEmployees: employees,
      pendingProposals,
    }
  },
}
