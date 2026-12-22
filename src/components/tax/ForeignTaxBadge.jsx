// src/components/tax/ForeignTaxBadge.jsx (Phase 16, ONCE)
// Flags a transaction that uses another country's tax report.
//   <ForeignTaxBadge country="US" />
import React from 'react'
import { countryName } from '../../config/countries'
import { useI18n } from '../../i18n'
import { ui } from '../../styles/ui'

export default function ForeignTaxBadge({ country }) {
  const { t, lang } = useI18n()
  if (!country) return null
  const name = countryName(country, lang)
  return (
    <span style={{ ...ui.pill, borderColor: 'var(--pink)' }} title={t('tax.foreign_hint', { country: name })}>
      {t('tax.foreign_badge', { country: name })}
    </span>
  )
}
