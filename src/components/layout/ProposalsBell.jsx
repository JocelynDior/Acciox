// src/components/layout/ProposalsBell.jsx (Phase 7, ONCE)
// The proposals icon beside the bell, with the number of AI proposals waiting for review.
// Only shown to approved admins, accountants and bookkeepers (TopBar decides). Opens /proposals (Phase 13).
//   <ProposalsBell />
import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useProposalCount } from '../../hooks/useProposalCount'
import { useT } from '../../i18n'
import Icon from '../shared/Icon'

export default function ProposalsBell() {
  const navigate = useNavigate()
  const t = useT()
  const { count } = useProposalCount()
  const label = count ? `${t('shell.proposals_bell')}, ${count}` : t('shell.proposals_bell')

  return (
    <button
      type="button"
      onClick={() => navigate('/proposals')}
      aria-label={label}
      style={{ position: 'relative', width: '2.75rem', height: '2.75rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg)', padding: 0 }}
    >
      <Icon set="features" name="proposals" size="1.5rem" />
      {count > 0 && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '0.15rem',
            insetInlineEnd: '0.05rem',
            minWidth: '1.15rem',
            height: '1.15rem',
            padding: '0 0.28rem',
            borderRadius: 'var(--radius-pill)',
            background: 'var(--grad)',
            color: '#ffffff',
            fontSize: '0.68rem',
            fontWeight: 800,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid var(--bg)',
            boxSizing: 'content-box',
          }}
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  )
}
