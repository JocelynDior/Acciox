// api/ai/tools/calculate.js (Phase 12, ONCE)
// The AI never does arithmetic itself. It calls this tool, which runs the SAME functions as the Calculator page
// (shared/finance.js), so a number from the AI always equals the number on the Calculator screen.
// Read only: nothing is saved anywhere.
import * as finance from '../../../shared/finance.js'

// name the AI uses -> the finance function and the inputs it needs
const CALCULATIONS = {
  loan_payment: { fn: finance.loanPayment, needs: ['principal', 'annualRatePct', 'months'], about: 'Fixed monthly payment of a loan' },
  amortization: { fn: finance.amortization, needs: ['principal', 'annualRatePct', 'months'], about: 'Loan schedule summary (payment, total interest, first and last rows)' },
  simple_interest: { fn: finance.simpleInterest, needs: ['principal', 'annualRatePct', 'years'], about: 'Interest earned with simple interest' },
  compound_interest: { fn: finance.compoundInterest, needs: ['principal', 'annualRatePct', 'years'], optional: ['perYear'], about: 'Final amount with compound interest (perYear defaults to 12)' },
  present_value: { fn: finance.presentValue, needs: ['futureValue', 'annualRatePct', 'years'], about: 'Value today of money received later' },
  future_value: { fn: finance.futureValue, needs: ['presentValue', 'annualRatePct', 'years'], about: 'Value later of money held today' },
  npv: { fn: finance.npv, needs: ['ratePct', 'cashFlows'], about: 'Net present value; the first cash flow is at time 0' },
  irr: { fn: finance.irr, needs: ['cashFlows'], about: 'Internal rate of return in percent (null when there is none)' },
  vat_add: { fn: finance.vatAdd, needs: ['net', 'ratePct'], about: 'Add VAT or sales tax to a net amount' },
  vat_remove: { fn: finance.vatRemove, needs: ['gross', 'ratePct'], about: 'Take VAT or sales tax out of a gross amount' },
  margin: { fn: finance.margin, needs: ['cost', 'price'], about: 'Margin %, markup % and profit' },
  break_even: { fn: finance.breakEven, needs: ['fixedCosts', 'pricePerUnit', 'variableCostPerUnit'], about: 'Whole units to sell to cover fixed costs (null if each unit loses money)' },
  roi: { fn: finance.roi, needs: ['gain', 'cost'], about: 'Return on investment in percent; gain is the profit made' },
  depreciation: { fn: finance.depreciation, needs: ['cost', 'lifeYears'], optional: ['salvage', 'method'], about: "Yearly expense and book value; method 'straight' or 'declining'" },
}

const NAMES = Object.keys(CALCULATIONS)
const NUMBER_FIELDS = [
  'principal', 'annualRatePct', 'months', 'years', 'perYear', 'futureValue', 'presentValue', 'ratePct',
  'net', 'gross', 'cost', 'price', 'fixedCosts', 'pricePerUnit', 'variableCostPerUnit', 'gain', 'salvage', 'lifeYears',
]
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

// A 360-month schedule is far too long to hand to the model, so it gets the totals plus the first and last rows.
function summarise(name, result) {
  if (name === 'amortization') {
    const totalInterest = round2(result.reduce((sum, r) => sum + r.interest, 0))
    const totalPaid = round2(result.reduce((sum, r) => sum + r.payment, 0))
    return { monthlyPayment: result[0].payment, months: result.length, totalPaid, totalInterest, firstRows: result.slice(0, 3), lastRow: result[result.length - 1] }
  }
  return result
}

// Used by the tool below and offered to other code as ctx.calculate(name, args).
export function runCalculation(name, args = {}) {
  const calc = CALCULATIONS[name]
  if (!calc) throw new Error(`Unknown calculation "${name}". Use one of: ${NAMES.join(', ')}`)

  const missing = calc.needs.filter((field) => args[field] === undefined || args[field] === null)
  if (missing.length) throw new Error(`${name} needs: ${missing.join(', ')}`)

  const inputs = {}
  for (const field of [...calc.needs, ...(calc.optional ?? [])]) {
    if (args[field] !== undefined && args[field] !== null) inputs[field] = args[field]
  }
  return { calculation: name, inputs, result: summarise(name, calc.fn(inputs)) }
}

export default {
  name: 'calculate',
  description:
    'Run a financial calculation. ALWAYS use this for any loan, interest, present or future value, NPV, IRR, VAT, margin, break-even, ROI or depreciation figure, and never work these out yourself. ' +
    `Choose "calculation" from: ${NAMES.map((n) => `${n} (${CALCULATIONS[n].about}; needs ${CALCULATIONS[n].needs.join(', ')}${CALCULATIONS[n].optional ? `; optional ${CALCULATIONS[n].optional.join(', ')}` : ''})`).join('; ')}. ` +
    'Rates are percentages: 5 means 5 percent. Read only.',
  access: 'read',
  parameters: {
    type: 'object',
    properties: {
      calculation: { type: 'string', enum: NAMES, description: 'Which calculation to run' },
      ...Object.fromEntries(NUMBER_FIELDS.map((f) => [f, { type: 'number' }])),
      cashFlows: { type: 'array', items: { type: 'number' }, description: 'For npv and irr: the first value is at time 0, usually negative' },
      method: { type: 'string', enum: ['straight', 'declining'], description: 'For depreciation' },
    },
    required: ['calculation'],
  },
  run: async (args, ctx) => {
    const { calculation, ...inputs } = args ?? {}
    return typeof ctx?.calculate === 'function' ? ctx.calculate(calculation, inputs) : runCalculation(calculation, inputs)
  },
}
