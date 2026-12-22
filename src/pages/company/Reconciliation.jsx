// src/pages/company/Reconciliation.jsx (Phase 14, ONCE)
// At /company/:companyId/reconciliation. Match bank lines to the books, month by month.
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
import ReconcileBoard from '../../components/accounting/ReconcileBoard'
import ImportCsvModal from '../../components/accounting/ImportCsvModal'
import { formatMoney } from '../../components/accounting/TransactionTable'
import { ui } from '../../styles/ui'

const ERRORS = {
  already_matched: 'rec_error_already_matched',
  transaction_taken: 'rec_error_transaction_taken',
  period_closed: 'rec_error_period_closed',
  not_matched: 'rec_error_not_matched',
  period_exists: 'rec_error_period_exists',
  not_allowed: 'error_not_allowed',
  not_found: 'error_not_found',
}

export default function Reconciliation() {
  const { companyId } = useParams()
  const navigate = useNavigate()
  const { t, lang } = useI18n()
  const { companies, setActiveCompanyId } = useCompanies()
  const company = companies.find((c) => c.id === companyId)
  const currency = company?.currency || 'ZAR'
  useEffect(() => setActiveCompanyId(companyId), [companyId]) // eslint-disable-line react-hooks/exhaustive-deps

  const base = `/api/reconciliation/companies/${companyId}`
  const [period, setPeriod] = useState('') // '' = all dates
  const sessions = useApiData(base)
  const board = useApiData(`${base}/board${period ? `?period=${period}` : ''}`)
  const session = sessions.data?.reconciliations?.find((r) => r.period === period)

  const [busy, setBusy] = useState(false)
  const [ask, setAsk] = useState(null) // a question waiting for yes or no: { title, text, button, run }
  const [importing, setImporting] = useState(false)
  const [asked, setAsked] = useState(false)

  const message = (err) => (ERRORS[err.code] ? t(`accounting.${ERRORS[err.code]}`) : err.message || t('accounting.error_generic'))
  const reload = () => Promise.all([sessions.reload(), board.reload()])

  async function run(work, done) {
    setBusy(true)
    try {
      await work()
      if (done) toast.success(done)
    } catch (err) {
      toast.error(message(err))
    } finally {
      await reload()
      setBusy(false)
    }
  }

  const post = (path, body) => apiFetch(`${base}${path}`, { method: 'POST', body })

  const match = (line, tx) => {
    const send = (allowMismatch) =>
      run(() => post('/match', { bankLineId: line.id, transactionId: tx.id, ...(allowMismatch ? { allowMismatch } : {}) }), t('accounting.rec_matched_ok'))
    if (Math.abs(Number(line.amount) - Number(tx.amount)) <= 0.005) return send(false)
    setAsk({
      title: t('accounting.rec_mismatch_title'),
      text: t('accounting.rec_mismatch_text', { bank: formatMoney(lang, line.amount, currency), ledger: formatMoney(lang, tx.amount, tx.currency || currency) }),
      button: t('accounting.rec_mismatch_button'),
      run: () => send(true),
    })
  }
  const unmatch = (line) => run(() => post('/unmatch', { bankLineId: line.id }), t('accounting.rec_unmatched_ok'))
  const accept = (s) => run(() => post('/match', { bankLineId: s.bankLineId, transactionId: s.transactionId }), t('accounting.rec_matched_ok'))
  const acceptAll = (list) =>
    run(async () => {
      let done = 0
      for (const s of list) {
        try {
          await post('/match', { bankLineId: s.bankLineId, transactionId: s.transactionId })
          done++
        } catch {
          /* counted as failed below */
        }
      }
      toast(t('accounting.rec_accepted_all', { done, failed: list.length - done }))
    })

  const startMonth = () => run(() => post('', { period }), t('accounting.rec_started'))
  const setStatus = async (status, allowUnmatched) => {
    setBusy(true)
    try {
      await apiFetch(`${base}/${session.id}`, { method: 'PATCH', body: { status, ...(allowUnmatched ? { allowUnmatched } : {}) } })
      toast.success(t(status === 'closed' ? 'accounting.rec_closed_ok' : 'accounting.rec_reopened_ok'))
      await reload()
    } catch (err) {
      if (err.code === 'unmatched_left') {
        const count = (board.data?.bankLines ?? []).filter((b) => !b.matched_transaction_id).length
        setAsk({
          title: t('accounting.rec_close_title', { period }),
          text: t('accounting.rec_close_unmatched', { count }),
          button: t('accounting.rec_close_month'),
          run: () => setStatus('closed', true),
        })
      } else toast.error(message(err))
    } finally {
      setBusy(false)
    }
  }
  const closeMonth = () =>
    setAsk({
      title: t('accounting.rec_close_title', { period }),
      text: t('accounting.rec_close_text'),
      button: t('accounting.rec_close_month'),
      run: () => setStatus('closed'),
    })

  const askAi = async () => {
    setBusy(true)
    try {
      await apiFetch('/api/ai/work', { method: 'POST', body: { companyId, task: t('accounting.rec_ask_ai_prompt') } })
      setAsked(true)
      toast.success(t('accounting.ai_working'))
    } catch (err) {
      toast.error(err.message || t('accounting.ai_failed'))
    } finally {
      setBusy(false)
    }
  }

  const error = board.error || sessions.error
  const data = board.data

  return (
    <PageShell title={t('accounting.rec_title')} backTo={`/company/${companyId}`} companyScoped>
      <div style={ui.stack}>
        <p style={{ ...ui.muted, margin: 0 }}>{t('accounting.rec_subtitle')}</p>
        <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'end' }}>
          <FormField label={t('accounting.rec_month')}>
            <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} style={ui.input} />
          </FormField>
          {period && <Button variant="ghost" onClick={() => setPeriod('')}>{t('accounting.rec_all_dates')}</Button>}
          {period && sessions.data && !session && <Button variant="ghost" onClick={startMonth} disabled={busy}>{t('accounting.rec_start_month')}</Button>}
          {session && (
            <>
              <span style={ui.pill}>{t(session.status === 'closed' ? 'accounting.rec_month_closed' : 'accounting.rec_month_open')}</span>
              {session.status === 'closed' ? (
                <Button variant="ghost" onClick={() => setStatus('open')} disabled={busy}>{t('accounting.rec_reopen_month')}</Button>
              ) : (
                <Button variant="ghost" onClick={closeMonth} disabled={busy}>{t('accounting.rec_close_month')}</Button>
              )}
            </>
          )}
          {asked && <Button variant="ghost" onClick={() => navigate('/proposals')}>{t('accounting.view_proposals')}</Button>}
        </div>

        {board.loading && !data ? (
          <Skeleton height="12rem" />
        ) : error ? (
          <EmptyState title={t('accounting.load_error')} text={error}>
            <Button onClick={reload}>{t('accounting.retry')}</Button>
          </EmptyState>
        ) : (
          <ReconcileBoard
            key={period}
            bankLines={data?.bankLines}
            transactions={data?.transactions}
            suggestions={data?.suggestions}
            closed={data?.closed}
            truncated={data?.truncated}
            busy={busy || board.loading}
            currency={currency}
            onMatch={match}
            onUnmatch={unmatch}
            onAccept={accept}
            onAcceptAll={acceptAll}
            onImportBank={() => setImporting(true)}
            onAskAi={askAi}
          />
        )}
      </div>

      {importing && (
        <ImportCsvModal
          open
          target="bank_lines"
          onImport={(rows, target) => apiFetch(`/api/accounting/companies/${companyId}/transactions/import`, { method: 'POST', body: { rows, target } })}
          onImported={() => reload()}
          onClose={() => setImporting(false)}
        />
      )}
      <Modal open={Boolean(ask)} onClose={() => setAsk(null)} title={ask?.title}>
        <p>{ask?.text}</p>
        <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button variant="ghost" onClick={() => setAsk(null)}>{t('accounting.cancel')}</Button>
          <Button
            onClick={() => {
              const go = ask.run
              setAsk(null)
              go()
            }}
          >
            {ask?.button}
          </Button>
        </div>
      </Modal>
    </PageShell>
  )
}
