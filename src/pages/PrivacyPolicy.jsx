// src/pages/PrivacyPolicy.jsx (Phase 8, REWRITTEN once)
// Public Privacy Policy page, including what the AI can see. Opens for everyone, signed in or not. The text lives in i18n/ns/legal.js (English + Spanish).
import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useI18n } from '../i18n'
import legal from '../i18n/ns/legal'
import Background from '../components/shared/Background'
import Card from '../components/shared/Card'
import GradientText from '../components/shared/GradientText'
import Icon from '../components/shared/Icon'
import Logo from '../components/shared/Logo'
import { ui } from '../styles/ui'

const linkStyle = { color: 'var(--fg)', fontWeight: 600, textDecoration: 'underline' }

export default function PrivacyPolicy() {
  const navigate = useNavigate()
  const { lang } = useI18n()
  const text = legal[lang] || legal.en

  // Back goes to the screen before if there is one, otherwise to the start page
  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate('/'))

  return (
    <div style={{ minHeight: 'var(--app-height)', position: 'relative', color: 'var(--fg)' }}>
      <Background />
      <main
        style={{
          maxWidth: '48rem',
          margin: '0 auto',
          padding: 'calc(var(--sp-4) + var(--safe-top)) calc(var(--page-gutter) + var(--safe-right)) calc(var(--sp-6) + var(--safe-bottom)) calc(var(--page-gutter) + var(--safe-left))',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--sp-4)' }}>
          <button
            type="button"
            onClick={goBack}
            aria-label={text.back}
            style={{ background: 'transparent', border: 'none', color: 'var(--fg)', cursor: 'pointer', minWidth: '2.75rem', minHeight: '2.75rem', display: 'grid', placeItems: 'center' }}
          >
            <Icon name="chevron-right" style={{ transform: 'scaleX(-1)' }} />
          </button>
          <Logo size="2.25rem" />
        </div>

        <Card gradient padding="lg" as="article" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
          <GradientText as="h1">{text.privacy_title}</GradientText>
          {text.privacy_sections.map((s) => (
            <section key={s.h}>
              <h2 style={{ ...ui.subheading, marginBottom: 'var(--sp-2)' }}>{s.h}</h2>
              <p style={{ margin: 0, lineHeight: 1.6, color: 'var(--fg-muted)' }}>{s.p}</p>
            </section>
          ))}
          <section>
            <h2 style={{ ...ui.subheading, marginBottom: 'var(--sp-2)' }}>{text.contact_label}</h2>
            <p style={{ margin: 0 }}>
              <a href={`mailto:${text.contact_email}`} style={linkStyle}>
                {text.contact_email}
              </a>
            </p>
          </section>
          <p style={{ ...ui.muted, margin: 0 }}>{text.last_updated}</p>
          <nav style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-4)', ...ui.muted }}>
            <Link to="/terms" style={linkStyle}>{text.nav_terms}</Link>
            <Link to="/more-info" style={linkStyle}>{text.nav_more}</Link>
          </nav>
        </Card>
      </main>
    </div>
  )
}
