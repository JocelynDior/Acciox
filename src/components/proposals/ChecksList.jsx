// src/components/proposals/ChecksList.jsx (Phase 13, ONCE)
// The real checks behind the confidence score. Failed ones first. A word and a symbol, never colour alone.
import React from 'react'
import { useI18n } from '../../i18n'
import { ui } from '../../styles/ui'

export function checkLabel(t, name) {
  const key = `proposals.check_${name}`
  const text = t(key)
  return text === key ? String(name || '').replace(/_/g, ' ') : text
}

export default function ChecksList({ checks }) {
  const { t } = useI18n()
  const list = (Array.isArray(checks) ? checks : []).filter((c) => c?.name)
  if (!list.length) return null

  const sorted = [...list].sort((a, b) => Number(a.passed === true) - Number(b.passed === true))
  const failed = list.filter((c) => c.passed !== true).length

  return (
    <details open={failed > 0}>
      <summary style={{ ...ui.muted, cursor: 'pointer' }}>
        {failed > 0 ? t('proposals.checks_failed', { n: failed }) : t('proposals.checks_passed', { n: list.length })}
      </summary>
      <ul style={{ listStyle: 'none', margin: 'var(--sp-2) 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' }}>
        {sorted.map((c, i) => (
          <li key={`${c.name}-${i}`} style={{ fontSize: 'var(--fs-sm)', color: c.passed === true ? 'var(--fg-muted)' : 'var(--fg)' }}>
            <span aria-hidden="true">{c.passed === true ? '✓ ' : '✕ '}</span>
            <strong>{c.passed === true ? t('proposals.check_pass') : t('proposals.check_fail')}:</strong> {checkLabel(t, c.name)}
          </li>
        ))}
      </ul>
    </details>
  )
}
