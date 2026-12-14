// src/pages/admin/CompanyManagement.jsx (Phase 10, REWRITTEN once)
// Admin only. Every company, with a search box and a "New company" button.
//   /admin/companies          the list         /admin/companies/new   the empty editor        /admin/companies/:id   one company
// Data: GET /api/companies?q=
import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApiData } from '../../hooks/useApiData'
import { countryName } from '../../config/countries'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import CompanyCard from '../../components/dashboard/CompanyCard'
import Button from '../../components/shared/Button'
import EmptyState from '../../components/shared/EmptyState'
import Skeleton from '../../components/shared/Skeleton'
import { ui } from '../../styles/ui'

export default function CompanyManagement() {
  const { t, lang } = useI18n()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')

  // the list follows the search box a moment after typing stops
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300)
    return () => clearTimeout(id)
  }, [search])

  const { data, loading, error, reload } = useApiData(q ? `/api/companies?q=${encodeURIComponent(q)}` : '/api/companies')
  const companies = Array.isArray(data) ? data : data?.companies ?? []
  const openNew = () => navigate('/admin/companies/new')

  const subtitle = (company) => {
    const tax = company.tax_country
      ? t('admin.company_tax_country', { country: countryName(company.tax_country, lang) })
      : t('admin.company_no_tax_country')
    return [company.industry, tax].filter(Boolean).join(' · ')
  }

  return (
    <PageShell title={t('admin.companies_title')} backTo="/admin">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        <div style={{ display: 'flex', gap: 'var(--sp-3)', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.companies_search')}
            aria-label={t('admin.companies_search')}
            style={{ ...ui.input, flex: '1 1 16rem', width: 'auto' }}
          />
          <Button onClick={openNew}>{t('admin.new_company')}</Button>
        </div>

        {loading ? (
          <Skeleton lines={4} />
        ) : error ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', alignItems: 'flex-start' }}>
            <div role="alert" style={ui.errorText}>
              {error}
            </div>
            <Button variant="ghost" onClick={reload}>
              {t('common.retry')}
            </Button>
          </div>
        ) : companies.length === 0 ? (
          q ? (
            <EmptyState title={t('admin.no_companies_match')} />
          ) : (
            <EmptyState title={t('admin.no_companies')} text={t('admin.no_companies_text')}>
              <Button onClick={openNew}>{t('admin.new_company')}</Button>
            </EmptyState>
          )
        ) : (
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 18rem), 1fr))',
              gap: 'var(--sp-3)',
            }}
          >
            {companies.map((company) => (
              <li key={company.id} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' }}>
                <CompanyCard company={company} onClick={() => navigate(`/admin/companies/${company.id}`)} />
                <span style={{ ...ui.muted, paddingInline: 'var(--sp-2)', overflowWrap: 'anywhere' }}>{subtitle(company)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageShell>
  )
}
