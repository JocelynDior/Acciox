// src/components/settings/AppearanceSection.jsx (Phase 18). Default / Light / Dark.
import React from 'react'
import toast from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { THEME_CHOICES, useTheme } from '../../context/ThemeContext'
import { useT } from '../../i18n'
import Button from '../shared/Button'
import Card from '../shared/Card'
import { ui } from '../../styles/ui'

export default function AppearanceSection() {
  const t = useT()
  const { theme, setTheme } = useTheme()

  const choose = async (choice) => {
    setTheme(choice) // changes at once
    try {
      await apiFetch('/api/profile', { method: 'PATCH', body: { preferred_theme: choice } })
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <Card as="section" padding="lg" style={ui.stack}>
      <h2 style={ui.subheading}>{t('settings.appearance')}</h2>
      <div style={{ ...ui.row, flexWrap: 'wrap' }}>
        {THEME_CHOICES.map((c) => (
          <Button key={c} variant={theme === c ? 'primary' : 'ghost'} aria-pressed={theme === c} onClick={() => choose(c)}>
            {t(`settings.theme_${c}`)}
          </Button>
        ))}
      </div>
      <div style={ui.muted}>{t('settings.theme_hint')}</div>
    </Card>
  )
}
