// shared/finance.js (Phase 4, ONCE)
// ALL finance formulas. The Calculator page AND the AI (api/ai/tools/calculate.js) call these,
// so a number is the same wherever it is shown. Rates are percentages (5 means 5%).
// Money results are rounded to 2 decimals; percentages to 2 decimals (irr to 4).

const num = (value, name) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${name} must be a number`)
  return value
}
const positive = (value, name) => {
  if (num(value, name) <= 0) throw new Error(`${name} must be greater than 0`)
  return value
}
const nonNegative = (value, name) => {
  if (num(value, name) < 0) throw new Error(`${name} cannot be negative`)
  return value
}
const round = (value, places = 2) => {
  const f = 10 ** places
  return Math.round((value + Number.EPSILON) * f) / f
}
const pct = (ratePct) => num(ratePct, 'rate') / 100

export const loanPayment = ({ principal, annualRatePct, months }) => {
  positive(principal, 'principal')
  nonNegative(annualRatePct, 'annualRatePct')
  if (!Number.isInteger(months) || months <= 0) throw new Error('months must be a whole number above 0')
  const r = pct(annualRatePct) / 12
  if (r === 0) return round(principal / months)
  return round((principal * r) / (1 - (1 + r) ** -months))
}

export const amortization = ({ principal, annualRatePct, months }) => {
  const r = pct(annualRatePct) / 12
  const payment = loanPayment({ principal, annualRatePct, months })
  const rows = []
  let balance = principal
  for (let n = 1; n <= months; n++) {
    const interest = round(balance * r)
    // the last payment clears whatever is left, so rounding never leaves a stray cent
    const paid = n === months ? round(balance + interest) : payment
    const principalPart = round(paid - interest)
    balance = n === months ? 0 : round(balance - principalPart)
    rows.push({ n, payment: paid, interest, principal: principalPart, balance })
  }
  return rows
}

export const simpleInterest = ({ principal, annualRatePct, years }) => {
  nonNegative(principal, 'principal')
  nonNegative(years, 'years')
  return round(principal * pct(annualRatePct) * years)
}

// returns the final amount (principal + interest)
export const compoundInterest = ({ principal, annualRatePct, years, perYear = 12 }) => {
  nonNegative(principal, 'principal')
  nonNegative(years, 'years')
  positive(perYear, 'perYear')
  return round(principal * (1 + pct(annualRatePct) / perYear) ** (perYear * years))
}

export const presentValue = ({ futureValue: fv, annualRatePct, years }) => {
  nonNegative(years, 'years')
  return round(num(fv, 'futureValue') / (1 + pct(annualRatePct)) ** years)
}

export const futureValue = ({ presentValue: pv, annualRatePct, years }) => {
  nonNegative(years, 'years')
  return round(num(pv, 'presentValue') * (1 + pct(annualRatePct)) ** years)
}

const npvRaw = (rate, cashFlows) => cashFlows.reduce((sum, cf, t) => sum + cf / (1 + rate) ** t, 0)
const checkFlows = (cashFlows) => {
  if (!Array.isArray(cashFlows) || cashFlows.length < 2) throw new Error('cashFlows needs at least 2 values')
  cashFlows.forEach((cf, i) => num(cf, `cashFlows[${i}]`))
}

// the first cash flow is at time 0 (not discounted)
export const npv = ({ ratePct, cashFlows }) => {
  checkFlows(cashFlows)
  return round(npvRaw(pct(ratePct), cashFlows))
}

// returns a percentage, or null when there is no sign change or no answer is found
export const irr = ({ cashFlows }) => {
  checkFlows(cashFlows)
  if (!cashFlows.some((c) => c < 0) || !cashFlows.some((c) => c > 0)) return null
  let lo = -0.9999
  let hi = 1
  let fLo = npvRaw(lo, cashFlows)
  let fHi = npvRaw(hi, cashFlows)
  while (fLo * fHi > 0 && hi < 1e6) {
    hi *= 2
    fHi = npvRaw(hi, cashFlows)
  }
  if (fLo * fHi > 0) return null
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    const fMid = npvRaw(mid, cashFlows)
    if (Math.abs(fMid) < 1e-9) return round(mid * 100, 4)
    if (fLo * fMid < 0) { hi = mid } else { lo = mid; fLo = fMid }
  }
  return round(((lo + hi) / 2) * 100, 4)
}

export const vatAdd = ({ net, ratePct }) => {
  nonNegative(net, 'net')
  nonNegative(ratePct, 'ratePct')
  const vat = round(net * pct(ratePct))
  return { net: round(net), vat, gross: round(net + vat) }
}

export const vatRemove = ({ gross, ratePct }) => {
  nonNegative(gross, 'gross')
  nonNegative(ratePct, 'ratePct')
  const net = round(gross / (1 + pct(ratePct)))
  return { net, vat: round(gross - net), gross: round(gross) }
}

export const margin = ({ cost, price }) => {
  nonNegative(cost, 'cost')
  positive(price, 'price')
  const profit = round(price - cost)
  return {
    marginPct: round(((price - cost) / price) * 100),
    markupPct: cost === 0 ? null : round(((price - cost) / cost) * 100),
    profit,
  }
}

// whole units needed to cover fixed costs (rounded up); null if each unit loses money
export const breakEven = ({ fixedCosts, pricePerUnit, variableCostPerUnit }) => {
  nonNegative(fixedCosts, 'fixedCosts')
  nonNegative(variableCostPerUnit, 'variableCostPerUnit')
  positive(pricePerUnit, 'pricePerUnit')
  const contribution = pricePerUnit - variableCostPerUnit
  if (contribution <= 0) return null
  return Math.ceil(fixedCosts / contribution)
}

export const roi = ({ gain, cost }) => {
  positive(cost, 'cost')
  return round((num(gain, 'gain') / cost) * 100)
}

// gain = what the investment returned (profit), so ROI = gain / cost

export const depreciation = ({ cost, salvage = 0, lifeYears, method = 'straight' }) => {
  positive(cost, 'cost')
  nonNegative(salvage, 'salvage')
  if (salvage >= cost) throw new Error('salvage must be less than cost')
  if (!Number.isInteger(lifeYears) || lifeYears <= 0) throw new Error('lifeYears must be a whole number above 0')
  if (method !== 'straight' && method !== 'declining') throw new Error("method must be 'straight' or 'declining'")

  const rows = []
  let book = cost
  for (let year = 1; year <= lifeYears; year++) {
    let expense
    if (year === lifeYears) {
      expense = book - salvage // the last year lands exactly on salvage value
    } else if (method === 'straight') {
      expense = (cost - salvage) / lifeYears
    } else {
      expense = Math.min(book * (2 / lifeYears), book - salvage) // double-declining balance
    }
    expense = round(expense)
    book = round(book - expense)
    rows.push({ year, expense, bookValue: book })
  }
  return rows
}
