// src/pages/company/CompanyDashboard.jsx (Phase 15, ONCE)
// At /company/:companyId/dashboard. This year's numbers and charts.
import React, { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import Card from '../../components/shared/Card'
import EmptyState from '../../components/shared/EmptyState'
import StatTile from '../../components/dashboard/StatTile'
import { BreakdownChart, IncomeExpenseChart } from '../../components/ReportCharts'
import { formatMoney } from '../../components/accounting/TransactionTable'
import { ui } from '../../styles/ui'

export default function CompanyDashboard() {
  const { companyId } = useParams()
  const navigate = useNavigate()
  const { t, lang } = useI18n()
  const { companies, setActiveCompanyId } = useCompanies()
  const currency = companies.find((c) => c.id === companyId)?.currency || 'ZAR'
  useEffect(() => setActiveCompanyId(companyId), [companyId]) // eslint-disable-line react-hooks/exhaustive-deps

  const now = new Date()
  const to = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  const report = useApiData(`/api/reports/companies/${companyId}/data?type=profit_loss&from=${to.slice(0, 4)}-01-01&to=${to}`)
  const claims = useApiData(`/api/expenses/companies/${companyId}`)

  const value = (key) => {
    const found = report.data?.summary?.find((s) => s.key === key)
    return found ? formatMoney(lang, found.value, currency) : undefined
  }
  const waiting = claims.data?.claims?.filter((c) => c.status === 'submitted').length

  return (
    <PageShell title={t('reports.dashboard_title')} backTo={`/company/${companyId}`} companyScoped>
      {report.error ? (
        <EmptyState title={t('common.something_went_wrong')} text={report.error}>
          <Button onClick={report.reload}>{t('common.retry')}</Button>
        </EmptyState>
      ) : (
        <div style={ui.stack}>
          <p style={{ ...ui.muted, margin: 0 }}>{t('reports.this_year')}</p>
          <div style={{ display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(9rem, 1fr))' }}>
            <StatTile label={t('reports.income')} value={value('income')} loading={report.loading} />
            <StatTile label={t('reports.expenses')} value={value('expenses')} loading={report.loading} />
            <StatTile label={t('reports.profit')} value={value('profit')} loading={report.loading} />
            <StatTile label={t('reports.claims_waiting')} value={waiting} loading={claims.loading} onClick={() => navigate(`/company/${companyId}/expenses`)} />
          </div>
          <Card>
            <h2 style={ui.subheading}>{t('reports.over_time')}</h2>
            <IncomeExpenseChart data={report.data?.series} currency={currency} />
          </Card>
          <Card>
            <h2 style={ui.subheading}>{t('reports.breakdown')}</h2>
            <BreakdownChart data={report.data?.rows} currency={currency} />
          </Card>
        </div>
      )}
    </PageShell>
  )
}
