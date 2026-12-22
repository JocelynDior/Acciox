// src/components/proposals/DiffView.jsx (Phase 13, ONCE)
// Before and after of what will change if a suggestion is approved.
//   <DiffView before={proposal.before} after={proposal.payload} names={{ [id]: 'readable name' }} />
// before may be null (something new is being created).
import React from 'react'
import { useI18n } from '../../i18n'
import { ui } from '../../styles/ui'

// transactionId -> "Transaction id", due_date -> "Due date"
export function fieldLabel(key) {
  const words = String(key).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const isGroup = (v) => v !== null && typeof v === 'object'

function Value({ value, names }) {
  const { t } = useI18n()
  if (value === null || value === undefined || value === '') return <em style={{ color: 'var(--fg-muted)' }}>{t('proposals.empty_value')}</em>
  return <span>{names[value] ?? String(value)}</span>
}

function Rows({ before, after, names }) {
  const { t } = useI18n()
  const list = Array.isArray(after)
  return Object.entries(after).map(([key, value]) => {
    const old = before?.[key]
    if (isGroup(value)) {
      const title = list ? t('proposals.item', { n: Number(key) + 1 }) : key === 'items' ? null : fieldLabel(key)
      const inner = <Rows before={old} after={value} names={names} />
      if (!title) return <React.Fragment key={key}>{inner}</React.Fragment>
      return (
        <li key={key}>
          <strong style={{ fontSize: 'var(--fs-sm)' }}>{title}</strong>
          <ul style={{ listStyle: 'none', margin: 'var(--sp-1) 0 0', paddingInlineStart: 'var(--sp-3)', borderInlineStart: '2px solid var(--border)' }}>{inner}</ul>
        </li>
      )
    }
    const compare = old !== undefined
    const changed = compare && String(old ?? '') !== String(value ?? '')
    return (
      <li key={key} style={{ padding: 'var(--sp-1) 0', overflowWrap: 'anywhere' }}>
        <div style={ui.muted}>{list ? t('proposals.item', { n: Number(key) + 1 }) : fieldLabel(key)}</div>
        {compare && changed && (
          <div style={{ color: 'var(--fg-muted)' }}>
            {t('proposals.before')}: <del><Value value={old} names={names} /></del>
          </div>
        )}
        <div style={{ fontWeight: changed || !compare ? 600 : 400 }}>
          {compare && changed ? `${t('proposals.after')}: ` : ''}
          <Value value={value} names={names} />
        </div>
      </li>
    )
  })
}

export default function DiffView({ before = null, after, names = {} }) {
  const { t } = useI18n()
  if (!isGroup(after) || Object.keys(after).length === 0) return <p style={ui.muted}>{t('proposals.no_changes')}</p>
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
      <Rows before={before} after={after} names={names} />
    </ul>
  )
}
