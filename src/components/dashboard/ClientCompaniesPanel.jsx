// src/components/dashboard/ClientCompaniesPanel.jsx (Phase 9, ONCE)
// The client dashboard panel: "Your companies" as cards. Tapping a card makes it the active company and opens the read-only view.
//   <ClientCompaniesPanel companies={data?.companies} loading={loading} error={error} />
import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useCompanies } from '../../context/CompanyContext'
import { useI18n } from '../../i18n'
import Card from '../shared/Card'
import EmptyState from '../shared/EmptyState'
import Skeleton from '../shared/Skeleton'
import CompanyCard from './CompanyCard'
import { ui } from '../../styles/ui'

export default function ClientCompaniesPanel({ companies, loading = false, error = '' }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { setActiveCompanyId } = useCompanies()
  const list = companies || []

  const open = (company) => {
    setActiveCompanyId(company.id)
    navigate(`/client/company/${company.id}`)
  }

  return (
    <Card as="section" aria-label={t('dashboard.your_companies')} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
      <h2 style={ui.subheading}>{t('dashboard.your_companies')}</h2>

      {loading && !companies ? (
        <Skeleton lines={3} />
      ) : error ? (
        <div role="alert" style={ui.errorText}>{error}</div>
      ) : list.length === 0 ? (
        <EmptyState icon="my-company" title={t('dashboard.no_client_companies')} text={t('dashboard.no_client_companies_text')} style={{ border: 'none', padding: 'var(--sp-3)' }} />
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 18rem), 1fr))', gap: 'var(--sp-3)' }}>
          {list.map((c) => (
            <li key={c.id} style={{ minWidth: 0 }}>
              <CompanyCard company={c} onClick={() => open(c)} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
