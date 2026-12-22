// src/pages/proposals/ProposalsQueue.jsx (Phase 13, ONCE)
// At /proposals. What the assistant suggests, least certain first. Accountants and bookkeepers approve, edit or reject;
// admins read books suggestions only. The server decides who may do what.
import React, { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { useAuth } from '../../context/AuthContext'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import { ROLE_HOME } from '../../../shared/roles'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import EmptyState from '../../components/shared/EmptyState'
import FormField from '../../components/shared/FormField'
import Modal from '../../components/shared/Modal'
import Skeleton from '../../components/shared/Skeleton'
import BatchApproveBar from '../../components/proposals/BatchApproveBar'
import ProposalCard from '../../components/proposals/ProposalCard'
import ProposalDetail from '../../components/proposals/ProposalDetail'
import ProposalFilters, { DEFAULT_FILTERS, toQuery } from '../../components/proposals/ProposalFilters'
import { ui } from '../../styles/ui'

export default function ProposalsQueue() {
  const { t } = useI18n()
  const { role } = useAuth()
  const { companies } = useCompanies()

  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState([])
  const [open, setOpen] = useState(null) // { id, editing }
  const [rejecting, setRejecting] = useState(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState('') // the id being worked on, or 'batch'

  const { data, loading, error, reload } = useApiData(`/api/proposals?${toQuery(filters, page)}`)
  const list = data?.proposals ?? []
  const min = data?.minConfidenceForBatch ?? 85
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  // a new list means the old ticks no longer apply
  useEffect(() => setSelected([]), [data])
  // after the last item on a later page is reviewed, step back
  useEffect(() => {
    if (data && page > 0 && data.proposals.length === 0) setPage(page - 1)
  }, [data, page])

  const changeFilters = (next) => {
    setFilters(next)
    setPage(0)
  }

  // runs one review call, reports the outcome and reloads
  async function send(id, path, body, done) {
    setBusy(id)
    try {
      const out = await apiFetch(path, { method: 'POST', body })
      if (out.error) toast.error(out.error)
      else toast.success(done(out))
      setOpen(null)
      setRejecting(null)
    } catch (err) {
      toast.error(err.message || t('proposals.action_failed'))
    } finally {
      setBusy('')
      reload()
    }
  }

  const approve = (p) => send(p.id, `/api/proposals/${p.id}/approve`, {}, () => t('proposals.approved_msg'))
  const saveEdit = (p, payload, note) => send(p.id, `/api/proposals/${p.id}/edit`, { payload, note }, () => t('proposals.approved_msg'))
  const askReject = (p) => {
    setReason('')
    setOpen(null)
    setRejecting(p)
  }
  const reject = (e) => {
    e.preventDefault()
    send(rejecting.id, `/api/proposals/${rejecting.id}/reject`, { note: reason.trim() }, () => t('proposals.rejected_msg'))
  }
  const approveBatch = (ids, kind) =>
    send('batch', '/api/proposals/batch-approve', { ids, kind }, (out) =>
      t('proposals.batch_result', { ok: out.approved.length, failed: out.failed.length }),
    )

  // only high-confidence items of the same type as the first tick can be ticked
  const canSelect = (p) =>
    p.status === 'pending' && p.can_review && p.applier_ready && p.confidence >= min && (!selected.length || selected[0].kind === p.kind)
  const select = (p, on) => setSelected((old) => (on ? [...old, p] : old.filter((s) => s.id !== p.id)))

  const filtered = Object.keys(DEFAULT_FILTERS).some((k) => filters[k] !== DEFAULT_FILTERS[k])

  return (
    <PageShell title={t('proposals.title')} backTo={ROLE_HOME[role] || '/home'}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        <p style={{ margin: 0, color: 'var(--fg-muted)' }}>{t('proposals.subtitle')}</p>
        <ProposalFilters value={filters} onChange={changeFilters} companies={companies} />

        {loading && !data ? (
          <div role="status" aria-label={t('proposals.loading')} style={ui.stack}>
            <Skeleton height="10rem" />
            <Skeleton height="10rem" />
          </div>
        ) : error ? (
          <EmptyState icon="proposals" title={t('proposals.load_error')} text={error}>
            <Button onClick={reload}>{t('proposals.retry')}</Button>
          </EmptyState>
        ) : list.length === 0 ? (
          <EmptyState
            icon="proposals"
            title={filtered ? t('proposals.empty_filtered') : t('proposals.empty_title')}
            text={filtered ? undefined : t('proposals.empty_text')}
          />
        ) : (
          <>
            {list.map((p) => (
              <ProposalCard
                key={p.id}
                proposal={p}
                companyName={p.company_name}
                busy={busy === p.id}
                selected={selected.some((s) => s.id === p.id)}
                onSelect={canSelect(p) ? select : undefined}
                onApprove={busy ? undefined : approve}
                onEdit={(item) => setOpen({ id: item.id, editing: true })}
                onReject={askReject}
                onOpen={(item) => setOpen({ id: item.id, editing: false })}
              />
            ))}
            {pages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 'var(--sp-3)' }}>
                <Button variant="ghost" disabled={page === 0 || loading} onClick={() => setPage(page - 1)}>{t('common.previous')}</Button>
                <span style={ui.muted}>{page + 1} / {pages}</span>
                <Button variant="ghost" disabled={page + 1 >= pages || loading} onClick={() => setPage(page + 1)}>{t('common.next')}</Button>
              </div>
            )}
          </>
        )}

        <BatchApproveBar items={selected} min={min} busy={busy === 'batch'} onApprove={approveBatch} onClear={() => setSelected([])} />
      </div>

      <ProposalDetail
        proposalId={open?.id ?? null}
        startEditing={open?.editing}
        busy={Boolean(busy)}
        onClose={() => setOpen(null)}
        onApprove={approve}
        onSaveEdit={saveEdit}
        onReject={askReject}
      />

      <Modal open={Boolean(rejecting)} onClose={() => setRejecting(null)} title={t('proposals.reject_title')}>
        <form onSubmit={reject} style={ui.stack}>
          <FormField label={t('proposals.note_required')}>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={4} maxLength={1000} style={{ ...ui.input, resize: 'vertical' }} />
          </FormField>
          <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
            <Button type="submit" variant="danger" loading={Boolean(rejecting) && busy === rejecting.id} disabled={!reason.trim()}>
              {t('common.reject')}
            </Button>
            <Button variant="ghost" onClick={() => setRejecting(null)}>{t('common.cancel')}</Button>
          </div>
        </form>
      </Modal>
    </PageShell>
  )
}
