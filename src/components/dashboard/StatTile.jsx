// src/components/dashboard/StatTile.jsx (Phase 9, ONCE)
// A small number tile with a pink-to-purple border, for the counts on a dashboard.
//   <StatTile label={t('dashboard.pending_approvals')} value={12} />
//   <StatTile label="..." value={3} hint="..." onClick={() => navigate('/admin/users')} loading={isLoading} />
// With onClick the whole tile is a button. While loading, a grey placeholder shows instead of the number.
import React from 'react'
import { useI18n } from '../../i18n'
import Skeleton from '../shared/Skeleton'
import { ui } from '../../styles/ui'

export default function StatTile({ label, value, hint, onClick, loading = false, style }) {
  const { lang } = useI18n()
  const shown = typeof value === 'number' ? value.toLocaleString(lang) : value ?? '–'

  const body = (
    <>
      <span style={{ ...ui.muted, display: 'block', lineHeight: 1.25, overflowWrap: 'anywhere' }}>{label}</span>
      {loading ? (
        <Skeleton width="3.5rem" height="2rem" style={{ marginTop: 'var(--sp-2)' }} />
      ) : (
        <span style={{ display: 'block', marginTop: 'var(--sp-1)', fontSize: 'var(--fs-3xl)', fontWeight: 800, lineHeight: 1.1 }}>{shown}</span>
      )}
      {hint && !loading && <span style={{ ...ui.muted, display: 'block', marginTop: 'var(--sp-1)' }}>{hint}</span>}
    </>
  )

  const box = { ...ui.cardGrad, padding: 'var(--sp-4)', minWidth: 0, textAlign: 'start', color: 'var(--fg)', ...style }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} style={{ ...box, cursor: 'pointer', width: '100%', font: 'inherit' }}>
        {body}
      </button>
    )
  }
  return <div style={box}>{body}</div>
}
