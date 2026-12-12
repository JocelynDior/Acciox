// src/components/shared/PlaceholderPage.jsx (Phase 6, ONCE)
// Shown for a page that is not built yet. App.jsx uses it automatically, so no stub files are ever needed.
//   <PlaceholderPage name="admin/UserManagement" phase={10} />      -> "Coming in Phase 10"
// It disappears by itself the moment the real page file is added to src/pages.
import React from 'react'
import Card from './Card'
import GradientText from './GradientText'
import { ui } from '../../styles/ui'
import { useT } from '../../i18n'

export default function PlaceholderPage({ name, phase }) {
  const t = useT()
  return (
    <main style={{ ...ui.page, display: 'flex', justifyContent: 'center' }}>
      <Card gradient padding="lg" style={{ width: '100%', maxWidth: '32rem', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
        <GradientText as="h1">{t('common.coming_in_phase', { phase })}</GradientText>
        <p style={{ ...ui.muted, margin: 0, overflowWrap: 'anywhere' }}>{name}</p>
      </Card>
    </main>
  )
}
