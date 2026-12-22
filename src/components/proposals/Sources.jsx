// src/components/proposals/Sources.jsx (Phase 13, ONCE)
// The tax-report lines the assistant relied on, quoted as saved with the suggestion.
import React from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../i18n'
import { ui } from '../../styles/ui'

export default function Sources({ sources }) {
  const { t } = useI18n()
  const list = (Array.isArray(sources) ? sources : []).filter((s) => typeof s?.quote === 'string' && s.quote.trim())
  if (!list.length) return null

  return (
    <details>
      <summary style={{ ...ui.muted, cursor: 'pointer' }}>{t('proposals.sources', { n: list.length })}</summary>
      <ul style={{ listStyle: 'none', margin: 'var(--sp-2) 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
        {list.map((s, i) => (
          <li key={`${s.taxReportId || 'note'}-${i}`} style={{ borderInlineStart: '3px solid var(--purple)', paddingInlineStart: 'var(--sp-3)' }}>
            <blockquote style={{ margin: 0, fontSize: 'var(--fs-sm)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{s.quote}</blockquote>
            {s.taxReportId && (
              <Link to={`/tax-reports/${s.taxReportId}`} style={{ ...ui.muted, textDecoration: 'underline' }}>
                {t('proposals.open_report')}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}
