// src/components/AuditLog.jsx (Phase 13, ONCE)
// A reusable audit list: who did what and when. It only shows what it is given; the page does the loading.
//   <AuditLog entries={rows} hasMore loadingMore={false} onLoadMore={fn} />
import React from 'react'
import { useI18n } from '../i18n'
import Button from './shared/Button'
import Card from './shared/Card'
import EmptyState from './shared/EmptyState'
import { ui } from '../styles/ui'

export function actionLabel(t, action) {
  const key = `proposals.action_${String(action || '').replace(/\./g, '_')}`
  const text = t(key)
  return text === key ? String(action || '') : text
}

// Quotes every cell, and stops spreadsheet programs from running a cell as a formula
export function csvCell(value) {
  let s = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

export function toCsv(t, entries) {
  const head = ['audit_col_when', 'audit_col_who', 'audit_col_action', 'audit_col_record', 'audit_col_details'].map((k) => t(`proposals.${k}`))
  const rows = entries.map((e) => [
    e.created_at,
    e.actorName || e.actor_id || t('proposals.audit_system'),
    actionLabel(t, e.action),
    [e.entity, e.entity_id].filter(Boolean).join(' '),
    e.detail ? JSON.stringify(e.detail) : '',
  ])
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')
}

function download(text) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `acciox-audit-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function AuditLog({ entries = [], hasMore = false, onLoadMore, loadingMore = false }) {
  const { t, lang } = useI18n()
  const when = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
      {entries.length === 0 ? (
        <EmptyState icon="audit-log" title={t('proposals.audit_empty')} />
      ) : (
        <>
          <div>
            <Button variant="ghost" onClick={() => download(toCsv(t, entries))}>
              {t('proposals.audit_export')}
            </Button>
          </div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
            {entries.map((e) => (
              <li key={e.id}>
                <Card padding="sm">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
                    <strong>{actionLabel(t, e.action)}</strong>
                    <time dateTime={e.created_at} style={ui.muted}>{e.created_at ? when.format(new Date(e.created_at)) : ''}</time>
                  </div>
                  <div style={{ ...ui.muted, overflowWrap: 'anywhere' }}>
                    {[e.actorName || (e.actor_id ? t('proposals.audit_unknown') : t('proposals.audit_system')), e.entity].filter(Boolean).join(' · ')}
                  </div>
                  {(e.entity_id || e.detail) && (
                    <details>
                      <summary style={{ ...ui.muted, cursor: 'pointer' }}>{t('proposals.details')}</summary>
                      <pre style={{ margin: 'var(--sp-2) 0 0', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 'var(--fs-xs)' }}>
                        {[e.entity_id, e.detail ? JSON.stringify(e.detail, null, 2) : ''].filter(Boolean).join('\n')}
                      </pre>
                    </details>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}
      {hasMore && onLoadMore && (
        <div>
          <Button loading={loadingMore} onClick={onLoadMore}>{t('proposals.audit_load_more')}</Button>
        </div>
      )}
    </div>
  )
}
