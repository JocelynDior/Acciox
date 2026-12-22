// src/components/proposals/ProposalCard.jsx (Phase 13, ONCE)
// One AI suggestion: title, explanation, confidence, checks, sources and the review buttons.
// The server decides who may review (can_review) and whether it can be applied yet (applier_ready).
import React from 'react'
import { useI18n } from '../../i18n'
import { PROPOSAL_KINDS } from '../../../shared/proposalKinds'
import Button from '../shared/Button'
import Card from '../shared/Card'
import ConfidenceBadge from '../shared/ConfidenceBadge'
import ChecksList from './ChecksList'
import Sources from './Sources'
import { ui } from '../../styles/ui'

// words for a kind, falling back to the raw name
export function kindLabel(t, kind) {
  const key = `proposals.kind_${kind}`
  const text = t(key)
  return text === key ? String(kind || '').replace(/_/g, ' ') : text
}

export function statusLabel(t, status) {
  const key = `proposals.status_${status}`
  const text = t(key)
  return text === key ? String(status || '') : text
}

export default function ProposalCard({
  proposal,
  companyName,
  busy = false,
  selected = false,
  onSelect,
  onOpen,
  onApprove,
  onEdit,
  onReject,
}) {
  const { t, lang } = useI18n()
  if (!proposal) return null

  const pending = proposal.status === 'pending'
  const canReview = proposal.can_review === true
  const ready = proposal.applier_ready !== false
  const created = proposal.created_at
    ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(proposal.created_at))
    : ''

  return (
    <Card as="article" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
        {onSelect && (
          <input
            type="checkbox"
            checked={selected}
            onChange={(e) => onSelect(proposal, e.target.checked)}
            aria-label={t('proposals.select_item', { title: proposal.title })}
            style={{ width: '1.25rem', height: '1.25rem', accentColor: 'var(--purple)' }}
          />
        )}
        <div style={{ flex: '1 1 12rem', minWidth: 0 }}>
          <h3 style={{ ...ui.subheading, overflowWrap: 'anywhere' }}>{proposal.title}</h3>
          <p style={{ ...ui.muted, margin: '0.25rem 0 0' }}>
            {[companyName, kindLabel(t, proposal.kind), created].filter(Boolean).join(' · ')}
          </p>
        </div>
        <ConfidenceBadge value={proposal.confidence} />
      </div>

      <p style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{proposal.explanation}</p>

      <ChecksList checks={proposal.confidence_checks} />
      <Sources sources={proposal.sources} />

      {!pending && (
        <p style={{ margin: 0 }}>
          <span style={ui.pill}>{statusLabel(t, proposal.status)}</span>
          {proposal.review_note && <span style={{ ...ui.muted, marginInlineStart: 'var(--sp-2)' }}>{proposal.review_note}</span>}
        </p>
      )}

      {pending && !ready && (
        <p style={{ ...ui.muted, margin: 0 }}>
          {t('common.coming_in_phase', { phase: PROPOSAL_KINDS[proposal.kind]?.phase ?? '?' })}
        </p>
      )}
      {pending && !canReview && <p style={{ ...ui.muted, margin: 0 }}>{t('proposals.read_only')}</p>}

      <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
        {pending && canReview && (
          <>
            {onApprove && (
              <Button loading={busy} disabled={!ready} onClick={() => onApprove(proposal)}>
                {t('common.approve')}
              </Button>
            )}
            {onEdit && (
              <Button variant="ghost" disabled={busy || !ready} onClick={() => onEdit(proposal)}>
                {t('common.edit')}
              </Button>
            )}
            {onReject && (
              <Button variant="danger" disabled={busy} onClick={() => onReject(proposal)}>
                {t('common.reject')}
              </Button>
            )}
          </>
        )}
        {onOpen && (
          <Button variant="ghost" onClick={() => onOpen(proposal)}>
            {t('proposals.details')}
          </Button>
        )}
      </div>
    </Card>
  )
}
