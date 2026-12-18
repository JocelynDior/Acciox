// src/components/calculator/NpvIrrCalculator.jsx (Phase 12, ONCE)
// A list of cash flows (period 0 is today) -> net present value at a discount rate, and the internal rate of return.
// No props. Uses shared/finance.js (npv, irr), the same formulas the AI's calculate tool uses.
import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import FormField from '../shared/FormField'
import Button from '../shared/Button'
import ResultTable, { parseNumber } from './ResultTable'
import { npv, irr } from '../../../shared/finance'
import { ui } from '../../styles/ui'

const MIN_FLOWS = 2
const MAX_FLOWS = 50

export default function NpvIrrCalculator() {
  const { t } = useI18n()
  const [rate, setRate] = useState('')
  const [flows, setFlows] = useState(['', ''])
  const [errors, setErrors] = useState({ flows: [] })
  const [result, setResult] = useState(null)

  const changeRate = (e) => {
    setRate(e.target.value)
    setResult(null)
  }
  const changeFlow = (index) => (e) => {
    const value = e.target.value
    setFlows((list) => list.map((v, i) => (i === index ? value : v)))
    setResult(null)
  }
  const addFlow = () => {
    setFlows((list) => (list.length >= MAX_FLOWS ? list : [...list, '']))
    setResult(null)
  }
  const removeFlow = (index) => {
    setFlows((list) => (list.length <= MIN_FLOWS ? list : list.filter((_, i) => i !== index)))
    setErrors({ flows: [] })
    setResult(null)
  }

  const submit = (e) => {
    e?.preventDefault?.()
    const next = { flows: [] }
    const ratePct = parseNumber(rate)
    if (ratePct === null) next.rate = t('calculator.need_number')
    else if (ratePct < 0) next.rate = t('calculator.need_not_negative')
    const cashFlows = flows.map((text, i) => {
      const n = parseNumber(text)
      if (n === null) next.flows[i] = t('calculator.need_number')
      return n
    })
    if (flows.length < MIN_FLOWS) next.form = t('calculator.npv_min')
    const bad = next.rate || next.form || next.flows.some(Boolean)
    setErrors(next)
    if (bad) return setResult(null)

    try {
      const rateOfReturn = irr({ cashFlows })
      setResult([
        { label: t('calculator.npv_result'), value: npv({ ratePct, cashFlows }), strong: true },
        { label: t('calculator.irr_result'), value: rateOfReturn, format: 'pct', note: rateOfReturn === null ? t('calculator.irr_none') : undefined },
      ])
    } catch {
      setErrors({ flows: [], form: t('calculator.calc_error') })
      setResult(null)
    }
  }

  const reset = () => {
    setRate('')
    setFlows(['', ''])
    setErrors({ flows: [] })
    setResult(null)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
      <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))' }}>
        <FormField label={t('calculator.npv_rate')} error={errors.rate} style={{ gridColumn: '1 / -1', maxWidth: '20rem' }}>
          <input type="text" inputMode="decimal" value={rate} onChange={changeRate} style={ui.input} />
        </FormField>

        <fieldset style={{ gridColumn: '1 / -1', border: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
          <legend style={{ ...ui.label, padding: 0 }}>{t('calculator.npv_flows')}</legend>
          <p style={{ ...ui.muted, margin: 0 }}>{t('calculator.npv_hint')}</p>
          {flows.map((value, i) => (
            <div key={i} style={{ display: 'flex', gap: 'var(--sp-2)', alignItems: 'flex-start' }}>
              <FormField label={t('calculator.npv_flow_label', { n: i })} error={errors.flows?.[i]} style={{ flex: 1 }}>
                <input type="text" inputMode="decimal" value={value} onChange={changeFlow(i)} style={ui.input} />
              </FormField>
              {flows.length > MIN_FLOWS && (
                <Button variant="ghost" onClick={() => removeFlow(i)} aria-label={t('calculator.npv_remove', { n: i })} style={{ marginTop: '1.6rem' }}>
                  <span aria-hidden="true">✕</span>
                </Button>
              )}
            </div>
          ))}
          <div>
            <Button variant="ghost" onClick={addFlow} disabled={flows.length >= MAX_FLOWS}>
              <span aria-hidden="true">+ </span>
              {t('calculator.npv_add')}
            </Button>
          </div>
        </fieldset>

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
