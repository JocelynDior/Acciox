// src/components/layout/NotificationBell.jsx (Phase 7, ONCE)
// The bell at the left of the top bar, with a count badge when there are unread notifications.
// Tapping it opens the Notifications screen (/notifications, built in Phase 18).
//   <NotificationBell />
import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useNotifications } from '../../hooks/useNotifications'
import { useT } from '../../i18n'
import Icon from '../shared/Icon'

export default function NotificationBell() {
  const navigate = useNavigate()
  const t = useT()
  const { unread } = useNotifications()
  const label = unread ? `${t('shell.notifications')}, ${unread}` : t('shell.notifications')

  return (
    <button
      type="button"
      onClick={() => navigate('/notifications')}
      aria-label={label}
      style={{ position: 'relative', width: '2.75rem', height: '2.75rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg)', padding: 0 }}
    >
      <Icon name="bell" size="1.5rem" />
      {unread > 0 && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '0.15rem',
            insetInlineEnd: '0.05rem',
            minWidth: '1.15rem',
            height: '1.15rem',
            padding: '0 0.28rem',
            borderRadius: 'var(--radius-pill)',
            background: 'var(--grad)',
            color: '#ffffff',
            fontSize: '0.68rem',
            fontWeight: 800,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid var(--bg)',
            boxSizing: 'content-box',
          }}
        >
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </button>
  )
}
