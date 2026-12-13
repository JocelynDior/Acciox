// src/components/auth/AuthLayout.jsx (Phase 8, ONCE)
// The frame for every screen before sign-in: a centred card with the logo, a heading, the form and a footer line.
// No top bar, because nobody is signed in yet. A small corner control switches language and Light/Dark.
//   <AuthLayout title={t('auth.login_title')} subtitle={t('auth.login_subtitle')} footer={<Link to="/register">...</Link>}>
//     ...form...
//   </AuthLayout>
import React from 'react'
import { useTheme } from '../../context/ThemeContext'
import { useI18n } from '../../i18n'
import { LANGUAGES } from '../../i18n/languages'
import Background from '../shared/Background'
import Card from '../shared/Card'
import GradientText from '../shared/GradientText'
import Icon from '../shared/Icon'
import Logo from '../shared/Logo'
import { ui } from '../../styles/ui'

export default function AuthLayout({ title, subtitle, footer, children, maxWidth = '26rem' }) {
  const { t, lang, setLang } = useI18n()
  const { resolved, setTheme } = useTheme()
  const dark = resolved === 'dark'

  return (
    <div
      style={{
        minHeight: 'var(--app-height)',
        position: 'relative',
        color: 'var(--fg)',
        display: 'flex',
        flexDirection: 'column',
        padding: 'var(--safe-top) calc(var(--page-gutter) + var(--safe-right)) var(--safe-bottom) calc(var(--page-gutter) + var(--safe-left))',
      }}
    >
      <Background />

      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 'var(--sp-2)', minHeight: '3.5rem' }}>
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value)}
          aria-label={t('auth.language')}
          style={{ ...ui.input, width: 'auto', minHeight: '2.75rem', padding: '0 var(--sp-3)' }}
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setTheme(dark ? 'light' : 'dark')}
          aria-label={t('auth.toggle_theme')}
          style={{ width: '2.75rem', height: '2.75rem', display: 'grid', placeItems: 'center', background: 'transparent', border: 'none', color: 'var(--fg)', cursor: 'pointer' }}
        >
          <Icon name={dark ? 'sun' : 'moon'} size="1.5rem" />
        </button>
      </div>

      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'var(--sp-4) 0 var(--sp-6)' }}>
        <Card gradient padding="lg" style={{ width: '100%', maxWidth, display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Logo size="3rem" animate />
          </div>
          <div style={{ textAlign: 'center' }}>
            {title && <GradientText as="h1">{title}</GradientText>}
            {subtitle && <p style={{ ...ui.muted, margin: 'var(--sp-2) 0 0' }}>{subtitle}</p>}
          </div>
          {children}
          {footer && <div style={{ ...ui.muted, textAlign: 'center' }}>{footer}</div>}
        </Card>
      </main>
    </div>
  )
}
