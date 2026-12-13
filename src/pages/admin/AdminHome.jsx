// src/pages/admin/AdminHome.jsx (Phase 9, REWRITTEN once)
// The admin's home: the home circles, a row of count tiles, and the latest sign-ups waiting for approval.
// Numbers come from GET /api/dashboard/admin. Approving or deleting a sign-up refreshes them.
import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import DashboardShell from '../../components/layout/DashboardShell'
import PendingApprovalsPanel from '../../components/dashboard/PendingApprovalsPanel'
import StatTile from '../../components/dashboard/StatTile'
import { ui } from '../../styles/ui'

export default function AdminHome() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { data, loading, error, reload } = useApiData('/api/dashboard/admin')
  const first = loading && !data
  const users = data?.users

  // Admins + accountants + bookkeepers
  const staffTotal = users ? (users.admin || 0) + (users.accountant || 0) + (users.bookkeeper || 0) : undefined

  return (
    <DashboardShell>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 10rem), 1fr))', gap: 'var(--sp-3)' }}>
          <StatTile label={t('dashboard.stat_pending_approvals')} value={data?.pendingCount} loading={first} onClick={() => navigate('/admin/users')} />
          <StatTile
            label={t('dashboard.stat_staff')}
            value={staffTotal}
            hint={users ? t('dashboard.staff_hint', { admin: users.admin || 0, accountant: users.accountant || 0, bookkeeper: users.bookkeeper || 0 }) : undefined}
            loading={first}
            onClick={() => navigate('/admin/users')}
          />
          <StatTile label={t('dashboard.stat_clients')} value={users?.client} loading={first} onClick={() => navigate('/admin/users')} />
          <StatTile label={t('dashboard.stat_companies')} value={data?.companyCount} loading={first} onClick={() => navigate('/admin/companies')} />
          <StatTile label={t('dashboard.stat_proposals')} value={data?.proposalsPending} loading={first} onClick={() => navigate('/proposals')} />
          <StatTile label={t('dashboard.stat_connectors')} value={data?.connectorsNeedingAttention} loading={first} onClick={() => navigate('/admin/connectors')} />
        </div>

        {error && <div role="alert" style={ui.errorText}>{error}</div>}

        <PendingApprovalsPanel onChange={reload} />
      </div>
    </DashboardShell>
  )
}
