// src/components/reports/ReportBuilder.jsx (Phase 15, ONCE)
// Pick the report type and period.
//   <ReportBuilder busy={false} onBuild={({ type, from, to }) => ...} />
import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import Card from '../shared/Card'
import FormField from '../shared/FormField'
import { ui } from '../../styles/ui'

export const REPORT_TYPES = ['profit_loss', 'balance', 'cashflow', 'vat']

const pad = (n) => String(n).padStart(2, '0')
const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export default function ReportBuilder({ busy = false, onBuild }) {
  const { t } = useI18n()
  const [type, setType] = useState('profit_loss')
  const [from, setFrom] = useState(() => `${new Date().getFullYear()}-01-01`)
  const [to, setTo] = useState(() => day(new Date()))
  const valid = from && to && from <= to

  const submit = (e) => {
    e.preventDefault()
    if (valid && !busy) onBuild({ type, from, to })
  }

  return (
    <Card>
      <form onSubmit={submit} style={{ display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))', alignItems: 'end' }}>
        <FormField label={t('reports.type')}>
          <select value={type} onChange={(e) => setType(e.target.value)} style={ui.input}>
            {REPORT_TYPES.map((k) => (
              <option key={k} value={k}>{t(`reports.type_${k}`)}</option>
            ))}
          </select>
        </FormField>
        <FormField label={t('reports.from')}>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={ui.input} />
        </FormField>
        <FormField label={t('reports.to')} error={from && to && from > to ? t('reports.date_error') : undefined}>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} style={ui.input} />
        </FormField>
        <div>
          <Button type="submit" loading={busy} disabled={!valid}>{t('reports.build')}</Button>
        </div>
      </form>
    </Card>
  )
}
