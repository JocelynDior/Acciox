// src/components/admin/UserTable.jsx (Phase 10, ONCE)
// People as a table on wide screens and as one card per person on phones (same markup, the layout switches with CSS).
//   <UserTable users={rows} currentUserId={id} busyId={null}
//              onApprove={(user, role) => ...} onReject={(user) => ...} onSuspend={(user) => ...}
//              onUnsuspend={(user) => ...} onChangeRole={(user, role) => ...} onDelete={(user) => ...} />
// What each row offers depends on the person's status:
//   pending    pick a role, Approve, Delete sign-up (onReject)
//   active     change the role, Suspend, Delete (onDelete)
//   suspended  Reactivate, Delete (onDelete)
// Your own row has no actions, because the server refuses them anyway. The page asks before anything destructive.
import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import { ui } from '../../styles/ui'
import { ROLES } from '../../../shared/roles'

const CSS = `
.acc-ut { width: 100%; border-collapse: collapse; }
.acc-ut th { text-align: start; padding: var(--sp-2) var(--sp-3); color: var(--fg-muted); font-size: var(--fs-sm); font-weight: 600; border-bottom: 1px solid var(--border-strong); white-space: nowrap; }
.acc-ut td { padding: var(--sp-3); border-bottom: 1px solid var(--border); vertical-align: middle; overflow-wrap: anywhere; }
.acc-ut-actions { display: flex; gap: var(--sp-2); flex-wrap: wrap; }
@media (max-width: 48rem) {
  .acc-ut thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .acc-ut, .acc-ut tbody, .acc-ut tr, .acc-ut td { display: block; }
  .acc-ut tr { margin-bottom: var(--sp-3); padding: var(--sp-2) var(--sp-3); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); }
  .acc-ut td { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); padding: var(--sp-2) 0; border-bottom: none; text-align: end; }
  .acc-ut td::before { content: attr(data-label); flex: 0 0 auto; color: var(--fg-muted); font-size: var(--fs-sm); text-align: start; }
  .acc-ut td[data-label=""]::before { content: none; }
  .acc-ut-actions { justify-content: flex-end; }
}
`

const selectStyle = { ...ui.input, width: 'auto', minWidth: '9rem', maxWidth: '100%' }

export default function UserTable({
  users = [],
  currentUserId = null,
  busyId = null,
  onApprove,
  onReject,
  onSuspend,
  onUnsuspend,
  onChangeRole,
  onDelete,
}) {
  const { t, lang } = useI18n()
  const [chosen, setChosen] = useState({}) // the role picked for a pending person, by id

  if (!users.length) return null

  const anyBusy = busyId !== null
  const roleLabel = (role) => (role === 'client' ? t('dashboard.role_client') : t(`auth.role_${role}`))
  const when = (iso) => (iso ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(iso)) : '')

  const roleSelect = (user, value, onChange, label) => (
    <select
      aria-label={label}
      value={value}
      disabled={anyBusy || user.id === currentUserId}
      onChange={(e) => onChange(e.target.value)}
      style={selectStyle}
    >
      {ROLES.map((r) => (
        <option key={r} value={r}>
          {roleLabel(r)}
        </option>
      ))}
    </select>
  )

  const actions = (user) => {
    if (user.id === currentUserId) return null
    const busy = busyId === user.id
    if (user.status === 'pending') {
      return (
        <>
          <Button loading={busy} disabled={anyBusy} onClick={() => onApprove?.(user, chosen[user.id] ?? user.role)}>
            {t('admin.approve')}
          </Button>
          <Button variant="danger" disabled={anyBusy} onClick={() => onReject?.(user)}>
            {t('admin.delete_signup')}
          </Button>
        </>
      )
    }
    if (user.status === 'suspended') {
      return (
        <>
          <Button loading={busy} disabled={anyBusy} onClick={() => onUnsuspend?.(user)}>
            {t('admin.unsuspend')}
          </Button>
          <Button variant="danger" disabled={anyBusy} onClick={() => onDelete?.(user)}>
            {t('admin.delete_user')}
          </Button>
        </>
      )
    }
    return (
      <>
        <Button variant="ghost" loading={busy} disabled={anyBusy} onClick={() => onSuspend?.(user)}>
          {t('admin.suspend')}
        </Button>
        <Button variant="danger" disabled={anyBusy} onClick={() => onDelete?.(user)}>
          {t('admin.delete_user')}
        </Button>
      </>
    )
  }

  return (
    <div style={{ width: '100%' }}>
      <style>{CSS}</style>
      <table className="acc-ut" role="table" aria-label={t('admin.users_title')}>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">{t('admin.col_name')}</th>
            <th role="columnheader" scope="col">{t('admin.col_email')}</th>
            <th role="columnheader" scope="col">{t('admin.col_role')}</th>
            <th role="columnheader" scope="col">{t('admin.col_status')}</th>
            <th role="columnheader" scope="col">{t('admin.col_joined')}</th>
            <th role="columnheader" scope="col">{t('admin.col_actions')}</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {users.map((user) => {
            const isSelf = user.id === currentUserId
            return (
              <tr role="row" key={user.id}>
                <td role="cell" data-label={t('admin.col_name')}>
                  <div style={{ minWidth: 0 }}>
                    <span style={{ fontWeight: 700 }}>{user.name || user.username || user.email}</span>
                    {isSelf && <span style={{ ...ui.pill, marginInlineStart: 'var(--sp-2)' }}>{t('admin.you')}</span>}
                    {user.username && user.name ? <div style={ui.muted}>@{user.username}</div> : null}
                  </div>
                </td>
                <td role="cell" data-label={t('admin.col_email')}>
                  {user.email}
                </td>
                <td role="cell" data-label={t('admin.col_role')}>
                  {user.status === 'pending'
                    ? roleSelect(user, chosen[user.id] ?? user.role, (role) => setChosen((c) => ({ ...c, [user.id]: role })), t('admin.approve_as'))
                    : roleSelect(
                        user,
                        user.role,
                        (role) => {
                          if (role !== user.role) onChangeRole?.(user, role)
                        },
                        t('admin.change_role'),
                      )}
                </td>
                <td role="cell" data-label={t('admin.col_status')}>
                  <span style={ui.pill}>{t(`common.${user.status}`)}</span>
                </td>
                <td role="cell" data-label={t('admin.col_joined')}>
                  {when(user.created_at)}
                </td>
                <td role="cell" data-label="">
                  <div className="acc-ut-actions">{actions(user)}</div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
