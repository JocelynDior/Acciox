// src/components/dashboard/PendingApprovalsPanel.jsx (Phase 9, ONCE)
// The admin dashboard panel: the latest sign-ups waiting for approval, each with Approve and Delete.
//   <PendingApprovalsPanel onChange={reloadCounts} />       onChange runs after an approval or deletion so the counts above refresh
// Uses the Phase 10 endpoints: GET /api/admin/users?status=pending, POST /api/admin/users/:id/approve, POST .../reject.
// "Delete" removes a PENDING account (the server's reject route), so it asks first.
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiFetch } from '../../api/apiClient'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import Card from '../shared/Card'
import EmptyState from '../shared/EmptyState'
import Modal from '../shared/Modal'
import Skeleton from '../shared/Skeleton'
import { ui } from '../../styles/ui'

const SHOWN = 5

export default function PendingApprovalsPanel({ onChange }) {
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const { data, loading, error, reload } = useApiData('/api/admin/users?status=pending')
  const [busyId, setBusyId] = useState(null)
  const [failure, setFailure] = useState('')
  const [toDelete, setToDelete] = useState(null)

  const all = Array.isArray(data) ? data : data?.users ?? []
  const latest = [...all].sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)).slice(0, SHOWN)

  const roleLabel = (role) => (role === 'client' ? t('dashboard.role_client') : t(`auth.role_${role}`))
  const when = (iso) => (iso ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(iso)) : '')

  const act = async (user, action) => {
    setBusyId(user.id)
    setFailure('')
    try {
      await apiFetch(`/api/admin/users/${user.id}/${action}`, { method: 'POST', body: {} })
      await reload()
      onChange?.()
    } catch (err) {
      setFailure(err.message || t('dashboard.action_failed'))
    } finally {
      setBusyId(null)
      setToDelete(null)
    }
  }

  return (
    <Card as="section" aria-label={t('dashboard.pending_approvals')} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-3)' }}>
        <h2 style={ui.subheading}>{t('dashboard.pending_approvals')}</h2>
        <Button variant="ghost" onClick={() => navigate('/admin/users')}>
          {t('dashboard.view_all')}
        </Button>
      </div>

      {loading && !data ? (
        <Skeleton lines={3} />
      ) : error ? (
        <div role="alert" style={ui.errorText}>{error}</div>
      ) : latest.length === 0 ? (
        <EmptyState title={t('dashboard.no_pending')} style={{ border: 'none', padding: 'var(--sp-3)' }} />
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
          {latest.map((u) => (
            <li key={u.id} style={{ ...ui.card, padding: 'var(--sp-3)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{u.name || u.username || u.email}</div>
                <div style={{ ...ui.muted, overflowWrap: 'anywhere' }}>{u.email}</div>
                <div style={ui.muted}>
                  {roleLabel(u.role)}
                  {u.created_at ? ` · ${when(u.created_at)}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
                <Button loading={busyId === u.id} disabled={busyId !== null} onClick={() => act(u, 'approve')}>
                  {t('dashboard.approve')}
                </Button>
                <Button variant="danger" disabled={busyId !== null} onClick={() => setToDelete(u)}>
                  {t('dashboard.delete')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {failure && <div role="alert" style={ui.errorText}>{failure}</div>}

      <Modal open={Boolean(toDelete)} onClose={() => (busyId ? null : setToDelete(null))} title={t('dashboard.confirm_delete_title')}>
        <p style={{ marginTop: 0, overflowWrap: 'anywhere' }}>{t('dashboard.confirm_delete_text', { name: toDelete?.name || toDelete?.email || '' })}</p>
        <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button variant="ghost" disabled={busyId !== null} onClick={() => setToDelete(null)}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" loading={busyId !== null} onClick={() => act(toDelete, 'reject')}>
            {t('dashboard.delete')}
          </Button>
        </div>
      </Modal>
    </Card>
  )
}
