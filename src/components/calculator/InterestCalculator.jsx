// src/components/calculator/InterestCalculator.jsx (Phase 12, ONCE)
// Simple interest, compound interest, present value and future value, one mode at a time.
// No props. Uses shared/finance.js (simpleInterest, compoundInterest, presentValue, futureValue).
import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import FormField from '../shared/FormField'
import Button from '../shared/Button'
import ResultTable, { parseNumber } from './ResultTable'
import { simpleInterest, compoundInterest, presentValue, futureValue } from '../../../shared/finance'
import { ui } from '../../styles/ui'

const MODES = ['simple', 'compound', 'pv', 'fv']
const PER_YEAR = [
  ['1', 'int_yearly'],
  ['2', 'int_half'],
  ['4', 'int_quarterly'],
  ['12', 'int_monthly'],
  ['365', 'int_daily'],
]
const FORM = { amount: '', rate: '', years: '', perYear: '12' }
const cents = (n) => Math.round((n + Number.EPSILON) * 100) / 100

export default function InterestCalculator() {
  const { t } = useI18n()
  const [mode, setMode] = useState('simple')
  const [form, setForm] = useState(FORM)
  const [errors, setErrors] = useState({})
  const [result, setResult] = useState(null)

  const set = (key) => (e) => {
    const value = e.target.value
    setForm((f) => ({ ...f, [key]: value }))
    setResult(null)
  }

  const changeMode = (e) => {
    setMode(e.target.value)
    setErrors({})
    setResult(null)
  }

  const amountLabel = { simple: 'int_principal', compound: 'int_principal', pv: 'int_future_input', fv: 'int_present_input' }[mode]
  const needsNonNegativeAmount = mode === 'simple' || mode === 'compound'

  const submit = (e) => {
    e?.preventDefault?.()
    const next = {}
    const amount = parseNumber(form.amount)
    const rate = parseNumber(form.rate)
    const years = parseNumber(form.years)
    if (amount === null) next.amount = t('calculator.need_number')
    else if (needsNonNegativeAmount && amount < 0) next.amount = t('calculator.need_not_negative')
    if (rate === null) next.rate = t('calculator.need_number')
    if (years === null) next.years = t('calculator.need_number')
    else if (years < 0) next.years = t('calculator.need_not_negative')
    setErrors(next)
    if (Object.keys(next).length) return setResult(null)

    try {
      if (mode === 'simple') {
        const interest = simpleInterest({ principal: amount, annualRatePct: rate, years })
        setResult([
          { label: t('calculator.int_earned'), value: interest, strong: true },
          { label: t('calculator.int_final'), value: cents(amount + interest) },
        ])
      } else if (mode === 'compound') {
        const final = compoundInterest({ principal: amount, annualRatePct: rate, years, perYear: Number(form.perYear) })
        setResult([
          { label: t('calculator.int_final'), value: final, strong: true },
          { label: t('calculator.int_earned'), value: cents(final - amount) },
        ])
      } else if (mode === 'pv') {
        setResult([{ label: t('calculator.int_pv_result'), value: presentValue({ futureValue: amount, annualRatePct: rate, years }), strong: true }])
      } else {
        setResult([{ label: t('calculator.int_fv_result'), value: futureValue({ presentValue: amount, annualRatePct: rate, years }), strong: true }])
      }
    } catch {
      setErrors({ form: t('calculator.calc_error') })
      setResult(null)
    }
  }

  const reset = () => {
    setForm(FORM)
    setErrors({})
    setResult(null)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
      <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))' }}>
        <FormField label={t('calculator.int_mode')} style={{ gridColumn: '1 / -1' }}>
          <select value={mode} onChange={changeMode} style={ui.input}>
            {MODES.map((m) => (
              <option key={m} value={m}>
                {t(`calculator.int_${m}`)}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label={t(`calculator.${amountLabel}`)} error={errors.amount}>
          <input type="text" inputMode="decimal" value={form.amount} onChange={set('amount')} style={ui.input} />
        </FormField>
        <FormField label={t('calculator.int_rate')} error={errors.rate}>
          <input type="text" inputMode="decimal" value={form.rate} onChange={set('rate')} style={ui.input} />
        </FormField>
        <FormField label={t('calculator.int_years')} error={errors.years}>
          <input type="text" inputMode="decimal" value={form.years} onChange={set('years')} style={ui.input} />
        </FormField>
        {mode === 'compound' && (
          <FormField label={t('calculator.int_per_year')}>
            <select value={form.perYear} onChange={set('perYear')} style={ui.input}>
              {PER_YEAR.map(([value, key]) => (
                <option key={value} value={value}>
                  {t(`calculator.${key}`)}
                </option>
              ))}
            </select>
          </FormField>
        )}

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

      {result && <ResultTable items={result} />}
    </div>
  )
}
