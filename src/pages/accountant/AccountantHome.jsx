// src/pages/accountant/AccountantHome.jsx (Phase 9, REWRITTEN once)
// ONE file for accountants AND bookkeepers (/accountant and /bookkeeper). The home circles come from roleFeatures.js by role,
// so nothing here needs to know which of the two is signed in.
// Under the circles: how many proposals wait for review, the latest proposals, and the person's companies.
import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import DashboardShell from '../../components/layout/DashboardShell'
import CompanyCard from '../../components/dashboard/CompanyCard'
import RecentProposalsPanel from '../../components/dashboard/RecentProposalsPanel'
import StatTile from '../../components/dashboard/StatTile'
import Button from '../../components/shared/Button'
import Card from '../../components/shared/Card'
import EmptyState from '../../components/shared/EmptyState'
import Skeleton from '../../components/shared/Skeleton'
import { ui } from '../../styles/ui'

export default function AccountantHome() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { setActiveCompanyId } = useCompanies()
  const { data, loading, error } = useApiData('/api/dashboard/staff')
  const companies = data?.companies || []

  const open = (company) => {
    setActiveCompanyId(company.id)
    navigate(`/company/${company.id}`)
  }

  return (
    <DashboardShell>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 10rem), 1fr))', gap: 'var(--sp-3)' }}>
          <StatTile label={t('dashboard.stat_proposals')} value={data?.proposalsPending} loading={loading && !data} onClick={() => navigate('/proposals')} />
          <StatTile label={t('dashboard.stat_companies')} value={data ? companies.length : undefined} loading={loading && !data} onClick={() => navigate('/companies')} />
        </div>

        {error && <div role="alert" style={ui.errorText}>{error}</div>}

        <RecentProposalsPanel proposals={data?.recentProposals} companies={companies} loading={loading} />

        <Card as="section" aria-label={t('dashboard.your_companies')} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-3)' }}>
            <h2 style={ui.subheading}>{t('dashboard.your_companies')}</h2>
            <Button variant="ghost" onClick={() => navigate('/companies')}>
              {t('dashboard.view_all')}
            </Button>
          </div>

          {loading && !data ? (
            <Skeleton lines={3} />
          ) : companies.length === 0 ? (
            <EmptyState icon="companies" title={t('dashboard.no_staff_companies')} text={t('dashboard.no_staff_companies_text')} style={{ border: 'none', padding: 'var(--sp-3)' }} />
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 18rem), 1fr))', gap: 'var(--sp-3)' }}>
              {companies.map((c) => (
                <li key={c.id} style={{ minWidth: 0 }}>
                  <CompanyCard company={c} onClick={() => open(c)} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </DashboardShell>
  )
}
