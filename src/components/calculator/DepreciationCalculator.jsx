// src/components/calculator/DepreciationCalculator.jsx (Phase 12, ONCE)
// How an asset loses value year by year: straight-line, or declining balance at double the straight-line rate.
// No props. Uses shared/finance.js (depreciation), the same formula the AI's calculate tool uses.
import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import FormField from '../shared/FormField'
import Button from '../shared/Button'
import ResultTable, { parseNumber } from './ResultTable'
import { depreciation } from '../../../shared/finance'
import { ui } from '../../styles/ui'

const MAX_YEARS = 100
const FORM = { cost: '', salvage: '', life: '', method: 'straight' }

export default function DepreciationCalculator() {
  const { t } = useI18n()
  const [form, setForm] = useState(FORM)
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
    const cost = parseNumber(form.cost)
    const salvage = form.salvage.trim() === '' ? 0 : parseNumber(form.salvage) // an empty box means no end value
    const life = parseNumber(form.life)
    if (cost === null) next.cost = t('calculator.need_number')
    else if (cost <= 0) next.cost = t('calculator.need_positive')
    if (salvage === null) next.salvage = t('calculator.need_number')
    else if (salvage < 0) next.salvage = t('calculator.need_not_negative')
    else if (cost !== null && cost > 0 && salvage >= cost) next.salvage = t('calculator.dep_salvage_low')
    if (life === null) next.life = t('calculator.need_number')
    else if (!Number.isInteger(life) || life <= 0 || life > MAX_YEARS) next.life = t('calculator.need_whole')
    setErrors(next)
    if (Object.keys(next).length) return setResult(null)

    try {
      const rows = depreciation({ cost, salvage, lifeYears: life, method: form.method })
      setResult({ rows, total: Math.round((cost - salvage + Number.EPSILON) * 100) / 100 })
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
        <FormField label={t('calculator.dep_cost')} error={errors.cost}>
          <input type="text" inputMode="decimal" value={form.cost} onChange={set('cost')} style={ui.input} />
        </FormField>
        <FormField label={t('calculator.dep_salvage')} error={errors.salvage}>
          <input type="text" inputMode="decimal" value={form.salvage} onChange={set('salvage')} style={ui.input} />
        </FormField>
        <FormField label={t('calculator.dep_life')} error={errors.life}>
          <input type="text" inputMode="numeric" value={form.life} onChange={set('life')} style={ui.input} />
        </FormField>
        <FormField label={t('calculator.dep_method')}>
          <select value={form.method} onChange={set('method')} style={ui.input}>
            <option value="straight">{t('calculator.dep_straight')}</option>
            <option value="declining">{t('calculator.dep_declining')}</option>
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
        <ResultTable
          items={[{ label: t('calculator.dep_total'), value: result.total, strong: true }]}
          caption={t('calculator.dep_schedule')}
          columns={[
            { key: 'year', label: t('calculator.col_year'), format: 'int' },
            { key: 'expense', label: t('calculator.col_expense'), format: 'money' },
            { key: 'bookValue', label: t('calculator.col_book'), format: 'money' },
          ]}
          rows={result.rows}
        />
      )}
    </div>
  )
}
