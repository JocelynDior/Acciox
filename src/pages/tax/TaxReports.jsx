// src/pages/tax/TaxReports.jsx (Phase 16, ONCE)
// At /tax-reports. The library. Admin and accountants write, bookkeepers read.
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { useAuth } from '../../context/AuthContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import CountryInput from '../../components/shared/CountryInput'
import EmptyState from '../../components/shared/EmptyState'
import FormField from '../../components/shared/FormField'
import Modal from '../../components/shared/Modal'
import Skeleton from '../../components/shared/Skeleton'
import TaxReportList from '../../components/tax/TaxReportList'
import { ui } from '../../styles/ui'

const STATUSES = ['draft', 'pending', 'active', 'archived']

export default function TaxReports() {
  const { t } = useI18n()
  const { role } = useAuth()
  const navigate = useNavigate()
  const canWrite = role === 'admin' || role === 'accountant'
  const [country, setCountry] = useState('')
  const [status, setStatus] = useState('')
  const [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState(false)

  const query = new URLSearchParams({ ...(country && { country }), ...(status && { status }) }).toString()
  const { data, loading, error, reload } = useApiData(`/api/tax-reports${query ? `?${query}` : ''}`)
  const reports = data?.reports ?? []
  const ready = draft && draft.title.trim() && draft.country && Number(draft.taxYear) >= 2000 && Number(draft.taxYear) <= 2100

  const create = async (e) => {
    e.preventDefault()
    if (!ready) return
    setBusy(true)
    try {
      const { report } = await apiFetch('/api/tax-reports', { method: 'POST', body: { ...draft, title: draft.title.trim(), taxYear: Number(draft.taxYear) } })
      navigate(`/tax-reports/${report.id}`)
    } catch (err) {
      toast.error(err.message || t('tax.error_generic'))
      setBusy(false)
    }
  }

  return (
    <PageShell title={t('tax.library_title')} backTo="/home">
      <div style={ui.stack}>
        <p style={{ ...ui.muted, margin: 0 }}>{t('tax.library_subtitle')}</p>
        {canWrite && (
          <div>
            <Button onClick={() => setDraft({ title: '', country: '', taxYear: String(new Date().getFullYear()) })}>{t('tax.new_report')}</Button>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))', gap: 'var(--sp-3)' }}>
          <FormField label={t('tax.country')}>
            <CountryInput value={country} onChange={setCountry} />
          </FormField>
          <FormField label={t('tax.status')}>
            <select value={status} onChange={(e) => setStatus(e.target.value)} style={ui.input}>
              <option value="">{t('tax.all_statuses')}</option>
              {STATUSES.map((s) => <option key={s} value={s}>{t(`tax.status_${s}`)}</option>)}
            </select>
          </FormField>
        </div>
        {loading && !data ? (
          <Skeleton height="8rem" />
        ) : error ? (
          <EmptyState title={t('tax.load_error')} text={error}>
            <Button onClick={reload}>{t('tax.retry')}</Button>
          </EmptyState>
        ) : reports.length === 0 ? (
          <EmptyState icon="tax-reports" title={query ? t('tax.empty_filtered') : t('tax.empty_title')} text={!query && canWrite ? t('tax.empty_text') : undefined} />
        ) : (
          <TaxReportList reports={reports} onOpen={(r) => navigate(`/tax-reports/${r.id}`)} />
        )}
      </div>

      <Modal open={Boolean(draft)} onClose={() => setDraft(null)} title={t('tax.new_report')}>
        {draft && (
          <form onSubmit={create} style={ui.stack}>
            <FormField label={t('tax.title')}>
              <input value={draft.title} maxLength={200} onChange={(e) => setDraft({ ...draft, title: e.target.value })} style={ui.input} />
            </FormField>
            <FormField label={t('tax.country')}>
              <CountryInput value={draft.country} onChange={(code) => setDraft((d) => ({ ...d, country: code }))} />
            </FormField>
            <FormField label={t('tax.year')}>
              <input type="number" min="2000" max="2100" value={draft.taxYear} onChange={(e) => setDraft({ ...draft, taxYear: e.target.value })} style={ui.input} />
            </FormField>
            <Button type="submit" disabled={!ready} loading={busy}>{t('tax.create')}</Button>
          </form>
        )}
      </Modal>
    </PageShell>
  )
}
