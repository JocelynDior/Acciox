// src/pages/company/TaxManagement.jsx (Phase 16, ONCE)
// At /company/:companyId/tax. The report the company follows, calculations to review and foreign transactions.
import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import { startWork } from '../../services/aiClient'
import { countryName } from '../../config/countries'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import Card from '../../components/shared/Card'
import ConfidenceBadge from '../../components/shared/ConfidenceBadge'
import FormField from '../../components/shared/FormField'
import Skeleton from '../../components/shared/Skeleton'
import ForeignTaxBadge from '../../components/tax/ForeignTaxBadge'
import { formatMoney } from '../../components/accounting/TransactionTable'
import { ui } from '../../styles/ui'

const NOW = new Date().getFullYear()
const YEARS = [NOW, NOW - 1, NOW - 2, NOW - 3]

export default function TaxManagement() {
  const { companyId } = useParams()
  const navigate = useNavigate()
  const { t, lang } = useI18n()
  const { companies, setActiveCompanyId } = useCompanies()
  const company = companies.find((c) => c.id === companyId)
  const country = company?.tax_country
  const [year, setYear] = useState(NOW)
  const [busy, setBusy] = useState(false)
  useEffect(() => setActiveCompanyId(companyId), [companyId]) // eslint-disable-line react-hooks/exhaustive-deps

  const reports = useApiData(country ? `/api/tax-reports?country=${country}&year=${year}&status=active` : null)
  const calcs = useApiData(`/api/proposals?status=pending&kind=tax_calc&companyId=${companyId}`)
  const foreign = useApiData(`/api/accounting/companies/${companyId}/transactions?foreign=any&from=${year}-01-01&to=${year}-12-31&pageSize=200`)
  const report = reports.data?.reports?.[0]
  const proposals = calcs.data?.proposals ?? []
  const rows = foreign.data?.transactions ?? []

  const askAi = async () => {
    setBusy(true)
    try {
      await startWork({ companyId, task: t('tax.ask_ai_prompt', { year }), language: lang })
      toast.success(t('tax.ai_working'))
    } catch (err) {
      toast.error(err.message || t('tax.error_generic'))
    } finally {
      setBusy(false)
    }
  }
  const failed = (source) => (
    <div role="alert">
      <p style={ui.errorText}>{source.error}</p>
      <Button variant="ghost" onClick={source.reload}>{t('tax.retry')}</Button>
    </div>
  )

  return (
    <PageShell title={t('tax.company_title')} backTo={`/company/${companyId}`} companyScoped>
      <div style={ui.stack}>
        <p style={{ ...ui.muted, margin: 0 }}>{t('tax.company_subtitle', { company: company?.name ?? '' })}</p>
        <FormField label={t('tax.year')}>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} style={ui.input}>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </FormField>

        <Card>
          {!country ? (
            <p style={{ margin: 0 }}>{t('tax.no_country')}</p>
          ) : reports.loading ? (
            <Skeleton height="4rem" />
          ) : reports.error ? (
            failed(reports)
          ) : (
            <div style={ui.stack}>
              <strong>{t('tax.company_country', { country: countryName(country, lang) })}</strong>
              {report ? (
                <>
                  <span>{report.title}</span>
                  {report.openWarnings > 0 && <span style={ui.muted}>{t('tax.warnings_title')}: {t('tax.warnings_count', { count: report.openWarnings })}</span>}
                  <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
                    <Button variant="ghost" onClick={() => navigate(`/tax-reports/${report.id}`)}>{t('tax.open_report')}</Button>
                    <Button onClick={askAi} loading={busy}>{t('tax.ask_ai')}</Button>
                  </div>
                </>
              ) : (
                <p style={{ margin: 0 }}>{t('tax.no_report', { country: countryName(country, lang), year })}</p>
              )}
            </div>
          )}
        </Card>

        <h2 style={ui.subheading}>{t('tax.calculations')}</h2>
        {calcs.loading ? (
          <Skeleton height="4rem" />
        ) : calcs.error ? (
          failed(calcs)
        ) : proposals.length === 0 ? (
          <p style={ui.muted}>{t('tax.calculations_none')}</p>
        ) : (
          <>
            {proposals.map((p) => (
              <Card key={p.id} padding="sm">
                <div style={{ ...ui.row, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <strong>{p.title}</strong>
                  <ConfidenceBadge value={p.confidence} />
                </div>
              </Card>
            ))}
            <div><Button variant="ghost" onClick={() => navigate('/proposals')}>{t('tax.view_proposals')}</Button></div>
          </>
        )}

        <h2 style={ui.subheading}>{t('tax.foreign_title')}</h2>
        {foreign.loading ? (
          <Skeleton height="4rem" />
        ) : foreign.error ? (
          failed(foreign)
        ) : rows.length === 0 ? (
          <p style={ui.muted}>{t('tax.foreign_none')}</p>
        ) : (
          rows.map((r) => (
            <Card key={r.id} padding="sm">
              <div style={{ ...ui.row, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <span>{r.date} · {r.description}</span>
                <span>{formatMoney(lang, r.amount, r.currency || company?.currency || 'ZAR')}</span>
                <ForeignTaxBadge country={r.foreign_country} />
              </div>
            </Card>
          ))
        )}
      </div>
    </PageShell>
  )
}
