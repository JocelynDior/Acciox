// src/components/connectors/SyncStatusBadge.jsx (Phase 11, ONCE)
// A small pill that says how one plug-in connection is doing.
//   <SyncStatusBadge status={connector.status} lastSyncAt={connector.last_sync_at} />
// status comes from GET /api/connectors: 'connected' | 'needs_attention' | 'not_connected'.
// Four looks, each with its own word AND its own shape, so it never relies on colour alone:
//   Connected         filled with the pink-to-purple gradient, tick
//   Never synced      purple outline, circle      (connected, but no sync has run yet)
//   Needs attention   dashed pink outline, "!"
//   Not connected     plain grey outline, dash
import React from 'react'
import { useI18n } from '../../i18n'

export function badgeKind(status, lastSyncAt) {
  if (status === 'needs_attention') return 'needs_attention'
  if (status === 'connected') return lastSyncAt ? 'connected' : 'never_synced'
  return 'not_connected'
}

const LOOK = {
  connected: { glyph: '✓', style: { background: 'var(--grad)', color: '#ffffff', border: '1px solid transparent' } },
  never_synced: { glyph: '○', style: { background: 'transparent', color: 'var(--fg)', border: '1.5px solid var(--purple)' } },
  needs_attention: { glyph: '!', style: { background: 'transparent', color: 'var(--fg)', border: '1.5px dashed var(--pink)' } },
  not_connected: { glyph: '–', style: { background: 'transparent', color: 'var(--fg-muted)', border: '1px solid var(--border-strong)' } },
}

export default function SyncStatusBadge({ status, lastSyncAt = null, style }) {
  const { t } = useI18n()
  const kind = badgeKind(status, lastSyncAt)
  const look = LOOK[kind]

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 'var(--sp-1)',
        padding: '0.15rem 0.65rem',
        borderRadius: 'var(--radius-pill)',
        fontSize: 'var(--fs-xs)',
        fontWeight: 700,
        whiteSpace: 'nowrap',
        ...look.style,
        ...style,
      }}
    >
      <span aria-hidden="true">{look.glyph}</span>
      {t(`connectors.status_${kind}`)}
    </span>
  )
}
