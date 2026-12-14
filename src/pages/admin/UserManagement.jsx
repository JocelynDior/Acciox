// src/pages/admin/UserManagement.jsx (Phase 10, REWRITTEN once)
// Admin only. Everyone with an account, in three tabs: Pending, Active, Suspended.
//   /admin/users            opens on Pending       /admin/users?tab=active   opens on a chosen tab
// Pending: approve (with a role of your choice) or delete the sign-up.
// Active: change the role, suspend, delete.     Suspended: reactivate, delete.
// Every destructive step asks first. The server does the work (/api/admin/users...) and writes the audit log.
import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiFetch } from '../../api/apiClient'
import { useAuth } from '../../context/AuthContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import ApprovalCard from '../../components/admin/ApprovalCard'
import UserTable from '../../components/admin/UserTable'
import Button from '../../components/shared/Button'
import EmptyState from '../../components/shared/EmptyState'
import Modal from '../../components/shared/Modal'
import Skeleton from '../../components/shared/Skeleton'
import Tabs from '../../components/shared/Tabs'
import { ui } from '../../styles/ui'
import { ROLES } from '../../../shared/roles'

const TABS = ['pending', 'active', 'suspended']
const EMPTY_KEY = { pending: 'admin.no_users_pending', active: 'admin.no_users_active', suspended: 'admin.no_users_suspended' }

// what each "are you sure" box says, by the step it guards
const CONFIRMS = {
  reject: { title: 'admin.confirm_reject_title', text: 'admin.confirm_reject_text', button: 'admin.delete_signup', variant: 'danger' },
  suspend: { title: 'admin.confirm_suspend_title', text: 'admin.confirm_suspend_text', button: 'admin.suspend', variant: 'primary' },
  delete: { title: 'admin.confirm_delete_user_title', text: 'admin.confirm_delete_user_text', button: 'admin.delete_user', variant: 'danger' },
}

const displayName = (user) => user?.name || user?.username || user?.email || ''

export default function UserManagement() {
  const { t } = useI18n()
  const { profile } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'pending'
  const setTab = (key) => setParams({ tab: key }, { replace: true })

  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [confirm, setConfirm] = useState(null) // { type: 'reject' | 'suspend' | 'delete', user }
  const [notice, setNotice] = useState('')
  const [failure, setFailure] = useState('')

  // the list follows the search box a moment after typing stops
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300)
    return () => clearTimeout(id)
  }, [search])

  const query = new URLSearchParams({ status: tab })
  if (role) query.set('role', role)
  if (q) query.set('q', q)
  const list = useApiData(`/api/admin/users?${query.toString()}`)
  const counts = useApiData('/api/dashboard/admin') // only for the number on the Pending tab

  const users = Array.isArray(list.data) ? list.data : list.data?.users ?? []
  const roleLabel = (r) => (r === 'client' ? t('dashboard.role_client') : t(`auth.role_${r}`))

  const run = async (user, request, noticeKey) => {
    setBusyId(user.id)
    setFailure('')
    setNotice('')
    try {
      await request()
      setNotice(t(noticeKey, { name: displayName(user) }))
      await Promise.all([list.reload(), counts.reload()])
    } catch (err) {
      setFailure(err.message || t('admin.action_failed'))
    } finally {
      setBusyId(null)
      setConfirm(null)
    }
  }

  const approve = (user, chosenRole) =>
    run(user, () => apiFetch(`/api/admin/users/${user.id}/approve`, { method: 'POST', body: { role: chosenRole } }), 'admin.user_approved')
  const unsuspend = (user) => run(user, () => apiFetch(`/api/admin/users/${user.id}/unsuspend`, { method: 'POST', body: {} }), 'admin.user_unsuspended')
  const changeRole = (user, newRole) =>
    run(user, () => apiFetch(`/api/admin/users/${user.id}`, { method: 'PATCH', body: { role: newRole } }), 'admin.role_updated')

  const confirmed = () => {
    if (!confirm) return
    const { type, user } = confirm
    if (type === 'reject') run(user, () => apiFetch(`/api/admin/users/${user.id}/reject`, { method: 'POST', body: {} }), 'admin.user_deleted')
    else if (type === 'suspend') run(user, () => apiFetch(`/api/admin/users/${user.id}/suspend`, { method: 'POST', body: {} }), 'admin.user_suspended')
    else run(user, () => apiFetch(`/api/admin/users/${user.id}`, { method: 'DELETE' }), 'admin.user_deleted')
  }

  const tabs = [
    { key: 'pending', label: t('admin.tab_pending'), badge: counts.data?.pendingCount },
    { key: 'active', label: t('admin.tab_active') },
    { key: 'suspended', label: t('admin.tab_suspended') },
  ]
  const step = confirm ? CONFIRMS[confirm.type] : null

  return (
    <PageShell title={t('admin.users_title')} backTo="/admin">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        <Tabs tabs={tabs} value={tab} onChange={setTab} label={t('admin.users_title')} />

        <div style={{ display: 'flex', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.users_search')}
            aria-label={t('admin.users_search')}
            style={{ ...ui.input, flex: '1 1 16rem', width: 'auto' }}
          />
          <select value={role} onChange={(e) => setRole(e.target.value)} aria-label={t('admin.col_role')} style={{ ...ui.input, flex: '0 1 12rem', width: 'auto' }}>
            <option value="">{t('admin.all_roles')}</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </select>
        </div>

        <div aria-live="polite" style={ui.muted}>
          {notice}
        </div>
        {failure && (
          <div role="alert" style={ui.errorText}>
            {failure}
          </div>
        )}

        {list.loading ? (
          <Skeleton lines={4} />
        ) : list.error ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', alignItems: 'flex-start' }}>
            <div role="alert" style={ui.errorText}>
              {list.error}
            </div>
            <Button variant="ghost" onClick={list.reload}>
              {t('common.retry')}
            </Button>
          </div>
        ) : users.length === 0 ? (
          <EmptyState title={t(q || role ? 'common.no_results' : EMPTY_KEY[tab])} />
        ) : tab === 'pending' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 20rem), 1fr))', gap: 'var(--sp-3)' }}>
            {users.map((user) => (
              <ApprovalCard
                key={user.id}
                user={user}
                busy={busyId === user.id}
                disabled={busyId !== null}
                onApprove={approve}
                onReject={(u) => setConfirm({ type: 'reject', user: u })}
              />
            ))}
          </div>
        ) : (
          <UserTable
            users={users}
            currentUserId={profile?.id ?? null}
            busyId={busyId}
            onApprove={approve}
            onReject={(u) => setConfirm({ type: 'reject', user: u })}
            onSuspend={(u) => setConfirm({ type: 'suspend', user: u })}
            onUnsuspend={unsuspend}
            onChangeRole={changeRole}
            onDelete={(u) => setConfirm({ type: 'delete', user: u })}
          />
        )}
      </div>

      <Modal open={Boolean(confirm)} onClose={() => (busyId ? null : setConfirm(null))} title={step ? t(step.title) : ''}>
        <p style={{ marginTop: 0, overflowWrap: 'anywhere' }}>{step ? t(step.text, { name: displayName(confirm.user) }) : ''}</p>
        <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button variant="ghost" disabled={busyId !== null} onClick={() => setConfirm(null)}>
            {t('common.cancel')}
          </Button>
          <Button variant={step?.variant ?? 'primary'} loading={busyId !== null} onClick={confirmed}>
            {step ? t(step.button) : ''}
          </Button>
        </div>
      </Modal>
    </PageShell>
  )
}
