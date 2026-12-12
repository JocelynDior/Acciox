// src/components/layout/BottomBar.jsx (Phase 7, ONCE)
// The fixed bar at the bottom of every screen: Home, Messages, Settings, Profile (same for every role).
// Home goes to /home, which sends each role to its own dashboard. Messages shows the unread count.
// While it is on screen it sets --bottom-bar-h, which the shells use to keep the last line of a page clear of it.
//   <BottomBar />
import React, { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useUnreadMessages } from '../../hooks/useUnreadMessages'
import { useT } from '../../i18n'
import { BOTTOM_BAR } from '../../config/roleFeatures'
import { ROLE_HOME } from '../../../shared/roles'
import Icon from '../shared/Icon'

const BAR_HEIGHT = '3.75rem'

export default function BottomBar() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const t = useT()
  const { role, isApproved } = useAuth()
  const { unread } = useUnreadMessages()

  useEffect(() => {
    document.documentElement.style.setProperty('--bottom-bar-h', BAR_HEIGHT)
    return () => document.documentElement.style.setProperty('--bottom-bar-h', '0px')
  }, [])

  const label = {
    home: t('shell.bar_home'),
    messages: t('shell.bar_messages'),
    settings: t('shell.bar_settings'),
    profile: t('shell.bar_profile'),
  }

  return (
    <nav
      aria-label={t('shell.menu')}
      style={{
        position: 'fixed',
        insetInline: 0,
        bottom: 0,
        zIndex: 90,
        background: 'var(--bg)',
        borderTop: '1px solid var(--border)',
        padding: '0 var(--safe-right) var(--safe-bottom) var(--safe-left)',
      }}
    >
      <div style={{ height: BAR_HEIGHT, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        {BOTTOM_BAR.map((item) => {
          const locked = Boolean(item.locked) && !isApproved && role !== 'admin'
          // Home counts as "here" on the role's own dashboard; the others on their own route
          const active = item.page === 'home' ? pathname === (ROLE_HOME[role] || '/home') || pathname === '/home' : pathname === item.route
          const badge = item.page === 'messages' && !locked ? unread : 0
          return (
            <button
              key={item.page}
              type="button"
              onClick={() => navigate(locked ? '/pending-approval' : item.route)}
              aria-current={active ? 'page' : undefined}
              aria-label={badge ? `${label[item.page]}, ${badge}` : label[item.page]}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.2rem',
                minWidth: 0,
                background: 'none',
                border: 'none',
                borderRadius: 0,
                cursor: 'pointer',
                padding: '0.25rem 0.15rem',
                color: active ? 'var(--fg)' : 'var(--fg-muted)',
                opacity: locked ? 0.55 : 1,
              }}
            >
              <span style={{ position: 'relative', display: 'inline-flex' }}>
                <Icon set="features" name={item.icon} size="1.55rem" />
                {locked && <Icon name="lock" size="0.7rem" style={{ position: 'absolute', insetInlineEnd: '-0.4rem', bottom: '-0.15rem' }} />}
                {badge > 0 && (
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      top: '-0.45rem',
                      insetInlineEnd: '-0.75rem',
                      minWidth: '1.1rem',
                      height: '1.1rem',
                      padding: '0 0.28rem',
                      borderRadius: 'var(--radius-pill)',
                      background: 'var(--grad)',
                      color: '#ffffff',
                      fontSize: '0.65rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: '2px solid var(--bg)',
                      boxSizing: 'content-box',
                    }}
                  >
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </span>
              <span
                style={{
                  maxWidth: '100%',
                  fontSize: 'var(--fs-xs)',
                  fontWeight: active ? 700 : 400,
                  lineHeight: 1.15,
                  textAlign: 'center',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {label[item.page]}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
