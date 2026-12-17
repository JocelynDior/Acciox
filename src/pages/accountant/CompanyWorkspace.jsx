// src/pages/accountant/CompanyWorkspace.jsx (Phase 11, REWRITTEN once)
// One company's hub for admins, accountants and bookkeepers: the company header, then a circle for each part of its books.
//   /company/:companyId
// The circles come from COMPANY_FEATURES in config/roleFeatures.js. The pages behind them are built in Phases 14 to 18,
// so until then a circle may lead to a "coming soon" page.
// Data:  the company comes from CompanyContext (staff: the ones they imported, admin: all).  GET /api/connectors?companyId= for the last sync.
import React, { useEffect, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import { COMPANY_FEATURES } from '../../config/roleFeatures'
import PageShell from '../../components/layout/PageShell'
import FeatureGrid from '../../components/layout/FeatureGrid'
import CompanyHubHeader from '../../components/companies/CompanyHubHeader'
import Button from '../../components/shared/Button'
import EmptyState from '../../components/shared/EmptyState'
import Skeleton from '../../components/shared/Skeleton'

// undefined = no connection (say nothing)   null = connected but never synced   text = time of the latest sync
export function latestSync(connectors) {
  const connected = (Array.isArray(connectors) ? connectors : []).filter((c) => c.status === 'connected' || c.status === 'needs_attention')
  if (connected.length === 0) return undefined
  const times = connected.map((c) => c.last_sync_at).filter(Boolean).sort()
  return times.length ? times[times.length - 1] : null
}

export default function CompanyWorkspace() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { companyId } = useParams()
  const { role } = useAuth()
  const { companies, loading, setActiveCompanyId } = useCompanies()

  const company = companies.find((c) => c.id === companyId) ?? null
  const isAdmin = role === 'admin'
  const listPage = isAdmin ? '/admin/companies' : '/companies'

  // opening a company makes it the active one (its name shows in the top bar)
  useEffect(() => {
    if (company) setActiveCompanyId(company.id)
  }, [company?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const connectors = useApiData(company ? `/api/connectors?companyId=${company.id}` : null)
  const lastSyncAt = latestSync(connectors.data)

  const items = useMemo(
    () =>
      COMPANY_FEATURES.map((f) => ({
        key: f.page,
        icon: f.icon,
        label: t(`shell.f_${f.page}`),
        locked: false,
        onOpen: () => navigate(f.route.replace(':companyId', companyId)),
      })),
    [companyId, navigate, t],
  )

  return (
    <PageShell title={company?.name ?? t('companies.title')} backTo={listPage}>
      {loading && !company ? (
        <Skeleton lines={5} />
      ) : !company ? (
        <EmptyState icon="companies" title={t('companies.not_found')} text={t('companies.not_found_text')}>
          <Button onClick={() => navigate(listPage)}>{t('companies.go_to_companies')}</Button>
        </EmptyState>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-5)' }}>
          <CompanyHubHeader company={company} lastSyncAt={lastSyncAt}>
            <Button variant="ghost" onClick={() => navigate(isAdmin ? `/admin/connectors?companyId=${company.id}` : '/sync')}>
              {t('companies.connections')}
            </Button>
          </CompanyHubHeader>

          <div style={{ maxWidth: '40rem', width: '100%', margin: '0 auto' }}>
            <FeatureGrid items={items} />
          </div>
        </div>
      )}
    </PageShell>
  )
}
