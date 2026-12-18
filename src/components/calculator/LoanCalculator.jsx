// src/components/calculator/LoanCalculator.jsx (Phase 12, ONCE)
// Monthly payment for a loan, what it costs in total, and the payment-by-payment schedule.
// No props. Uses shared/finance.js (loanPayment, amortization), the same formulas the AI's calculate tool uses.
import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import FormField from '../shared/FormField'
import Button from '../shared/Button'
import ResultTable, { parseNumber } from './ResultTable'
import { loanPayment, amortization } from '../../../shared/finance'
import { ui } from '../../styles/ui'

const MAX_MONTHS = 1200 // 100 years

const FORM = { principal: '', rate: '', term: '', unit: 'months' }

export default function LoanCalculator() {
  const { t } = useI18n()
  const [form, setForm] = useState(FORM)
  const [errors, setErrors] = useState({})
  const [result, setResult] = useState(null)
  const [showSchedule, setShowSchedule] = useState(false)

  // changing any box clears the old answer, so a result never sits next to numbers it was not worked out from
  const set = (key) => (e) => {
    const value = e.target.value
    setForm((f) => ({ ...f, [key]: value }))
    setResult(null)
  }

  const submit = (e) => {
    e?.preventDefault?.()
    const next = {}
    const principal = parseNumber(form.principal)
    const rate = parseNumber(form.rate)
    const term = parseNumber(form.term)
    if (principal === null) next.principal = t('calculator.need_number')
    else if (principal <= 0) next.principal = t('calculator.need_positive')
    if (rate === null) next.rate = t('calculator.need_number')
    else if (rate < 0) next.rate = t('calculator.need_not_negative')
    const months = term === null ? null : form.unit === 'years' ? Math.round(term * 12 * 1e6) / 1e6 : term
    if (term === null) next.term = t('calculator.need_number')
    else if (!Number.isInteger(months) || months <= 0 || months > MAX_MONTHS) next.term = t('calculator.need_whole')
    setErrors(next)
    if (Object.keys(next).length) return setResult(null)

    try {
      const args = { principal, annualRatePct: rate, months }
      const payment = loanPayment(args)
      const rows = amortization(args)
      const totalPaid = Math.round(rows.reduce((sum, r) => sum + r.payment, 0) * 100) / 100
      const totalInterest = Math.round(rows.reduce((sum, r) => sum + r.interest, 0) * 100) / 100
      setResult({ payment, totalPaid, totalInterest, rows })
    } catch {
      setErrors({ form: t('calculator.calc_error') })
      setResult(null)
    }
  }

  const reset = () => {
    setForm(FORM)
    setErrors({})
    setResult(null)
    setShowSchedule(false)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
      <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))' }}>
        <FormField label={t('calculator.loan_principal')} error={errors.principal}>
          <input type="text" inputMode="decimal" value={form.principal} onChange={set('principal')} style={ui.input} />
        </FormField>
        <FormField label={t('calculator.loan_rate')} error={errors.rate}>
          <input type="text" inputMode="decimal" value={form.rate} onChange={set('rate')} style={ui.input} />
        </FormField>
        <FormField label={t('calculator.loan_term')} error={errors.term}>
          <input type="text" inputMode="numeric" value={form.term} onChange={set('term')} style={ui.input} />
        </FormField>
        <FormField label={t('calculator.loan_unit')}>
          <select value={form.unit} onChange={set('unit')} style={ui.input}>
            <option value="months">{t('calculator.loan_unit_months')}</option>
            <option value="years">{t('calculator.loan_unit_years')}</option>
          </select>
        </FormField>

        {errors.form && (
          <div role="alert" style={{ gridColumn: '1 / -1', ...ui.errorText }}>
            {errors.form}
          </div>
        )}
        <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
          <Button type="submit">{t('calculator.calculate')}</Button>
          <Button variant="ghost" onClick={reset}>
            {t('calculator.reset')}
          </Button>
        </div>
      </form>

      {result && (
        <>
          <ResultTable
            items={[
              { label: t('calculator.loan_payment'), value: result.payment, strong: true },
              { label: t('calculator.loan_total_paid'), value: result.totalPaid },
              { label: t('calculator.loan_total_interest'), value: result.totalInterest },
            ]}
          />
          <div>
            <Button variant="ghost" onClick={() => setShowSchedule((v) => !v)} aria-expanded={showSchedule}>
              {showSchedule ? t('calculator.hide_schedule') : t('calculator.show_schedule')}
            </Button>
          </div>
          {showSchedule && (
            <ResultTable
              caption={t('calculator.loan_schedule')}
              columns={[
                { key: 'n', label: t('calculator.col_n'), format: 'int' },
                { key: 'payment', label: t('calculator.col_payment'), format: 'money' },
                { key: 'interest', label: t('calculator.col_interest'), format: 'money' },
                { key: 'principal', label: t('calculator.col_principal'), format: 'money' },
                { key: 'balance', label: t('calculator.col_balance'), format: 'money' },
              ]}
              rows={result.rows}
            />
          )}
        </>
      )}
    </div>
  )
}
