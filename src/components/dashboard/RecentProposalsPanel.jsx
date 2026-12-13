// src/components/dashboard/RecentProposalsPanel.jsx (Phase 9, ONCE)
// The staff dashboard panel: the latest AI proposals waiting for review. Opens the proposals queue (Phase 13).
//   <RecentProposalsPanel proposals={data?.recentProposals} companies={data?.companies} loading={loading} />
// Until the AI phases exist there are no proposals, so the panel shows its empty message.
import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import Card from '../shared/Card'
import ConfidenceBadge from '../shared/ConfidenceBadge'
import EmptyState from '../shared/EmptyState'
import Skeleton from '../shared/Skeleton'
import { ui } from '../../styles/ui'

export default function RecentProposalsPanel({ proposals, companies = [], loading = false }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const nameOf = (id) => companies.find((c) => c.id === id)?.name || ''
  const list = proposals || []

  return (
    <Card as="section" aria-label={t('dashboard.recent_proposals')} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-3)' }}>
        <h2 style={ui.subheading}>{t('dashboard.recent_proposals')}</h2>
        <Button variant="ghost" onClick={() => navigate('/proposals')}>
          {t('dashboard.view_all')}
        </Button>
      </div>

      {loading && !proposals ? (
        <Skeleton lines={3} />
      ) : list.length === 0 ? (
        <EmptyState icon="proposals" title={t('dashboard.no_proposals')} text={t('dashboard.no_proposals_text')} style={{ border: 'none', padding: 'var(--sp-3)' }} />
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
          {list.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => navigate('/proposals')}
                style={{ ...ui.card, width: '100%', padding: 'var(--sp-3)', display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', textAlign: 'start', color: 'var(--fg)', font: 'inherit', cursor: 'pointer' }}
              >
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{ display: 'block', fontWeight: 700, overflowWrap: 'anywhere', lineHeight: 1.25 }}>{p.title}</span>
                  {nameOf(p.company_id) && <span style={{ ...ui.muted, display: 'block', marginTop: '0.15rem' }}>{nameOf(p.company_id)}</span>}
                </span>
                {p.confidence != null && <ConfidenceBadge value={p.confidence} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
