// src/pages/tax/TaxReportEditor.jsx (Phase 16, ONCE)
// At /tax-reports/:reportId. Notes, warnings and the steps draft -> pending -> active -> archived.
import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { useAuth } from '../../context/AuthContext'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import CountryInput from '../../components/shared/CountryInput'
import EmptyState from '../../components/shared/EmptyState'
import FormField from '../../components/shared/FormField'
import Modal from '../../components/shared/Modal'
import Skeleton from '../../components/shared/Skeleton'
import TaxNotesEditor from '../../components/tax/TaxNotesEditor'
import WarningsPanel from '../../components/tax/WarningsPanel'
import { ui } from '../../styles/ui'

const toForm = (r) => ({ title: r.title, country: r.country, taxYear: String(r.tax_year), notes: r.notes ?? '' })

export default function TaxReportEditor() {
  const { reportId } = useParams()
  const { t } = useI18n()
  const { role } = useAuth()
  const [report, setReport] = useState(null)
  const [warnings, setWarnings] = useState([])
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [confirm, setConfirm] = useState('')
  const base = `/api/tax-reports/${reportId}`

  // keepForm: checking or resolving a warning must not wipe what is being typed
  const show = (data, keepForm = false) => {
    setReport(data.report)
    setWarnings(data.warnings ?? [])
    if (!keepForm) setForm(toForm(data.report))
  }
  const load = () => {
    setError('')
    apiFetch(base).then((d) => show(d)).catch((err) => setError(err.message || t('tax.load_error')))
  }
  useEffect(load, [reportId]) // eslint-disable-line react-hooks/exhaustive-deps

  const canWrite = (role === 'admin' || role === 'accountant') && report?.status !== 'archived'
  const dirty = Boolean(report && form) && JSON.stringify(form) !== JSON.stringify(toForm(report))
  const valid = Boolean(form) && form.title.trim() && form.country && Number(form.taxYear) >= 2000 && Number(form.taxYear) <= 2100

  async function run(name, path, options, keepForm = false) {
    setBusy(name)
    setConfirm('')
    try {
      const data = await apiFetch(path, options)
      show(data, keepForm)
      if (data.checked === false) toast.error(t('tax.check_failed'))
      else if (name === 'save') toast.success(t('tax.saved'))
    } catch (err) {
      toast.error(err.message || t('tax.error_generic'))
    } finally {
      setBusy('')
    }
  }
  const post = (name, keepForm) => run(name, `${base}/${name}`, { method: 'POST' }, keepForm)
  const save = () => {
    // only what changed: unchanged notes are not checked again
    const before = toForm(report)
    const body = Object.fromEntries(Object.entries(form).filter(([k, v]) => v !== before[k]))
    if (body.taxYear) body.taxYear = Number(body.taxYear)
    run('save', base, { method: 'PATCH', body })
  }
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))

  return (
    <PageShell title={t('tax.editor_title')} backTo="/tax-reports">
      {error ? (
        <EmptyState title={t('tax.load_error')} text={error}>
          <Button onClick={load}>{t('tax.retry')}</Button>
        </EmptyState>
      ) : !report || !form || report.id !== reportId ? (
        <Skeleton height="12rem" />
      ) : (
        <div style={ui.stack}>
          <div><span style={ui.pill}>{t(`tax.status_${report.status}`)}</span></div>
          {!canWrite && <p style={{ ...ui.muted, margin: 0 }}>{t('tax.read_only')}</p>}
          {canWrite && report.status === 'active' && role !== 'admin' && <p role="note" style={ui.errorText}>{t('tax.active_edit_warning')}</p>}

          <FormField label={t('tax.title')}>
            <input value={form.title} maxLength={200} readOnly={!canWrite} onChange={(e) => set('title')(e.target.value)} style={ui.input} />
          </FormField>
          <FormField label={t('tax.country')}>
            <CountryInput value={form.country} disabled={!canWrite} onChange={set('country')} />
          </FormField>
          <FormField label={t('tax.year')}>
            <input type="number" min="2000" max="2100" value={form.taxYear} readOnly={!canWrite} onChange={(e) => set('taxYear')(e.target.value)} style={ui.input} />
          </FormField>
          <TaxNotesEditor value={form.notes} onChange={set('notes')} readOnly={!canWrite} />

          {canWrite && (
            <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
              <Button onClick={save} loading={busy === 'save'} disabled={!dirty || !valid || Boolean(busy)}>{t('tax.save')}</Button>
              {report.status === 'draft' && <Button variant="ghost" onClick={() => post('submit')} disabled={dirty || !form.notes.trim() || Boolean(busy)}>{t('tax.submit')}</Button>}
              {report.status === 'pending' && role === 'admin' && <Button onClick={() => setConfirm('approve')} disabled={dirty || Boolean(busy)}>{t('tax.approve')}</Button>}
              {(report.status !== 'active' || role === 'admin') && <Button variant="danger" onClick={() => setConfirm('archive')} disabled={dirty || Boolean(busy)}>{t('tax.archive')}</Button>}
            </div>
          )}
          {dirty && <p style={{ ...ui.muted, margin: 0 }}>{t('tax.unsaved')}</p>}

          <WarningsPanel
            warnings={warnings}
            busy={Boolean(busy)}
            checking={busy === 'check'}
            onCheck={canWrite && !dirty ? () => post('check', true) : undefined}
            onResolve={canWrite ? (w) => run('resolve', `${base}/warnings/${w.id}/resolve`, { method: 'POST' }, true) : undefined}
          />
        </div>
      )}

      <Modal open={Boolean(confirm)} onClose={() => setConfirm('')} title={confirm ? t(`tax.${confirm}`) : ''}>
        <div style={ui.stack}>
          <p style={{ margin: 0 }}>{confirm && t(`tax.${confirm}_text`)}</p>
          <Button onClick={() => post(confirm)}>{confirm && t(`tax.${confirm}`)}</Button>
          <Button variant="ghost" onClick={() => setConfirm('')}>{t('tax.cancel')}</Button>
        </div>
      </Modal>
    </PageShell>
  )
}
