// src/pages/Settings.jsx (Phase 18). Appearance, language, session and account.
import React from 'react'
import { useT } from '../i18n'
import PageShell from '../components/layout/PageShell'
import AppearanceSection from '../components/settings/AppearanceSection'
import LanguageSection from '../components/settings/LanguageSection'
import SessionSection from '../components/settings/SessionSection'
import AccountSection from '../components/settings/AccountSection'
import { ui } from '../styles/ui'

export default function Settings() {
  const t = useT()
  return (
    <PageShell title={t('settings.title')}>
      <div style={{ ...ui.stack, gap: 'var(--sp-4)', maxWidth: '40rem' }}>
        <AppearanceSection />
        <LanguageSection />
        <SessionSection />
        <AccountSection />
      </div>
    </PageShell>
  )
}
