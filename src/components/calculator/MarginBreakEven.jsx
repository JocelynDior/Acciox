// src/components/calculator/MarginBreakEven.jsx (Phase 12, ONCE)
// Three small calculators on one tab, each with its own boxes and answer:
//   margin and markup (cost + price) | break-even units (fixed costs, price, variable cost) | return on investment (gain + cost)
// No props. Uses shared/finance.js (margin, breakEven, roi), the same formulas the AI's calculate tool uses.
import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import FormField from '../shared/FormField'
import Button from '../shared/Button'
import ResultTable, { parseNumber } from './ResultTable'
import { margin, breakEven, roi } from '../../../shared/finance'
import { ui } from '../../styles/ui'

const gridStyle = { display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))' }

// One titled block: a form built from `fields`, and `compute(values)` that returns result items (or throws).
//   fields   [{ key, label, rule }]   rule: 'positive' | 'not_negative' | 'any'
function Calculator({ title, fields, compute }) {
  const { t } = useI18n()
  const empty = Object.fromEntries(fields.map((f) => [f.key, '']))
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState({})
  const [result, setResult] = useState(null)

  const set = (key) => (e) => {
    const value = e.target.value
    setForm((f) => ({ ...f, [key]: value }))
    setResult(null)
  }

  const submit = (e) => {
    e?.preventDefault?.()
    const next = {}
    const values = {}
    for (const field of fields) {
      const n = parseNumber(form[field.key])
      values[field.key] = n
      if (n === null) next[field.key] = t('calculator.need_number')
      else if (field.rule === 'positive' && n <= 0) next[field.key] = t('calculator.need_positive')
      else if (field.rule === 'not_negative' && n < 0) next[field.key] = t('calculator.need_not_negative')
    }
    setErrors(next)
    if (Object.keys(next).length) return setResult(null)
    try {
      setResult(compute(values))
    } catch {
      setErrors({ form: t('calculator.calc_error') })
      setResult(null)
    }
  }

  const reset = () => {
    setForm(empty)
    setErrors({})
    setResult(null)
  }

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
      <h3 style={{ margin: 0, fontSize: 'var(--fs-lg)' }}>{title}</h3>
      <form onSubmit={submit} noValidate style={gridStyle}>
        {fields.map((field) => (
          <FormField key={field.key} label={field.label} error={errors[field.key]}>
            <input type="text" inputMode="decimal" value={form[field.key]} onChange={set(field.key)} style={ui.input} />
          </FormField>
        ))}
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
    </section>
  )
}

export default function MarginBreakEven() {
  const { t } = useI18n()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-6)' }}>
      <Calculator
        title={t('calculator.mb_margin_title')}
        fields={[
          { key: 'cost', label: t('calculator.mb_cost'), rule: 'not_negative' },
          { key: 'price', label: t('calculator.mb_price'), rule: 'positive' },
        ]}
        compute={({ cost, price }) => {
          const out = margin({ cost, price })
          return [
            { label: t('calculator.mb_margin'), value: out.marginPct, format: 'pct', strong: true },
            { label: t('calculator.mb_markup'), value: out.markupPct, format: 'pct', note: out.markupPct === null ? t('calculator.mb_markup_none') : undefined },
            { label: t('calculator.mb_profit'), value: out.profit },
          ]
        }}
      />

      <Calculator
        title={t('calculator.mb_break_title')}
        fields={[
          { key: 'fixedCosts', label: t('calculator.mb_fixed'), rule: 'not_negative' },
          { key: 'pricePerUnit', label: t('calculator.mb_unit_price'), rule: 'positive' },
          { key: 'variableCostPerUnit', label: t('calculator.mb_unit_cost'), rule: 'not_negative' },
        ]}
        compute={(values) => {
          const units = breakEven(values)
          return [{ label: t('calculator.mb_break_units'), value: units, format: 'int', strong: true, note: units === null ? t('calculator.mb_break_none') : undefined }]
        }}
      />

      <Calculator
        title={t('calculator.mb_roi_title')}
        fields={[
          { key: 'gain', label: t('calculator.mb_gain'), rule: 'any' },
          { key: 'cost', label: t('calculator.mb_roi_cost'), rule: 'positive' },
        ]}
        compute={(values) => [{ label: t('calculator.mb_roi'), value: roi(values), format: 'pct', strong: true }]}
      />
    </div>
  )
}
