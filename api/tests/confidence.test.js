// api/tests/confidence.test.js (Phase 20)
// The caps in lib/confidence.js apply as documented there.
import { describe, it, expect } from 'vitest'
import { scoreProposal, isLowConfidence, DEFAULT_FAILED_CAP, NO_SOURCE_CAP } from '../lib/confidence.js'

describe('scoreProposal', () => {
  it('keeps the model guess when every check passes', () => {
    expect(scoreProposal({ modelConfidence: 92, checks: [{ name: 'balanced', passed: true, cap: 10 }] }).score).toBe(92)
  })

  it('clamps and rounds, and uses a middle score without a guess', () => {
    expect(scoreProposal({ modelConfidence: 150 }).score).toBe(100)
    expect(scoreProposal({ modelConfidence: -3 }).score).toBe(0)
    expect(scoreProposal({ modelConfidence: 71.6 }).score).toBe(72)
    expect(scoreProposal({ modelConfidence: 'very sure' }).score).toBe(50)
    expect(scoreProposal().score).toBe(50)
  })

  it('a failed check caps the score at its own cap, or the default', () => {
    expect(scoreProposal({ modelConfidence: 95, checks: [{ name: 'a', passed: false, cap: 30 }] }).score).toBe(30)
    expect(scoreProposal({ modelConfidence: 95, checks: [{ name: 'a', passed: false }] }).score).toBe(DEFAULT_FAILED_CAP)
  })

  it('takes the lowest cap and never raises a low guess', () => {
    const checks = [{ name: 'a', passed: false, cap: 70 }, { name: 'b', passed: false, cap: 20 }]
    expect(scoreProposal({ modelConfidence: 95, checks }).score).toBe(20)
    expect(scoreProposal({ modelConfidence: 10, checks }).score).toBe(10)
  })

  it('treats anything not clearly true as failed and drops junk checks', () => {
    const result = scoreProposal({ modelConfidence: 90, checks: [{ name: 'a', passed: 'yes' }, null, { passed: false, cap: 1 }] })
    expect(result.score).toBe(DEFAULT_FAILED_CAP)
    expect(result.checks).toEqual([{ name: 'a', passed: false }])
  })

  it('tax work without a quoted note is capped', () => {
    expect(scoreProposal({ modelConfidence: 99, needsSource: true }).score).toBe(NO_SOURCE_CAP)
    expect(scoreProposal({ modelConfidence: 99, needsSource: true, sources: [{ taxReportId: 'r1', quote: '  ' }] }).score).toBe(NO_SOURCE_CAP)
    expect(scoreProposal({ modelConfidence: 99, needsSource: true, sources: [{ taxReportId: 'r1', quote: 'VAT is 15%' }] }).score).toBe(99)
  })
})

describe('isLowConfidence', () => {
  it('uses 60 unless the admin chose another limit', () => {
    expect(isLowConfidence(59)).toBe(true)
    expect(isLowConfidence(60)).toBe(false)
    expect(isLowConfidence(65, 70)).toBe(true)
  })
})
