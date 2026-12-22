// src/pages/company/Reports.jsx (Phase 15, ONCE)
// At /company/:companyId/reports. Build, preview, export and save a report. Saved reports are suggestions:
// a client only sees one after an accountant or bookkeeper approves it.
import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import Card from '../../components/shared/Card'
import ReportBuilder from '../../components/reports/ReportBuilder'
import ReportPreview from '../../components/reports/ReportPreview'
import ExportButtons from '../../components/reports/ExportButtons'
import { ui } from '../../styles/ui'

export default function Reports() {
  const { companyId } = useParams()
  const navigate = useNavigate()
  const { t } = useI18n()
  const { companies, setActiveCompanyId } = useCompanies()
  const company = companies.find((c) => c.id === companyId)
  useEffect(() => setActiveCompanyId(companyId), [companyId]) // eslint-disable-line react-hooks/exhaustive-deps

  const base = `/api/reports/companies/${companyId}`
  const saved = useApiData(base)
  const [report, setReport] = useState(null)
  const [busy, setBusy] = useState('')
  useEffect(() => setReport(null), [companyId])

  async function run(key, work) {
    setBusy(key)
    try {
      await work()
    } catch (err) {
      toast.error(err.message || t('common.something_went_wrong'))
    } finally {
      setBusy('')
    }
  }

  const build = ({ type, from, to }) =>
    run('build', async () => {
      const data = await apiFetch(`${base}/data?${new URLSearchParams({ type, from, to })}`)
      setReport({ type, period: { from, to }, title: `${t(`reports.type_${type}`)} ${from} – ${to}`, data, summaryText: '' })
    })
  const save = () =>
    run('save', async () => {
      await apiFetch(base, { method: 'POST', body: report })
      toast.success(t('reports.saved_for_review'))
      saved.reload()
    })
  const askAi = () =>
    run('ai', async () => {
      const { type, period } = report
      await apiFetch('/api/ai/work', { method: 'POST', body: { companyId, task: `Draft a ${type} report for ${period.from} to ${period.to} with a plain-language summary.` } })
      toast.success(t('reports.ai_started'))
    })

  return (
    <PageShell title={t('reports.title')} backTo={`/company/${companyId}`} companyScoped>
      <div style={ui.stack}>
        <ReportBuilder busy={busy === 'build'} onBuild={build} />

        {report && (
          <>
            <ReportPreview report={report} companyName={company?.name} onChange={setReport} />
            <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
              <ExportButtons report={report} companyName={company?.name} />
              <Button loading={busy === 'save'} disabled={Boolean(busy)} onClick={save}>{t('reports.save')}</Button>
              <Button variant="ghost" loading={busy === 'ai'} disabled={Boolean(busy)} onClick={askAi}>{t('reports.ask_ai')}</Button>
            </div>
          </>
        )}

        <h2 style={ui.subheading}>{t('reports.saved_title')}</h2>
        {saved.error ? (
          <p role="alert" style={ui.errorText}>{saved.error}</p>
        ) : !saved.data?.reports?.length ? (
          <p style={ui.muted}>{t('common.no_data')}</p>
        ) : (
          saved.data.reports.map((r) => (
            <Card key={r.id} padding="sm">
              <div style={{ ...ui.row, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setReport(r)} style={{ ...ui.button, ...ui.buttonGhost, textAlign: 'start' }}>{r.title}</button>
                <span style={ui.pill}>{t(`reports.status_${r.status}`)}</span>
              </div>
              {r.status === 'pending' && <Button variant="ghost" onClick={() => navigate('/proposals')}>{t('reports.review')}</Button>}
            </Card>
          ))
        )}
      </div>
    </PageShell>
  )
}
