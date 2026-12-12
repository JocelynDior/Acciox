// src/components/layout/PageShell.jsx (Phase 7, ONCE)
// The frame for every inner page: top bar, a back button and title, the page content, the bottom bar and the menu.
//   <PageShell title={t('proposals.title')} backTo="/accountant" companyScoped={false}>...page content...</PageShell>
// backTo      where the back button goes (without it, back goes to the previous screen)
// companyScoped  true = the page needs an active company. With none chosen, a short "choose a company" panel shows instead.
// The content area already has the page gutter, a fluid width (max 70rem) and room for the bottom bar.
import React, { Suspense, lazy, useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useCompanies } from '../../context/CompanyContext'
import { useT } from '../../i18n'
import Background from '../shared/Background'
import Button from '../shared/Button'
import EmptyState from '../shared/EmptyState'
import GradientText from '../shared/GradientText'
import Icon from '../shared/Icon'
import TopBar from './TopBar'
import BottomBar from './BottomBar'
import SideDrawer from './SideDrawer'

// The floating AI button is built in Phase 12. Until that file exists this finds nothing and shows nothing.
const launcherLoaders = import.meta.glob('../ai/AiLauncher.jsx')
const AiLauncher = Object.values(launcherLoaders)[0] ? lazy(Object.values(launcherLoaders)[0]) : null

// Where each role picks a company
const COMPANY_PICKER = { client: '/client/company', admin: '/admin/companies', accountant: '/companies', bookkeeper: '/companies' }

export default function PageShell({ title, backTo, companyScoped = false, children }) {
  const navigate = useNavigate()
  const t = useT()
  const { role, isApproved } = useAuth()
  const { activeCompany, loading: companiesLoading } = useCompanies()
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = useCallback(() => setMenuOpen(false), [])

  const goBack = () => (backTo ? navigate(backTo) : navigate(-1))
  const needsCompany = companyScoped && !companiesLoading && !activeCompany

  return (
    <div style={{ minHeight: 'var(--app-height)', position: 'relative', color: 'var(--fg)' }}>
      <Background />
      <TopBar onMenu={() => setMenuOpen(true)} />

      <main
        style={{
          maxWidth: '70rem',
          margin: '0 auto',
          minWidth: 0,
          padding: `var(--sp-4) calc(var(--page-gutter) + var(--safe-right)) calc(var(--sp-6) + var(--bottom-bar-h) + var(--safe-bottom)) calc(var(--page-gutter) + var(--safe-left))`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', marginBottom: 'var(--sp-4)', minWidth: 0 }}>
          <button
            type="button"
            onClick={goBack}
            aria-label={t('common.back')}
            style={{ background: 'transparent', border: 'none', color: 'var(--fg)', cursor: 'pointer', minWidth: '2.75rem', minHeight: '2.75rem', display: 'grid', placeItems: 'center', flexShrink: 0 }}
          >
            {/* the "next" arrow turned around */}
            <Icon name="chevron-right" style={{ transform: 'scaleX(-1)' }} />
          </button>
          {title && <GradientText as="h1" style={{ minWidth: 0 }}>{title}</GradientText>}
        </div>

        {needsCompany ? (
          <EmptyState title={t('shell.menu_companies')} text={t('shell.menu_no_companies')}>
            <Button onClick={() => navigate(COMPANY_PICKER[role] || '/home')}>{t('shell.menu_companies')}</Button>
          </EmptyState>
        ) : (
          children
        )}
      </main>

      <BottomBar />
      <SideDrawer open={menuOpen} onClose={closeMenu} />
      {AiLauncher && isApproved && (
        <Suspense fallback={null}>
          <AiLauncher />
        </Suspense>
      )}
    </div>
  )
}
