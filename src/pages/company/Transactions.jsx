// src/pages/company/Transactions.jsx (Phase 14, ONCE)
// At /company/:companyId/transactions. List, filter, add, edit, delete and import transactions.
import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import EmptyState from '../../components/shared/EmptyState'
import FormField from '../../components/shared/FormField'
import Modal from '../../components/shared/Modal'
import Skeleton from '../../components/shared/Skeleton'
import TransactionTable from '../../components/accounting/TransactionTable'
import TransactionForm from '../../components/accounting/TransactionForm'
import ImportCsvModal from '../../components/accounting/ImportCsvModal'
import { ui } from '../../styles/ui'

const PAGE_SIZE = 50
const NO_FILTERS = { q: '', from: '', to: '', status: '', accountId: '', foreign: '', uncategorised: false }
const ERRORS = { matched: 'tx_error_matched', bad_account: 'error_bad_account', not_allowed: 'error_not_allowed', not_found: 'error_not_found', invalid: 'error_invalid' }

export default function Transactions() {
  const { companyId } = useParams()
  const navigate = useNavigate()
  const { t } = useI18n()
  const { companies, setActiveCompanyId } = useCompanies()
  const company = companies.find((c) => c.id === companyId)
  useEffect(() => setActiveCompanyId(companyId), [companyId]) // eslint-disable-line react-hooks/exhaustive-deps

  const base = `/api/accounting/companies/${companyId}`
  const [filters, setFilters] = useState(NO_FILTERS)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')

  // wait until the person stops typing before searching
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((f) => (f.q === search.trim() ? f : { ...f, q: search.trim() }))
      setPage(0)
    }, 350)
    return () => clearTimeout(timer)
  }, [search])

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value === true ? '1' : value)
  const { data, loading, error, reload } = useApiData(`${base}/transactions?${params}`)
  const accounts = useApiData(`${base}/accounts`).data?.accounts ?? []

  const [form, setForm] = useState(null) // null = closed, {} = new, { tx } = edit
  const [formError, setFormError] = useState('')
  const [deleting, setDeleting] = useState(null)
  const [importing, setImporting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [asked, setAsked] = useState(false)

  const rows = data?.transactions ?? []
  const total = data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const filtered = Object.values(filters).some(Boolean)
  const message = (err) => (ERRORS[err.code] ? t(`accounting.${ERRORS[err.code]}`) : err.message || t('accounting.error_generic'))

  // a delete can empty the last page
  useEffect(() => {
    if (data && !rows.length && page > 0) setPage((p) => Math.max(0, p - 1))
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps

  const setFilter = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setFilters((f) => ({ ...f, [key]: value }))
    setPage(0)
  }
  const clear = () => {
    setSearch('')
    setFilters(NO_FILTERS)
    setPage(0)
  }
  const openForm = (tx) => {
    setFormError('')
    setForm(tx ? { tx } : {})
  }

  const save = async (payload) => {
    setBusy(true)
    setFormError('')
    try {
      if (form.tx) await apiFetch(`${base}/transactions/${form.tx.id}`, { method: 'PATCH', body: payload })
      else await apiFetch(`${base}/transactions`, { method: 'POST', body: payload })
      setForm(null)
      toast.success(t('accounting.saved'))
      reload()
    } catch (err) {
      setFormError(message(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await apiFetch(`${base}/transactions/${deleting.id}`, { method: 'DELETE' })
      toast.success(t('accounting.deleted'))
      reload()
    } catch (err) {
      toast.error(message(err))
    } finally {
      setDeleting(null)
      setBusy(false)
    }
  }

  const askAi = async () => {
    setAsking(true)
    try {
      await apiFetch('/api/ai/work', { method: 'POST', body: { companyId, task: t('accounting.tx_ask_ai_prompt') } })
      setAsked(true)
      toast.success(t('accounting.ai_working'))
    } catch (err) {
      toast.error(err.message || t('accounting.ai_failed'))
    } finally {
      setAsking(false)
    }
  }

  return (
    <PageShell title={t('accounting.tx_title')} backTo={`/company/${companyId}`} companyScoped>
      <div style={ui.stack}>
        <p style={{ ...ui.muted, margin: 0 }}>{t('accounting.tx_subtitle', { company: company?.name ?? '' })}</p>
        <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
          <Button onClick={() => openForm(null)}>{t('accounting.tx_add')}</Button>
          <Button variant="ghost" onClick={() => setImporting(true)}>{t('accounting.tx_import')}</Button>
          <Button variant="ghost" onClick={askAi} loading={asking}>{t(asking ? 'accounting.tx_ask_ai_running' : 'accounting.tx_ask_ai')}</Button>
          {asked && <Button variant="ghost" onClick={() => navigate('/proposals')}>{t('accounting.view_proposals')}</Button>}
        </div>

        <div style={{ display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))', alignItems: 'end' }}>
          <FormField label={t('accounting.search')}>
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100} placeholder={t('accounting.tx_search_placeholder')} style={ui.input} />
          </FormField>
          <FormField label={t('accounting.from')}>
            <input type="date" value={filters.from} onChange={setFilter('from')} style={ui.input} />
          </FormField>
          <FormField label={t('accounting.to')}>
            <input type="date" value={filters.to} onChange={setFilter('to')} style={ui.input} />
          </FormField>
          <FormField label={t('accounting.tx_filter_status')}>
            <select value={filters.status} onChange={setFilter('status')} style={ui.input}>
              <option value="">{t('accounting.tx_status_all')}</option>
              <option value="posted">{t('accounting.tx_status_posted')}</option>
              <option value="draft">{t('accounting.tx_status_draft')}</option>
            </select>
          </FormField>
          <FormField label={t('accounting.tx_filter_account')}>
            <select value={filters.accountId} onChange={setFilter('accountId')} style={ui.input}>
              <option value="">{t('accounting.tx_filter_all_accounts')}</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{`${a.code} ${a.name}`}</option>
              ))}
            </select>
          </FormField>
          <FormField label={t('accounting.tx_filter_foreign')}>
            <select value={filters.foreign} onChange={setFilter('foreign')} style={ui.input}>
              <option value="">{t('accounting.tx_filter_foreign_none')}</option>
              <option value="any">{t('accounting.tx_filter_foreign_any')}</option>
            </select>
          </FormField>
          <label style={{ ...ui.row, minHeight: '2.75rem' }}>
            <input type="checkbox" checked={filters.uncategorised} onChange={setFilter('uncategorised')} />
            {t('accounting.tx_filter_uncategorised')}
          </label>
          {(filtered || search) && <Button variant="ghost" onClick={clear}>{t('accounting.filter_clear')}</Button>}
        </div>

        {loading && !data ? (
          <Skeleton height="12rem" />
        ) : error ? (
          <EmptyState title={t('accounting.load_error')} text={error}>
            <Button onClick={reload}>{t('accounting.retry')}</Button>
          </EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState icon="transactions" title={filtered ? t('accounting.tx_empty_filtered') : t('accounting.tx_empty_title')} text={filtered ? undefined : t('accounting.tx_empty_text')} />
        ) : (
          <>
            <TransactionTable transactions={rows} accounts={accounts} onEdit={openForm} onDelete={setDeleting} busyId={busy ? deleting?.id : null} />
            <div style={{ ...ui.row, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <span style={ui.muted}>{t('accounting.showing', { shown: rows.length, total })}</span>
              {pages > 1 && (
                <span style={ui.row}>
                  <Button variant="ghost" disabled={page === 0 || loading} onClick={() => setPage(page - 1)}>{t('accounting.page_prev')}</Button>
                  <span style={ui.muted}>{t('accounting.page_of', { page: page + 1, pages })}</span>
                  <Button variant="ghost" disabled={page + 1 >= pages || loading} onClick={() => setPage(page + 1)}>{t('accounting.page_next')}</Button>
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {form && (
        <TransactionForm
          key={form.tx?.id ?? 'new'}
          open
          transaction={form.tx ?? null}
          accounts={accounts}
          defaultCurrency={company?.currency || 'ZAR'}
          busy={busy}
          error={formError}
          onSave={save}
          onClose={() => setForm(null)}
        />
      )}
      {importing && (
        <ImportCsvModal
          open
          target="transactions"
          onImport={(rowsIn, target) => apiFetch(`${base}/transactions/import`, { method: 'POST', body: { rows: rowsIn, target } })}
          onImported={() => reload()}
          onClose={() => setImporting(false)}
        />
      )}
      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title={t('accounting.tx_delete_title')} dismissable={!busy}>
        <p>{t('accounting.tx_delete_text', { description: deleting?.description ?? '' })}</p>
        <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button variant="ghost" onClick={() => setDeleting(null)} disabled={busy}>{t('accounting.cancel')}</Button>
          <Button variant="danger" onClick={remove} loading={busy}>{t(busy ? 'accounting.deleting' : 'accounting.delete')}</Button>
        </div>
      </Modal>
    </PageShell>
  )
}
