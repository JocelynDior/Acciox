// src/pages/client/ClientCompanyView.jsx (Phase 9, NEW)
// The client's read-only view of a company: key numbers and shortcuts to reports and chat. Clients can look but never change.
//   /client/company            a client with ONE company goes straight to it; with several, a picker is shown
//   /client/company/:companyId that company's numbers
// Data: GET /api/client/companies and GET /api/client/companies/:id/summary (the server only returns companies shared with this client).
import React, { useEffect } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import CompanyCard from '../../components/dashboard/CompanyCard'
import StatTile from '../../components/dashboard/StatTile'
import Button from '../../components/shared/Button'
import Card from '../../components/shared/Card'
import EmptyState from '../../components/shared/EmptyState'
import Skeleton from '../../components/shared/Skeleton'
import { ui } from '../../styles/ui'

export default function ClientCompanyView() {
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const { companyId } = useParams()
  const { setActiveCompanyId } = useCompanies()
  const list = useApiData('/api/client/companies')
  const summary = useApiData(companyId ? `/api/client/companies/${companyId}/summary` : null)

  const companies = list.data || []
  const company = companies.find((c) => c.id === companyId)

  // Keep the top bar showing the company being looked at
  useEffect(() => {
    if (company) setActiveCompanyId(company.id)
  }, [company, setActiveCompanyId])

  // One company: skip the picker
  if (!companyId && !list.loading && companies.length === 1) {
    return <Navigate to={`/client/company/${companies[0].id}`} replace />
  }

  const money = (n) =>
    n == null ? '–' : new Intl.NumberFormat(lang, { style: 'currency', currency: company?.currency || 'USD', maximumFractionDigits: 2 }).format(n)
  const s = summary.data

  // ---- No company chosen: the picker (or an empty state) ----
  if (!companyId) {
    return (
      <PageShell title={t('client.my_company')} backTo="/client">
        {list.loading && !list.data ? (
          <Skeleton lines={3} />
        ) : list.error ? (
          <div role="alert" style={ui.errorText}>{list.error}</div>
        ) : companies.length === 0 ? (
          <EmptyState icon="my-company" title={t('client.no_companies')} text={t('client.no_companies_text')} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
            <p style={{ ...ui.muted, margin: 0 }}>{t('client.choose_company')}</p>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 18rem), 1fr))', gap: 'var(--sp-3)' }}>
              {companies.map((c) => (
                <li key={c.id} style={{ minWidth: 0 }}>
                  <CompanyCard company={c} onClick={() => navigate(`/client/company/${c.id}`)} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </PageShell>
    )
  }

  // ---- One company ----
  return (
    <PageShell title={company?.name || t('client.my_company')} backTo={companies.length > 1 ? '/client/company' : '/client'}>
      {list.loading && !list.data ? (
        <Skeleton lines={3} />
      ) : !company ? (
        <EmptyState icon="my-company" title={t('client.company_not_found')} text={t('client.company_not_found_text')}>
          <Button onClick={() => navigate('/client')}>{t('common.back')}</Button>
        </EmptyState>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
          <p style={{ ...ui.muted, margin: 0 }}>{t('client.read_only_note')}</p>

          {summary.error && <div role="alert" style={ui.errorText}>{summary.error}</div>}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 10rem), 1fr))', gap: 'var(--sp-3)' }}>
            <StatTile label={t('client.revenue')} value={s ? money(s.revenue) : undefined} loading={summary.loading && !s} />
            <StatTile label={t('client.expenses')} value={s ? money(s.expenses) : undefined} loading={summary.loading && !s} />
            <StatTile label={t('client.profit')} value={s ? money(s.profit) : undefined} loading={summary.loading && !s} />
            <StatTile label={t('client.cash')} value={s ? money(s.cash) : undefined} loading={summary.loading && !s} />
            <StatTile label={t('client.open_invoices')} value={s ? s.openInvoices : undefined} loading={summary.loading && !s} />
          </div>

          {s?.lastUpdated && (
            <p style={{ ...ui.muted, margin: 0 }}>
              {t('client.last_updated', { date: new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(s.lastUpdated)) })}
            </p>
          )}

          <Card style={{ display: 'flex', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
            <Button onClick={() => navigate('/client/reports')}>{t('client.view_reports')}</Button>
            <Button variant="ghost" onClick={() => navigate(`/company/${company.id}/chat`)}>
              {t('client.message_accountant')}
            </Button>
            {companies.length > 1 && (
              <Button variant="ghost" onClick={() => navigate('/client/company')}>
                {t('client.switch_company')}
              </Button>
            )}
          </Card>
        </div>
      )}
    </PageShell>
  )
}
