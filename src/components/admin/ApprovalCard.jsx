// src/components/admin/ApprovalCard.jsx (Phase 10, ONCE)
// One account waiting for approval: who they are, the role they signed up with, and Approve / Delete sign-up.
//   <ApprovalCard user={u} busy={busyId === u.id} disabled={busyId !== null}
//                 onApprove={(user, role) => ...} onReject={(user) => ...} />
// The role box starts on the role they signed up with. The admin can pick another one before approving.
// Nothing is deleted here: onReject only asks the page to open its "are you sure" box.
import React, { useId, useState } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import Card from '../shared/Card'
import { ui } from '../../styles/ui'
import { ROLES } from '../../../shared/roles'

export default function ApprovalCard({ user, busy = false, disabled = false, onApprove, onReject }) {
  const { t, lang } = useI18n()
  const roleId = useId()
  const [role, setRole] = useState(user.role)

  const roleLabel = (r) => (r === 'client' ? t('dashboard.role_client') : t(`auth.role_${r}`))
  const joined = user.created_at ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(user.created_at)) : ''
  const off = disabled || busy

  return (
    <Card as="article" padding="sm" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{user.name || user.username || user.email}</div>
        <div style={{ ...ui.muted, overflowWrap: 'anywhere' }}>{user.email}</div>
        <div style={ui.muted}>
          {roleLabel(user.role)}
          {joined ? ` · ${joined}` : ''}
        </div>
      </div>

      <div>
        <label htmlFor={roleId} style={ui.label}>
          {t('admin.approve_as')}
        </label>
        <select id={roleId} value={role} disabled={off} onChange={(e) => setRole(e.target.value)} style={{ ...ui.input, maxWidth: '16rem' }}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {roleLabel(r)}
            </option>
          ))}
        </select>
      </div>

      <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
        <Button loading={busy} disabled={disabled} onClick={() => onApprove?.(user, role)}>
          {t('admin.approve')}
        </Button>
        <Button variant="danger" disabled={off} onClick={() => onReject?.(user)}>
          {t('admin.delete_signup')}
        </Button>
      </div>
    </Card>
  )
}
