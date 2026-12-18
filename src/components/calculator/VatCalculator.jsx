// src/components/calculator/VatCalculator.jsx (Phase 12, ONCE)
// Add VAT (or sales tax) to an amount, or take it out of an amount that already includes it.
// No props. Uses shared/finance.js (vatAdd, vatRemove), the same formulas the AI's calculate tool uses.
import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import FormField from '../shared/FormField'
import Button from '../shared/Button'
import ResultTable, { parseNumber } from './ResultTable'
import { vatAdd, vatRemove } from '../../../shared/finance'
import { ui } from '../../styles/ui'

const FORM = { amount: '', rate: '' }

export default function VatCalculator() {
  const { t } = useI18n()
  const [mode, setMode] = useState('add') // 'add' | 'remove'
  const [form, setForm] = useState(FORM)
  const [errors, setErrors] = useState({})
  const [result, setResult] = useState(null)

  const set = (key) => (e) => {
    const value = e.target.value
    setForm((f) => ({ ...f, [key]: value }))
    setResult(null)
  }
  const changeMode = (e) => {
    setMode(e.target.value === 'remove' ? 'remove' : 'add')
    setErrors({})
    setResult(null)
  }

  const submit = (e) => {
    e?.preventDefault?.()
    const next = {}
    const amount = parseNumber(form.amount)
    const rate = parseNumber(form.rate)
    if (amount === null) next.amount = t('calculator.need_number')
    else if (amount < 0) next.amount = t('calculator.need_not_negative')
    if (rate === null) next.rate = t('calculator.need_number')
    else if (rate < 0) next.rate = t('calculator.need_not_negative')
    setErrors(next)
    if (Object.keys(next).length) return setResult(null)

    try {
      const out = mode === 'add' ? vatAdd({ net: amount, ratePct: rate }) : vatRemove({ gross: amount, ratePct: rate })
      setResult([
        { label: t('calculator.vat_net'), value: out.net, strong: mode === 'remove' },
        { label: t('calculator.vat_amount'), value: out.vat },
        { label: t('calculator.vat_gross'), value: out.gross, strong: mode === 'add' },
      ])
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
        <FormField label={t('calculator.vat_mode')} style={{ gridColumn: '1 / -1' }}>
          <select value={mode} onChange={changeMode} style={ui.input}>
            <option value="add">{t('calculator.vat_add')}</option>
            <option value="remove">{t('calculator.vat_remove')}</option>
          </select>
        </FormField>
        <FormField label={t(mode === 'add' ? 'calculator.vat_net_input' : 'calculator.vat_gross_input')} error={errors.amount}>
          <input type="text" inputMode="decimal" value={form.amount} onChange={set('amount')} style={ui.input} />
        </FormField>
        <FormField label={t('calculator.vat_rate')} error={errors.rate}>
          <input type="text" inputMode="decimal" value={form.rate} onChange={set('rate')} style={ui.input} />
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

      {result && <ResultTable items={result} />}
    </div>
  )
}
