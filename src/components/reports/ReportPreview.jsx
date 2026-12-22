// src/components/reports/ReportPreview.jsx (Phase 15, ONCE)
// The report on screen, with a plain-language summary that a person can write or change.
//   <ReportPreview report={{ type, period, title, data, summaryText, status? }} companyName="..." onChange={fn} />
// data = { currency, summary: [{ key, value }], rows: [{ label, value }], series: [{ label, income, expenses }], notes: ['key'] }
import React from 'react'
import { useI18n } from '../../i18n'
import Card from '../shared/Card'
import FormField from '../shared/FormField'
import { BreakdownChart, IncomeExpenseChart } from '../ReportCharts'
import { formatMoney } from '../accounting/TransactionTable'
import { ui } from '../../styles/ui'

export default function ReportPreview({ report, companyName = '', onChange }) {
  const { t, lang } = useI18n()
  if (!report) return null
  const data = report.data ?? {}
  const currency = data.currency || 'ZAR'
  const money = (n) => formatMoney(lang, n, currency)
  const saved = Boolean(report.id)

  return (
    <Card>
      <div style={ui.stack}>
        <div>
          <h2 style={ui.subheading}>{report.title}</h2>
          <div style={ui.muted}>{companyName}</div>
        </div>
        {(data.notes ?? []).map((n) => (
          <p key={n} style={{ ...ui.muted, margin: 0 }}>{t(`reports.note_${n}`)}</p>
        ))}
        <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(9rem, 1fr))', gap: 'var(--sp-3)', margin: 0 }}>
          {(data.summary ?? []).map((s) => (
            <div key={s.key}>
              <dt style={ui.muted}>{t(`reports.${s.key}`)}</dt>
              <dd style={{ margin: 0, fontWeight: 700 }}>{money(s.value)}</dd>
            </div>
          ))}
        </dl>
        {data.series?.length > 0 && <IncomeExpenseChart data={data.series} currency={currency} />}
        {data.rows?.length > 0 ? (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--fs-sm)' }}>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.label} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: 'var(--sp-2) 0', overflowWrap: 'anywhere' }}>{r.label}</td>
                  <td style={{ padding: 'var(--sp-2) 0', textAlign: 'end', whiteSpace: 'nowrap' }}>{money(r.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p style={ui.muted}>{t('common.no_data')}</p>
        )}
        {data.rows?.length > 0 && <BreakdownChart data={data.rows} currency={currency} />}
        {saved ? (
          report.summaryText && <p style={{ whiteSpace: 'pre-wrap' }}>{report.summaryText}</p>
        ) : (
          <FormField label={t('reports.summary_text')}>
            <textarea value={report.summaryText ?? ''} maxLength={4000} rows={4} onChange={(e) => onChange({ ...report, summaryText: e.target.value })} style={{ ...ui.input, resize: 'vertical' }} />
          </FormField>
        )}
      </div>
    </Card>
  )
}
