// src/pages/company/InvoiceManager.jsx (Phase 14, ONCE)
// At /company/:companyId/invoices. List, create, edit, preview and chase invoices.
import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { useCompanies } from '../../context/CompanyContext'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import EmptyState from '../../components/shared/EmptyState'
import FormField from '../../components/shared/FormField'
import Modal from '../../components/shared/Modal'
import Skeleton from '../../components/shared/Skeleton'
import Tabs from '../../components/shared/Tabs'
import InvoiceForm from '../../components/accounting/InvoiceForm'
import InvoicePreview from '../../components/accounting/InvoicePreview'
import { formatMoney } from '../../components/accounting/TransactionTable'
import { ui } from '../../styles/ui'

const STATUSES = ['all', 'draft', 'sent', 'overdue', 'paid']
const MAX_PAGES = 10 // 2000 invoices
const ERRORS = {
  number_taken: 'inv_error_number_taken',
  total_mismatch: 'inv_error_total_mismatch',
  not_remindable: 'inv_error_not_remindable',
  not_allowed: 'error_not_allowed',
  not_found: 'error_not_found',
  invalid: 'error_invalid',
}

// "INV-0007" after the highest number that ends in digits
function nextNumber(invoices) {
  let best = null
  for (const i of invoices) {
    const m = String(i.number).match(/^(.*?)(\d{1,12})$/)
    if (m && (!best || Number(m[2]) > Number(best[2]))) best = m
  }
  return best ? `${best[1]}${String(Number(best[2]) + 1).padStart(best[2].length, '0')}` : 'INV-0001'
}

