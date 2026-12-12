// src/components/layout/TopBar.jsx (Phase 7, ONCE)
// The bar at the top of every screen: bell (and proposals bell for staff) on the left, the company name in the
// middle in the script font, the menu icon on the right. With no company chosen the middle shows "Acciox".
//   <TopBar onMenu={() => setMenuOpen(true)} />
import React from 'react'
import { useAuth } from '../../context/AuthContext'
import { useCompanies } from '../../context/CompanyContext'
import { useT } from '../../i18n'
import Icon from '../shared/Icon'
import NotificationBell from './NotificationBell'
import ProposalsBell from './ProposalsBell'

const PROPOSAL_ROLES = ['admin', 'accountant', 'bookkeeper']

export default function TopBar({ onMenu, menuOpen = false }) {
  const t = useT()
  const { role, isApproved } = useAuth()
  const { activeCompany } = useCompanies()
  const showProposals = PROPOSAL_ROLES.includes(role) && isApproved
  // Both sides get the same width so the name stays truly centred
  const side = showProposals ? '5.5rem' : '2.75rem'

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 100,
        background: 'var(--bg)',
        borderBottom: '1px solid var(--border)',
        padding: 'var(--safe-top) calc(var(--page-gutter) - 0.5rem + var(--safe-right)) 0 calc(var(--page-gutter) - 0.5rem + var(--safe-left))',
      }}
    >
      <div style={{ height: '3.5rem', display: 'grid', gridTemplateColumns: `${side} minmax(0, 1fr) ${side}`, alignItems: 'center', gap: '0.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <NotificationBell />
          {showProposals && <ProposalsBell />}
        </div>
        <h1
          style={{
            margin: 0,
            textAlign: 'center',
            fontFamily: 'var(--font-brand)',
            fontWeight: 400,
            fontSize: 'var(--fs-2xl)',
            lineHeight: 1.15,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            minWidth: 0,
          }}
        >
          {activeCompany?.name || t('shell.app_name')}
        </h1>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={onMenu}
            aria-label={t('shell.menu')}
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            style={{ width: '2.75rem', height: '2.75rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg)', padding: 0 }}
          >
            <Icon name="menu" size="1.5rem" />
          </button>
        </div>
      </div>
    </header>
  )
}
