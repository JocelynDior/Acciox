// src/components/layout/DashboardShell.jsx (Phase 7, ONCE)
// The frame every home screen shares: top bar, the home circles for the signed-in role, live panels under them,
// the fixed bottom bar and the slide-out menu.
//   <DashboardShell>{/* live panels shown under the circles */}</DashboardShell>
// The circles come from config/roleFeatures.js by role, so a dashboard page only supplies its panels as children.
import React, { Suspense, lazy, useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useT } from '../../i18n'
import { ROLE_FEATURES } from '../../config/roleFeatures'
import Background from '../shared/Background'
import { SkeletonCard } from '../shared/Skeleton'
import TopBar from './TopBar'
import FeatureGrid from './FeatureGrid'
import BottomBar from './BottomBar'
import SideDrawer from './SideDrawer'

// The floating AI button is built in Phase 12. Until that file exists this finds nothing and shows nothing.
const launcherLoaders = import.meta.glob('../ai/AiLauncher.jsx')
const AiLauncher = Object.values(launcherLoaders)[0] ? lazy(Object.values(launcherLoaders)[0]) : null

export default function DashboardShell({ children }) {
  const navigate = useNavigate()
  const t = useT()
  const { role, isApproved, loading } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = useCallback(() => setMenuOpen(false), [])

  const circles = ROLE_FEATURES[role]?.circles || []
  const items = circles.map((c) => {
    const locked = Boolean(c.locked) && !isApproved && role !== 'admin'
    return {
      key: c.page + c.route,
      icon: c.icon,
      label: t(`shell.f_${c.page}`),
      locked,
      onOpen: () => navigate(locked ? '/pending-approval' : c.route),
    }
  })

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
        {loading ? (
          <SkeletonCard lines={4} />
        ) : (
          <>
            <div style={{ maxWidth: '40rem', margin: '0 auto' }}>
              <FeatureGrid items={items} />
            </div>
            {children && <div style={{ marginTop: 'var(--sp-5)' }}>{children}</div>}
          </>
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
