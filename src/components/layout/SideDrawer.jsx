// src/components/layout/SideDrawer.jsx (Phase 7, ONCE)
// The menu that slides in from the right when the menu icon is tapped.
// From the top: profile picture, name and role; the Companies section (CompanyMenuList); Settings, Help, Privacy Policy,
// Terms of Service, More info and Log out; and last the home circles again.
//   <SideDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
// Closes on Escape, on a tap outside, or after choosing anything. The page behind does not scroll while it is open.
import React, { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useI18n } from '../../i18n'
import { ROLE_FEATURES } from '../../config/roleFeatures'
import FeatureIcon from '../shared/FeatureIcon'
import Icon from '../shared/Icon'
import CompanyMenuList from './CompanyMenuList'

// Role names and the heading above the home circles (not in the shell word file, so kept here in both languages)
const WORDS = {
  en: { admin: 'Admin', accountant: 'Accountant', bookkeeper: 'Bookkeeper', client: 'Client', home: 'Home features' },
  es: { admin: 'Administrador', accountant: 'Contador', bookkeeper: 'Tenedor de libros', client: 'Cliente', home: 'Funciones de inicio' },
}

const CSS = `
@keyframes acciox-drawer-in { from { transform: translateX(100%); } to { transform: none; } }
@keyframes acciox-veil-in { from { opacity: 0; } to { opacity: 1; } }
.acciox-drawer { animation: acciox-drawer-in 0.22s ease-out; }
.acciox-veil { animation: acciox-veil-in 0.2s ease-out; }
@media (prefers-reduced-motion: reduce) { .acciox-drawer, .acciox-veil { animation: none; } }
`

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export const menuRowStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.85rem',
  width: '100%',
  minHeight: '2.9rem',
  padding: '0.45rem 1.1rem',
  background: 'none',
  border: 'none',
  borderRadius: 0,
  cursor: 'pointer',
  color: 'var(--fg)',
  textAlign: 'start',
  fontSize: 'var(--fs-md)',
  minWidth: 0,
}
export const menuTextStyle = { minWidth: 0, flex: 1, overflowWrap: 'anywhere', lineHeight: 1.25 }

function Avatar({ profile, size = '3.5rem' }) {
  const initial = (profile?.name || '?').trim().charAt(0).toUpperCase()
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '50%',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--surface-2)',
        border: '1px solid var(--border-strong)',
        boxSizing: 'border-box',
      }}
    >
      {profile?.avatar_url ? (
        <img src={profile.avatar_url} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      ) : (
        <span style={{ fontFamily: 'var(--font-brand)', fontSize: '1.7rem', lineHeight: 1 }}>{initial}</span>
      )}
    </span>
  )
}

export default function SideDrawer({ open, onClose }) {
  const navigate = useNavigate()
  const { t, lang } = useI18n()
  const { profile, role, isApproved, signOut } = useAuth()
  const panel = useRef(null)
  const closeBtn = useRef(null)
  const words = WORDS[lang] || WORDS.en

  useEffect(() => {
    if (!open) return undefined
    const before = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeBtn.current?.focus()

    const onKey = (e) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (e.key !== 'Tab' || !panel.current) return
      const items = [...panel.current.querySelectorAll(FOCUSABLE)]
      if (items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
      if (before && typeof before.focus === 'function') before.focus()
    }
  }, [open, onClose])

  if (!open) return null

  const go = (route) => {
    onClose()
    navigate(route)
  }
  const handleLogout = async () => {
    onClose()
    await signOut()
    navigate('/login')
  }

  const circles = (ROLE_FEATURES[role]?.circles || []).map((c) => ({
    ...c,
    locked: Boolean(c.locked) && !isApproved && role !== 'admin',
  }))

  const plain = (icon, label, route) => (
    <li key={route}>
      <button type="button" onClick={() => go(route)} style={menuRowStyle}>
        <Icon name={icon} size="1.5rem" style={{ marginInline: '0.3rem' }} />
        <span style={menuTextStyle}>{label}</span>
      </button>
    </li>
  )

  const list = { listStyle: 'none', margin: 0, padding: 0 }
  const divider = { height: 1, background: 'var(--border)', margin: '0.5rem 0' }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 300 }}>
      <style>{CSS}</style>
      <div className="acciox-veil" onClick={onClose} aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'var(--overlay)' }} />
      <aside
        ref={panel}
        className="acciox-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={t('shell.menu')}
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          insetInlineEnd: 0,
          width: 'min(21rem, 88vw)',
          background: 'var(--bg)',
          color: 'var(--fg)',
          borderInlineStart: '1px solid var(--border-strong)',
          display: 'flex',
          flexDirection: 'column',
          paddingTop: 'var(--safe-top)',
          paddingBottom: 'var(--safe-bottom)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '1rem 0.6rem 1rem 1.1rem', borderBottom: '1px solid var(--border)' }}>
          <Avatar profile={profile} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 'var(--fs-lg)', lineHeight: 1.2, overflowWrap: 'anywhere' }}>{profile?.name || ''}</div>
            {role && <div style={{ color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)', marginTop: '0.15rem' }}>{words[role] || role}</div>}
          </div>
          <button
            ref={closeBtn}
            type="button"
            onClick={onClose}
            aria-label={t('shell.close_menu')}
            style={{ width: '2.75rem', height: '2.75rem', flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg)', padding: 0 }}
          >
            <Icon name="close" size="1.4rem" />
          </button>
        </div>

        <nav style={{ overflowY: 'auto', flex: 1, minHeight: 0, padding: '0.5rem 0' }}>
          <CompanyMenuList onNavigate={go} />
          <div style={divider} />

          <ul style={list}>
            {plain('shield', t('shell.menu_settings'), '/settings')}
            {plain('info', t('shell.menu_help'), '/help')}
            {plain('lock', t('shell.menu_privacy'), '/privacy')}
            {plain('copy', t('shell.menu_terms'), '/terms')}
            {plain('more', t('shell.menu_more_info'), '/more-info')}
            <li>
              <button type="button" onClick={handleLogout} style={menuRowStyle}>
                <Icon name="logout" size="1.5rem" style={{ marginInline: '0.3rem' }} />
                <span style={menuTextStyle}>{t('shell.menu_log_out')}</span>
              </button>
            </li>
          </ul>

          {circles.length > 0 && (
            <>
              <div style={divider} />
              <h2 style={{ margin: 0, padding: '0.6rem 1.1rem 0.35rem', fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--fg-muted)' }}>
                {words.home}
              </h2>
              <ul style={list}>
                {circles.map((c) => (
                  <li key={c.page + c.route}>
                    <button
                      type="button"
                      onClick={() => go(c.locked ? '/pending-approval' : c.route)}
                      style={{ ...menuRowStyle, opacity: c.locked ? 0.6 : 1 }}
                    >
                      <FeatureIcon name={c.icon} size="2.1rem" />
                      <span style={menuTextStyle}>{t(`shell.f_${c.page}`)}</span>
                      {c.locked && <Icon name="lock" size="1rem" title={t('shell.locked')} />}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </nav>
      </aside>
    </div>
  )
}
