// src/components/settings/LanguageSection.jsx (Phase 18). English / Español.
import React from 'react'
import toast from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import Card from '../shared/Card'
import { ui } from '../../styles/ui'

export default function LanguageSection() {
  const { t, lang, setLang, languages } = useI18n()

  const choose = async (code) => {
    setLang(code)
    try {
      await apiFetch('/api/profile', { method: 'PATCH', body: { preferred_language: code } })
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <Card as="section" padding="lg" style={ui.stack}>
      <h2 style={ui.subheading}>{t('settings.language')}</h2>
      <div style={{ ...ui.row, flexWrap: 'wrap' }}>
        {languages.map((l) => (
          <Button key={l.code} lang={l.htmlLang} variant={lang === l.code ? 'primary' : 'ghost'} aria-pressed={lang === l.code} onClick={() => choose(l.code)}>
            {l.name}
          </Button>
        ))}
      </div>
    </Card>
  )
}
