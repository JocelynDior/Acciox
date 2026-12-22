// src/components/proposals/ProposalDetail.jsx (Phase 13, ONCE)
// The whole suggestion in a dialog: explanation, checks, quoted tax lines, before/after, and editing what will be applied.
//   <ProposalDetail proposalId={id} startEditing={false} busy={false} onClose={fn}
//     onApprove={(p) => ...} onSaveEdit={(p, payload, note) => ...} onReject={(p) => ...} />
import React, { useEffect, useMemo, useState } from 'react'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import { supabase } from '../../supabase/client'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import Modal from '../shared/Modal'
import Skeleton from '../shared/Skeleton'
import DiffView from './DiffView'
import ProposalCard from './ProposalCard'
import { ui } from '../../styles/ui'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// table -> [columns, how a row reads]
const LOOKUPS = {
  accounts: ['id, code, name', (r) => [r.code, r.name].filter(Boolean).join(' ')],
  transactions: ['id, date, description, amount', (r) => `${r.date} · ${r.description} · ${r.amount}`],
  bank_lines: ['id, date, description, amount', (r) => `${r.date} · ${r.description} · ${r.amount}`],
  invoices: ['id, number, customer', (r) => `${r.number} · ${r.customer}`],
}

function findIds(value, found = new Set()) {
  if (typeof value === 'string') {
    if (UUID.test(value)) found.add(value)
  } else if (value && typeof value === 'object') Object.values(value).forEach((v) => findIds(v, found))
  return found
}

// turns ids into words. Database rules decide what can be read; anything else stays as the id.
function useNames(proposal) {
  const [names, setNames] = useState({})
  useEffect(() => {
    let alive = true
    setNames({})
    const ids = [...findIds([proposal?.payload, proposal?.before])]
    if (!ids.length) return undefined
    Promise.all(
      Object.entries(LOOKUPS).map(async ([table, [columns, words]]) => {
        const { data } = await supabase.from(table).select(columns).in('id', ids)
        return (data ?? []).map((r) => [r.id, words(r)])
      }),
    )
      .then((lists) => alive && setNames(Object.fromEntries(lists.flat())))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [proposal])
  return names
}

export function parsePayload(text) {
  try {
    const value = JSON.parse(text)
    return value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length ? value : null
  } catch {
    return null
  }
}

export default function ProposalDetail({ proposalId, startEditing = false, busy = false, onClose, onApprove, onSaveEdit, onReject }) {
  const { t } = useI18n()
  const { data, loading, error, reload } = useApiData(proposalId ? `/api/proposals/${proposalId}` : null)
  // ignore the previous suggestion while the next one loads
  const proposal = useMemo(() => (data?.proposal?.id === proposalId ? data.proposal : null), [data, proposalId])
  const names = useNames(proposal)

  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    setNote('')
    setText(proposal ? JSON.stringify(proposal.payload ?? {}, null, 2) : '')
    setEditing(Boolean(startEditing && proposal?.can_review && proposal?.status === 'pending'))
  }, [proposal, startEditing])

  const payload = editing ? parsePayload(text) : proposal?.payload

  return (
    <Modal open={Boolean(proposalId)} onClose={onClose} title={t('proposals.detail_title')} maxWidth="44rem">
      {error ? (
        <div style={ui.stack}>
          <p role="alert" style={ui.errorText}>{error}</p>
          <Button onClick={reload}>{t('proposals.retry')}</Button>
        </div>
      ) : loading || !proposal ? (
        <div role="status" aria-label={t('proposals.loading')}>
          <Skeleton height="10rem" />
        </div>
      ) : (
        <div style={ui.stack}>
          <ProposalCard
            proposal={proposal}
            companyName={proposal.company_name}
            busy={busy}
            onApprove={editing ? undefined : onApprove}
            onEdit={editing ? undefined : () => setEditing(true)}
            onReject={editing ? undefined : onReject}
          />

          <DiffView before={proposal.before} after={payload ?? proposal.payload} names={names} />

          {editing && (
            <>
              <FormField label={t('proposals.edit_payload')} hint={t('proposals.edit_help')} error={payload ? undefined : t('proposals.edit_invalid')}>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={12}
                  spellCheck={false}
                  style={{ ...ui.input, fontFamily: 'monospace', fontSize: 'var(--fs-sm)', resize: 'vertical' }}
                />
              </FormField>
              <FormField label={t('proposals.note_optional')}>
                <input type="text" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} style={ui.input} />
              </FormField>
              <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
                <Button loading={busy} disabled={!payload} onClick={() => onSaveEdit?.(proposal, payload, note.trim() || undefined)}>
                  {t('proposals.save_approve')}
                </Button>
                <Button variant="ghost" disabled={busy} onClick={() => setEditing(false)}>
                  {t('common.cancel')}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  )
}
