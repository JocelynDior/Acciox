// src/components/companies/CompanyHubHeader.jsx (Phase 11, ONCE)
// The block at the top of a company workspace: logo, name, tax country and when the plug-ins last synced.
//   <CompanyHubHeader company={company} lastSyncAt={iso | null}>
//     <Button variant="ghost">Connections</Button>   // optional: buttons shown on the right
//   </CompanyHubHeader>
// company = { id, name, logo_url, tax_country }. A missing logo shows the first letter of the name.
import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import { countryName } from '../../config/countries'
import Card from '../shared/Card'
import { ui } from '../../styles/ui'

const LOGO = '3.5rem'

export default function CompanyHubHeader({ company, lastSyncAt = null, children }) {
  const { t, lang } = useI18n()
  const [logoFailed, setLogoFailed] = useState(false)
  if (!company) return null

  const showLogo = Boolean(company.logo_url) && !logoFailed
  const country = company.tax_country ? countryName(company.tax_country, lang) : ''
  const lastSync = lastSyncAt
    ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(lastSyncAt))
    : null

  return (
    <Card gradient padding="md" as="section" style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-4)', flexWrap: 'wrap' }}>
      {showLogo ? (
        <img
          src={company.logo_url}
          alt=""
          onError={() => setLogoFailed(true)}
          style={{ width: LOGO, height: LOGO, borderRadius: 'var(--radius-md)', objectFit: 'cover', flexShrink: 0 }}
        />
      ) : (
        <span
          aria-hidden="true"
          style={{
            width: LOGO,
            height: LOGO,
            borderRadius: '50%',
            background: 'var(--tile)',
            color: 'var(--glyph)',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 700,
            fontSize: '1.4rem',
            flexShrink: 0,
          }}
        >
          {(company.name || '?').trim().charAt(0).toUpperCase()}
        </span>
      )}

      <div style={{ flex: '1 1 12rem', minWidth: 0 }}>
        <h2 style={{ ...ui.subheading, margin: 0, overflowWrap: 'anywhere' }}>{company.name}</h2>
        {country && <div style={ui.muted}>{t('connectors.hub_tax_country', { country })}</div>}
        <div style={ui.muted}>{lastSync ? t('connectors.last_sync', { date: lastSync }) : t('connectors.hub_never_synced')}</div>
      </div>

      {children && <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>{children}</div>}
    </Card>
  )
}
