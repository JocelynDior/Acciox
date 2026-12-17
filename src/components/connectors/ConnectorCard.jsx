// src/components/connectors/ConnectorCard.jsx (Phase 11, ONCE)
// One accounting app (Xero or QuickBooks) for one company: its status and the buttons that fit the status.
//   <ConnectorCard connector={c} canManage={isAdmin} canSync syncing={busy === c.provider}
//                  onConnect={(c) => ...} onDisconnect={(c) => ...} onSync={(c) => ...} />
// `connector` is one entry of GET /api/connectors?companyId=:
//   { provider, label, configured, status, last_sync_at, last_result, last_message }
// canManage = may connect and disconnect (admins).  canSync = may press Sync now (admins, accountants, bookkeepers).
// The card never calls the server itself: it only asks the page to open the connect window, the
// "are you sure" box or to start a sync.
import React from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import Card from '../shared/Card'
import SyncStatusBadge from './SyncStatusBadge'
import { ui } from '../../styles/ui'

export default function ConnectorCard({
  connector,
  canManage = false,
  canSync = false,
  syncing = false,
  disabled = false,
  onConnect,
  onDisconnect,
  onSync,
}) {
  const { t, lang } = useI18n()
  const { label, configured, status, last_sync_at: lastSyncAt, last_result: lastResult, last_message: lastMessage } = connector

  const connected = status === 'connected'
  const needsAttention = status === 'needs_attention'
  const notConnected = !connected && !needsAttention
  const off = disabled || syncing

  const lastSync = lastSyncAt
    ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(lastSyncAt))
    : null

  return (
    <Card as="article" padding="md" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
        <h3 style={{ ...ui.subheading, overflowWrap: 'anywhere' }}>{label}</h3>
        <SyncStatusBadge status={status} lastSyncAt={lastSyncAt} />
      </div>

      {lastSync && <div style={ui.muted}>{t('connectors.last_sync', { date: lastSync })}</div>}

      {needsAttention && (
        <div role="status" style={ui.errorText}>
          {t('connectors.err_reauth_required')}
        </div>
      )}
      {lastResult === 'error' && lastMessage && !needsAttention && (
        <div role="status" style={ui.errorText}>
          {t('connectors.last_result_error', { message: lastMessage })}
        </div>
      )}

      {notConnected && !configured && (
        <div style={ui.muted}>
          <strong style={{ color: 'var(--fg)' }}>{t('connectors.not_configured')}.</strong>{' '}
          {t('connectors.not_configured_text', { provider: label })}
        </div>
      )}

      <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
        {canManage && (notConnected || needsAttention) && (
          <Button disabled={off || !configured} onClick={() => onConnect?.(connector)}>
            {needsAttention ? t('connectors.reconnect') : t('connectors.connect')}
          </Button>
        )}
        {canSync && connected && (
          <Button loading={syncing} disabled={disabled} onClick={() => onSync?.(connector)}>
            {syncing ? t('connectors.syncing') : t('connectors.sync_now')}
          </Button>
        )}
        {canManage && (connected || needsAttention) && (
          <Button variant="danger" disabled={off} onClick={() => onDisconnect?.(connector)}>
            {t('connectors.disconnect')}
          </Button>
        )}
      </div>
    </Card>
  )
}
