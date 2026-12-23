// api/tests/taxCheck.test.js (Phase 20)
// Conflicting tax rates raise a warning, and the AI part can neither break the check nor invent quotes.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { checkTaxReport, ruleWarnings } from '../ai/taxCheck.js'

const ai = vi.hoisted(() => ({ reply: '[]', fail: false }))

vi.mock('../ai/provider.js', () => ({
  chat: async () => {
    if (ai.fail) throw new Error('no AI')
    return { text: ai.reply }
  },
}))

const report = (notes) => ({ country: 'ZA', tax_year: '2026', notes })
const conflicting = 'The VAT rate is 15%.\nThe VAT rate is 14%.'

beforeEach(() => {
  Object.assign(ai, { reply: '[]', fail: false })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('fixed rules', () => {
  it('warns about two rates for the same thing and quotes both lines', () => {
    const [warning, ...rest] = ruleWarnings(conflicting)
    expect(rest).toHaveLength(0)
    expect(warning.severity).toBe('conflict')
    expect(warning.quoted_lines).toEqual(['The VAT rate is 15%.', 'The VAT rate is 14%.'])
  })

  it('warns about two dates for one deadline', () => {
    expect(ruleWarnings('Returns are due on 25 January.\nReturns are due on 31 January.')).toHaveLength(1)
  })

  it('stays quiet when values agree or the subjects differ', () => {
    expect(ruleWarnings('The VAT rate is 15%.\nThe VAT rate is 15 percent.')).toEqual([])
    expect(ruleWarnings('The VAT rate is 15%.\nThe company tax rate is 27%.')).toEqual([])
    expect(ruleWarnings('')).toEqual([])
  })
})

describe('checkTaxReport', () => {
  it('still warns when the AI fails or is switched off', async () => {
    ai.fail = true
    expect(await checkTaxReport(report(conflicting))).toHaveLength(1)
    expect(await checkTaxReport(report(conflicting), { useAi: false })).toHaveLength(1)
  })

  it('drops AI warnings that quote lines which are not in the notes', async () => {
    ai.reply = JSON.stringify([
      { severity: 'conflict', message: 'made up', quoted_lines: ['VAT is 99%'] },
      { severity: 'possible_issue', message: 'check this', quoted_lines: ['Turnover was 100.'] },
    ])
    const found = await checkTaxReport(report('Turnover was 100.'))
    expect(found).toHaveLength(1)
    expect(found[0].message).toBe('Possible issue, please verify: check this')
  })
})
