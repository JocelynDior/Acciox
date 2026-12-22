// api/lib/appliers/tax_calc.js (Phase 16, ONCE)
// Approving a tax calculation records the decision: the applied proposal IS the record, and no books are changed.
// It refuses a calculation that does not add up, or whose tax report is no longer the active one.
import { vatRemove } from '../../../shared/finance.js'

export const kind = 'tax_calc'

export async function apply(proposal, { db }) {
  const { reportId, country, year, base, ratePct, inclusive, taxAmount } = proposal.payload ?? {}
  if (!proposal.company_id) throw new Error('This calculation has no company')
  if (![base, ratePct, taxAmount].every((n) => Number.isFinite(n) && n >= 0) || ratePct > 100) throw new Error('The figures are not valid numbers')
  const expected = inclusive ? vatRemove({ gross: base, ratePct }).vat : (base * ratePct) / 100
  if (Math.abs(expected - taxAmount) > 0.01) throw new Error('The tax amount does not match the amount and rate')
  if (typeof reportId !== 'string') throw new Error('This calculation does not name a tax report')
  const { data, error } = await db.from('tax_reports').select('country, tax_year, status').eq('id', reportId).maybeSingle()
  if (error) throw new Error('Could not read the tax report')
  if (!data || data.status !== 'active' || data.country !== country || data.tax_year !== year) {
    throw new Error('The tax report behind this calculation is no longer active')
  }
  return { ok: true, result: { recorded: true, taxAmount } }
}
