// src/components/dashboard/CompanyCard.jsx (Phase 9, ONCE)
// One company: logo, name and when it was last updated. Used in the dashboard panels and the companies lists.
//   <CompanyCard company={{ id, name, logo_url, last_updated, pendingProposals }} onClick={() => open(company)} />
// pendingProposals (staff dashboard) shows a small badge. Without a logo, the first letter of the name is shown instead.
import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import { ui } from '../../styles/ui'

function Logo({ company }) {
  const [broken, setBroken] = useState(false)
  const initial = (company.name || '?').trim().charAt(0).toUpperCase()
  const box = {
    width: '3rem',
    height: '3rem',
    flexShrink: 0,
    borderRadius: 'var(--radius-md)',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--surface-2)',
    border: '1px solid var(--border-strong)',
    boxSizing: 'border-box',
  }
  return (
    <span aria-hidden="true" style={box}>
      {company.logo_url && !broken ? (
        <img src={company.logo_url} alt="" draggable={false} onError={() => setBroken(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      ) : (
        <span style={{ fontFamily: 'var(--font-brand)', fontSize: '1.6rem', lineHeight: 1 }}>{initial}</span>
      )}
    </span>
  )
}

export default function CompanyCard({ company, onClick, style }) {
  const { t, lang } = useI18n()
  if (!company) return null

  const updated = company.last_updated
    ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(new Date(company.last_updated))
    : null
  const pending = Number(company.pendingProposals) || 0

  const body = (
    <>
      <Logo company={company} />
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: 'block', fontWeight: 700, fontSize: 'var(--fs-md)', overflowWrap: 'anywhere', lineHeight: 1.25 }}>{company.name}</span>
        {updated && <span style={{ ...ui.muted, display: 'block', marginTop: '0.15rem' }}>{t('dashboard.last_updated', { date: updated })}</span>}
      </span>
      {pending > 0 && (
        <span
          title={t('dashboard.pending_proposals', { n: pending })}
          aria-label={t('dashboard.pending_proposals', { n: pending })}
          style={{
            flexShrink: 0,
            minWidth: '1.6rem',
            height: '1.6rem',
            padding: '0 0.45rem',
            borderRadius: 'var(--radius-pill)',
            background: 'var(--grad)',
            color: '#ffffff',
            fontSize: 'var(--fs-xs)',
            fontWeight: 800,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {pending > 99 ? '99+' : pending}
        </span>
      )}
    </>
  )

  const box = { ...ui.card, display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', padding: 'var(--sp-3)', minWidth: 0, width: '100%', textAlign: 'start', color: 'var(--fg)', font: 'inherit', ...style }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} style={{ ...box, cursor: 'pointer' }}>
        {body}
      </button>
    )
  }
  return <div style={box}>{body}</div>
}