export default function InvoiceManager() {
  const { companyId } = useParams()
  const navigate = useNavigate()
  const { t, lang } = useI18n()
  const { companies, setActiveCompanyId } = useCompanies()
  const company = companies.find((c) => c.id === companyId)
  const currency = company?.currency || 'ZAR'
  useEffect(() => setActiveCompanyId(companyId), [companyId]) // eslint-disable-line react-hooks/exhaustive-deps

  const base = `/api/accounting/companies/${companyId}/invoices`
  const [invoices, setInvoices] = useState(null)
  const [error, setError] = useState('')

  // Every page is loaded, because "overdue" is worked out by the server per row and cannot be filtered there
  const reload = useCallback(async () => {
    setError('')
    try {
      const all = []
      for (let page = 0; page < MAX_PAGES; page++) {
        const out = await apiFetch(`${base}?pageSize=200&page=${page}`)
        all.push(...out.invoices)
        if (all.length >= out.total || !out.invoices.length) break
      }
      setInvoices(all)
    } catch (err) {
      setError(err.message || 'Error')
    }
  }, [base])

  useEffect(() => {
    setInvoices(null)
    reload()
  }, [reload])

  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(null) // null = closed, {} = new, { invoice } = edit
  const [formError, setFormError] = useState('')
  const [preview, setPreview] = useState(null)
  const [reminder, setReminder] = useState(null) // { invoice, message }
  const [busy, setBusy] = useState(false)
  const [asked, setAsked] = useState(false)

  const all = invoices ?? []
  const words = search.trim().toLowerCase()
  const shown = all.filter(
    (i) => (status === 'all' || i.displayStatus === status) && (!words || `${i.number} ${i.customer}`.toLowerCase().includes(words)),
  )
  const money = (n) => formatMoney(lang, n, currency)
  const date = (v) => new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(`${v}T00:00:00`))
  const message = (err) => (ERRORS[err.code] ? t(`accounting.${ERRORS[err.code]}`) : err.message || t('accounting.error_generic'))

  const openForm = (invoice) => {
    setFormError('')
    setForm(invoice ? { invoice } : {})
  }

  const save = async (payload) => {
    setBusy(true)
    setFormError('')
    try {
      if (form.invoice) await apiFetch(`${base}/${form.invoice.id}`, { method: 'PATCH', body: payload })
      else await apiFetch(base, { method: 'POST', body: payload })
      setForm(null)
      toast.success(t('accounting.saved'))
      await reload()
    } catch (err) {
      setFormError(message(err))
    } finally {
      setBusy(false)
    }
  }

  async function run(work, done) {
    setBusy(true)
    try {
      await work()
      toast.success(done)
      await reload()
    } catch (err) {
      toast.error(message(err))
    } finally {
      setBusy(false)
    }
  }

  const mark = (invoice, next) =>
    run(
      () => apiFetch(`${base}/${invoice.id}`, { method: 'PATCH', body: { status: next } }),
      t(next === 'paid' ? 'accounting.inv_marked_paid' : 'accounting.inv_marked_sent'),
    )
  const openReminder = (invoice) =>
    setReminder({
      invoice,
      message: t('accounting.inv_reminder_default', { number: invoice.number, total: money(invoice.total), due: date(invoice.due_date) }),
    })
  const sendReminder = () =>
    run(async () => {
      await apiFetch(`${base}/${reminder.invoice.id}/send-reminder`, { method: 'POST', body: { message: reminder.message.trim() } })
      setReminder(null)
    }, t('accounting.inv_reminder_sent'))

  const askAi = async () => {
    setBusy(true)
    try {
      await apiFetch('/api/ai/work', { method: 'POST', body: { companyId, task: t('accounting.inv_ask_ai_prompt') } })
      setAsked(true)
      toast.success(t('accounting.ai_working'))
    } catch (err) {
      toast.error(err.message || t('accounting.ai_failed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell title={t('accounting.inv_title')} backTo={`/company/${companyId}`} companyScoped>
      <div style={ui.stack}>
        <p style={{ ...ui.muted, margin: 0 }}>{t('accounting.inv_subtitle', { company: company?.name ?? '' })}</p>
        <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
          <Button onClick={() => openForm(null)} disabled={!invoices}>{t('accounting.inv_new')}</Button>
          <Button variant="ghost" onClick={askAi} disabled={busy}>{t('accounting.inv_ask_ai')}</Button>
          {asked && <Button variant="ghost" onClick={() => navigate('/proposals')}>{t('accounting.view_proposals')}</Button>}
        </div>
        <Tabs tabs={STATUSES.map((s) => ({ key: s, label: t(`accounting.inv_status_${s}`) }))} value={status} onChange={setStatus} />
        <FormField label={t('accounting.search')}>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('accounting.inv_search_placeholder')} style={ui.input} />
        </FormField>

        {error ? (
          <EmptyState title={t('accounting.load_error')} text={error}>
            <Button onClick={reload}>{t('accounting.retry')}</Button>
          </EmptyState>
        ) : !invoices ? (
          <Skeleton height="12rem" />
        ) : shown.length === 0 ? (
          <EmptyState icon="invoices" title={t(all.length ? 'accounting.inv_empty_filtered' : 'accounting.inv_empty_title')} text={all.length ? undefined : t('accounting.inv_empty_text')} />
        ) : (
          shown.map((i) => (
            <div key={i.id} style={{ ...ui.card, ...ui.stack }}>
              <div style={{ ...ui.row, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <strong>{i.number}</strong> · {i.customer}
                </span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{money(i.total)}</strong>
              </div>
              <div style={{ ...ui.row, flexWrap: 'wrap', ...ui.muted }}>
                <span style={ui.pill}>{t(`accounting.inv_status_${i.displayStatus}`)}</span>
                <span>{t('accounting.inv_col_issued')}: {date(i.issue_date)}</span>
                <span>{t('accounting.inv_col_due')}: {date(i.due_date)}</span>
              </div>
              <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
                <Button variant="ghost" onClick={() => setPreview(i)}>{t('accounting.inv_preview')}</Button>
                <Button variant="ghost" onClick={() => openForm(i)} disabled={busy}>{t('accounting.edit')}</Button>
                {i.status === 'draft' && <Button variant="ghost" onClick={() => mark(i, 'sent')} disabled={busy}>{t('accounting.inv_mark_sent')}</Button>}
                {(i.status === 'sent' || i.status === 'overdue') && (
                  <>
                    <Button variant="ghost" onClick={() => mark(i, 'paid')} disabled={busy}>{t('accounting.inv_mark_paid')}</Button>
                    <Button variant="ghost" onClick={() => openReminder(i)} disabled={busy}>{t('accounting.inv_send_reminder')}</Button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {form && (
        <InvoiceForm
          key={form.invoice?.id ?? 'new'}
          open
          invoice={form.invoice ?? null}
          suggestedNumber={nextNumber(all)}
          currency={currency}
          busy={busy}
          error={formError}
          onSave={save}
          onClose={() => setForm(null)}
        />
      )}
      <InvoicePreview open={Boolean(preview)} invoice={preview} company={company} currency={currency} onClose={() => setPreview(null)} />
      <Modal open={Boolean(reminder)} onClose={() => setReminder(null)} title={t('accounting.inv_reminder_title', { number: reminder?.invoice.number ?? '' })} dismissable={!busy}>
        <div style={ui.stack}>
          <FormField label={t('accounting.inv_reminder_message')} hint={t('accounting.inv_reminder_hint')}>
            <textarea value={reminder?.message ?? ''} onChange={(e) => setReminder((r) => ({ ...r, message: e.target.value }))} maxLength={1000} rows={4} style={ui.input} />
          </FormField>
          <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <Button variant="ghost" onClick={() => setReminder(null)} disabled={busy}>{t('accounting.cancel')}</Button>
            <Button onClick={sendReminder} loading={busy} disabled={!reminder?.message.trim()}>{t('accounting.inv_send_reminder')}</Button>
          </div>
        </div>
      </Modal>
    </PageShell>
  )
}
