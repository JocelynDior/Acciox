// api/ai/tools/tax.js (Phase 16, ONCE)
//   get_tax_report  (read)     the ACTIVE report for a company (or for one transaction's country), staff only
//   calculate_tax   (propose)  -> 'tax_calc'. The amount is worked out here, never taken from the model.
// The country is the company's tax country, except for a transaction taxed elsewhere: that one uses the other country.
// With no active report there is no calculation: a person is told instead.
import { vatRemove } from '../../../shared/finance.js'
import { supabaseAdmin } from '../../lib/supabaseAdmin.js'
import { companyFor, confidence, passed, realDate, waiting, words } from './payroll.js'

const BOOKS = ['accountant', 'bookkeeper']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100
const flat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase()

// which country and year apply, and the transaction if one was named
async function context(args, ctx, companyId) {
  const { data: company, error } = await ctx.db.from('companies').select('id, tax_country').eq('id', companyId).maybeSingle()
  if (error || !company) throw new Error('Company not found')
  let tx = null
  if (args.transactionId) {
    if (!UUID.test(args.transactionId)) throw new Error('transactionId must be an id from get_transactions')
    const found = await ctx.db.from('transactions').select('id, date, amount, foreign_country').eq('id', args.transactionId).eq('company_id', companyId).maybeSingle()
    if (found.error || !found.data) throw new Error('Transaction not found in this company')
    tx = found.data
  }
  const country = tx?.foreign_country || company.tax_country
  if (!country) throw new Error('This company has no tax country yet. An admin sets it on the company page.')
  const year = tx ? Number(tx.date.slice(0, 4)) : Number(args.year) || new Date().getFullYear()
  return { country, year, tx }
}

async function activeReport(ctx, country, year) {
  const { data, error } = await ctx.db.from('tax_reports').select('id, title, country, tax_year, notes').eq('country', country).eq('tax_year', year).eq('status', 'active').maybeSingle()
  if (error) throw new Error('Could not read the tax reports')
  if (!data) return null
  const open = await supabaseAdmin.from('tax_report_warnings').select('severity, message, quoted_lines').eq('tax_report_id', data.id).eq('resolved', false)
  if (open.error) throw new Error('Could not read the tax report warnings')
  return { ...data, warnings: open.data }
}

async function flagMissing(ctx, country, year) {
  const { error } = await supabaseAdmin.from('notifications').insert({
    user_id: ctx.userId,
    kind: 'tax_report_missing',
    title: 'A person needs to look at a tax question',
    body: `There is no active tax report for ${country} ${year}, so no tax was calculated.`,
    link: '/tax-reports',
    read: false,
  })
  if (error) console.error('[tax] notification failed:', error.message)
  return { noReport: true, country, year, note: `Say that there is no active tax report for ${country} ${year}, so nothing was calculated and a person must check it.` }
}

const getTaxReport = {
  name: 'get_tax_report',
  description:
    'Read the active tax report that applies to a company, with its open warnings. Give transactionId to get the report for a transaction taxed in another country. ' +
    'State tax rates and deadlines only from these notes. Read only.',
  access: 'read',
  parameters: {
    type: 'object',
    properties: { companyId: { type: 'string' }, year: { type: 'integer' }, transactionId: { type: 'string' } },
    required: ['companyId'],
  },
  run: async (args, ctx) => {
    const companyId = companyFor(args, ctx)
    const { country, year } = await context(args, ctx, companyId)
    const report = await activeReport(ctx, country, year)
    if (!report) return flagMissing(ctx, country, year)
    return { reportId: report.id, title: report.title, country, year, notes: report.notes, openWarnings: report.warnings }
  },
}

const calculateTax = {
  name: 'calculate_tax',
  description:
    'Suggest a tax calculation for an accountant or bookkeeper to approve. First read the report with get_tax_report, then give the rate and an EXACT quote from its notes that states it. ' +
    'Give transactionId for one transaction, or baseAmount and year. The tax amount is calculated for you.',
  access: 'propose',
  parameters: {
    type: 'object',
    properties: {
      companyId: { type: 'string' },
      transactionId: { type: 'string' },
      baseAmount: { type: 'number', description: 'Only when there is no transactionId' },
      year: { type: 'integer' },
      ratePct: { type: 'number' },
      inclusive: { type: 'boolean', description: 'true when the amount already includes the tax' },
      quote: { type: 'string', description: 'Exact words from the report that give the rate' },
      label: { type: 'string', description: 'What the tax is, for example VAT' },
      reason: { type: 'string' },
      confidence: { type: 'number', description: '0 to 100' },
    },
    required: ['companyId', 'ratePct', 'quote', 'label', 'reason', 'confidence'],
  },
  run: async (args, ctx) => {
    const companyId = companyFor(args, ctx, BOOKS)
    if (!args.transactionId && !(args.year && args.baseAmount > 0)) throw new Error('Give transactionId, or both baseAmount and year')
    const { country, year, tx } = await context(args, ctx, companyId)
    realDate(`${year}-01-01`, 'year')
    const report = await activeReport(ctx, country, year)
    if (!report) return flagMissing(ctx, country, year)

    const ratePct = Number(args.ratePct)
    if (!(ratePct >= 0 && ratePct <= 100)) throw new Error('ratePct must be between 0 and 100')
    const base = round2(Math.abs(tx ? Number(tx.amount) : Number(args.baseAmount)))
    const inclusive = Boolean(args.inclusive)
    const taxAmount = round2(inclusive ? vatRemove({ gross: base, ratePct }).vat : (base * ratePct) / 100)
    const quote = words(args.quote, 'quote', 500)
    const label = words(args.label, 'label', 80)
    const rates = [...quote.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:%|percent\b)/gi)].map((m) => Number(m[1].replace(',', '.')))
    const quoted = flat(report.notes).includes(flat(quote))

    const checks = [
      ...passed('company_access', 'references_exist'),
      { name: 'quote_in_report', passed: quoted, cap: 30 },
      { name: 'rate_in_quote', passed: rates.includes(ratePct), cap: 40 },
      { name: 'no_open_warnings', passed: report.warnings.length === 0, cap: 60 },
    ]
    const proposal = await ctx.propose({
      companyId,
      kind: 'tax_calc',
      title: `${label} ${country} ${year}: ${taxAmount}`,
      explanation:
        `${words(args.reason, 'reason', 1500)}\n\n${label} at ${ratePct}% on ${base}${inclusive ? ' (tax included)' : ''} = ${taxAmount}, from "${report.title}".` +
        (report.warnings.length ? `\n\nFlagged: this report has ${report.warnings.length} open warning(s). Check them first.` : ''),
      payload: { transactionId: tx?.id ?? null, reportId: report.id, country, year, label, base, ratePct, inclusive, taxAmount },
      modelConfidence: confidence(args.confidence),
      checks,
      sources: quoted ? [{ taxReportId: report.id, quote }] : [],
      needsSource: true,
    })
    return { ...waiting(proposal), taxAmount }
  },
}

export default [getTaxReport, calculateTax]
