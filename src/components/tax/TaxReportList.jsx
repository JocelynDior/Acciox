// src/components/tax/TaxReportList.jsx (Phase 16, ONCE)
// The library list, one card per report.
//   <TaxReportList reports={reports} onOpen={(report) => ...} />
// Report: { id, title, country, tax_year, status, updated_at, openWarnings }. Status is always a word.
import React from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import { ui } from '../../styles/ui'

export default function TaxReportList({ reports = [], onOpen }) {
  const { t, lang } = useI18n()
  const date = (v) => {
    const d = new Date(v)
    return v && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(d) : ''
  }
  return (
    <ul style={{ ...ui.stack, listStyle: 'none', margin: 0, padding: 0 }}>
      {reports.map((r) => (
        <li key={r.id} style={{ ...ui.card, ...ui.stack }}>
          <strong style={{ overflowWrap: 'anywhere' }}>{r.title}</strong>
          <div style={{ ...ui.row, ...ui.muted, flexWrap: 'wrap' }}>
            <span>{r.country} · {r.tax_year}</span>
            <span style={ui.pill}>{t(`tax.status_${r.status}`)}</span>
            {r.openWarnings > 0 && (
              <span style={ui.pill}>
                <span aria-hidden="true">! </span>
                {t('tax.warnings_title')}: {t('tax.warnings_count', { count: r.openWarnings })}
              </span>
            )}
            {date(r.updated_at) && <span>{t('tax.updated', { date: date(r.updated_at) })}</span>}
          </div>
          <div>
            <Button variant="ghost" onClick={() => onOpen?.(r)} aria-label={`${t('tax.open')}: ${r.title}`}>
              {t('tax.open')}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  )
}
