// shared/finance.test.js (Phase 20)
// Every formula in finance.js checked against answers worked out independently.
import { describe, it, expect } from 'vitest'
import {
  loanPayment, amortization, simpleInterest, compoundInterest, presentValue, futureValue,
  npv, irr, vatAdd, vatRemove, margin, breakEven, roi, depreciation,
} from './finance.js'

describe('loans', () => {
  it('monthly payment on 100 000 at 12% over 12 months', () => {
    expect(loanPayment({ principal: 100000, annualRatePct: 12, months: 12 })).toBeCloseTo(8884.88, 2)
  })

  it('a 0% loan is the principal split evenly', () => {
    expect(loanPayment({ principal: 1200, annualRatePct: 0, months: 12 })).toBe(100)
  })

  it('amortization has one row per month and ends at zero', () => {
    const rows = amortization({ principal: 100000, annualRatePct: 12, months: 12 })
    expect(rows).toHaveLength(12)
    expect(rows[0].n).toBe(1)
    expect(rows[0].interest).toBeCloseTo(1000, 2)
    expect(rows[0].principal).toBeCloseTo(7884.88, 2)
    expect(rows[11].balance).toBe(0)
    const repaid = rows.reduce((sum, r) => sum + r.principal, 0)
    expect(repaid).toBeCloseTo(100000, 1)
  })
})

describe('interest and time value', () => {
  it('simple interest returns the interest only', () => {
    expect(simpleInterest({ principal: 1000, annualRatePct: 10, years: 2 })).toBe(200)
  })

  it('compound interest returns the final amount, monthly by default', () => {
    expect(compoundInterest({ principal: 1000, annualRatePct: 12, years: 1 })).toBeCloseTo(1126.83, 2)
    expect(compoundInterest({ principal: 1000, annualRatePct: 10, years: 2, perYear: 1 })).toBeCloseTo(1210, 2)
  })

  it('present and future value are opposites', () => {
    expect(futureValue({ presentValue: 1000, annualRatePct: 10, years: 2 })).toBeCloseTo(1210, 2)
    expect(presentValue({ futureValue: 1210, annualRatePct: 10, years: 2 })).toBeCloseTo(1000, 2)
  })
})

describe('project appraisal', () => {
  it('npv does not discount the first cash flow', () => {
    expect(npv({ ratePct: 10, cashFlows: [-1000, 1100] })).toBeCloseTo(0, 2)
    expect(npv({ ratePct: 10, cashFlows: [-1000, 500, 500, 500] })).toBeCloseTo(243.43, 2)
  })

  it('irr finds the rate where npv is zero', () => {
    expect(irr({ cashFlows: [-1000, 1100] })).toBeCloseTo(10, 2)
    expect(irr({ cashFlows: [-1000, 600, 600] })).toBeCloseTo(13.07, 1)
  })

  it('irr is null when the cash flows never change sign', () => {
    expect(irr({ cashFlows: [100, 200] })).toBeNull()
    expect(irr({ cashFlows: [-100, -200] })).toBeNull()
  })

  it('roi is gain over cost', () => {
    expect(roi({ gain: 250, cost: 1000 })).toBe(25)
  })
})

describe('VAT, margin and break-even', () => {
  it('adds and removes VAT', () => {
    expect(vatAdd({ net: 100, ratePct: 15 })).toEqual({ net: 100, vat: 15, gross: 115 })
    expect(vatRemove({ gross: 115, ratePct: 15 })).toEqual({ net: 100, vat: 15, gross: 115 })
  })

  it('margin is on price, markup is on cost', () => {
    expect(margin({ cost: 60, price: 100 })).toEqual({ marginPct: 40, markupPct: 66.67, profit: 40 })
    expect(margin({ cost: 0, price: 100 }).markupPct).toBeNull()
  })

  it('break-even rounds up to whole units', () => {
    expect(breakEven({ fixedCosts: 1000, pricePerUnit: 25, variableCostPerUnit: 10 })).toBe(67)
  })

  it('break-even is null when each unit loses money', () => {
    expect(breakEven({ fixedCosts: 1000, pricePerUnit: 10, variableCostPerUnit: 10 })).toBeNull()
  })
})

describe('depreciation', () => {
  it('straight line writes off the same amount each year down to salvage', () => {
    const rows = depreciation({ cost: 10000, salvage: 1000, lifeYears: 3 })
    expect(rows.map((r) => r.expense)).toEqual([3000, 3000, 3000])
    expect(rows.at(-1).bookValue).toBe(1000)
  })

  it('declining balance starts higher and never goes below salvage', () => {
    const rows = depreciation({ cost: 10000, salvage: 1000, lifeYears: 5, method: 'declining' })
    expect(rows).toHaveLength(5)
    expect(rows[0].expense).toBe(4000)
    expect(rows[1].expense).toBe(2400)
    for (const r of rows) expect(r.bookValue).toBeGreaterThanOrEqual(1000)
    expect(rows.at(-1).bookValue).toBe(1000)
  })
})

describe('bad input', () => {
  it('is rejected with a readable message', () => {
    expect(() => loanPayment({ principal: 'abc', annualRatePct: 1, months: 12 })).toThrow(/must be/)
    expect(() => loanPayment({ principal: -5, annualRatePct: 1, months: 12 })).toThrow()
    expect(() => vatAdd({ net: 100, ratePct: -1 })).toThrow(/negative/)
  })
})
