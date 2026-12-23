// src/pages/Notifications.jsx (Phase 18). The full notification list.
// Its few words are kept here, so the page does not depend on the key names in another word file.
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { apiFetch } from '../api/apiClient'
import { useNotifications } from '../hooks/useNotifications'
import { useI18n } from '../i18n'
import PageShell from '../components/layout/PageShell'
import Button from '../components/shared/Button'
import EmptyState from '../components/shared/EmptyState'
import { SkeletonCard } from '../components/shared/Skeleton'
import { ui } from '../styles/ui'

const WORDS = {
  en: { mark_all: 'Mark all as read', empty: 'No notifications yet.', unread: 'Unread' },
  es: { mark_all: 'Marcar todo como leído', empty: 'Aún no hay notificaciones.', unread: 'Sin leer' },
}

export default function Notifications() {
  const { t, lang } = useI18n()
  const words = WORDS[lang] || WORDS.en
  const navigate = useNavigate()
  const { items, unread, loading, reload } = useNotifications()
  const [busy, setBusy] = useState(false)

  const markRead = async (ids) => {
    try {
      await apiFetch('/api/notifications/read', { method: 'POST', body: { ids } })
      await reload()
    } catch (err) {
      toast.error(err.message)
    }
  }

  const markAll = async () => {
    setBusy(true)
    await markRead(items.filter((n) => !n.read).map((n) => n.id))
    setBusy(false)
  }

  const open = (n) => {
    if (!n.read) markRead([n.id])
    if (n.link?.startsWith('/') && !n.link.startsWith('//')) navigate(n.link) // only pages inside the app
  }

  return (
    <PageShell title={t('shell.notifications')}>
      <div style={{ ...ui.stack, maxWidth: '40rem' }}>
        {unread > 0 && (
          <Button variant="ghost" loading={busy} onClick={markAll}>{words.mark_all}</Button>
        )}
        {loading && items.length === 0 ? (
          <SkeletonCard />
        ) : items.length === 0 ? (
          <EmptyState title={words.empty} />
        ) : (
          items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => open(n)}
              style={{ ...(n.read ? ui.card : ui.cardGrad), textAlign: 'left', cursor: 'pointer', width: '100%', overflowWrap: 'anywhere', font: 'inherit' }}
            >
              <div style={{ fontWeight: n.read ? 500 : 700 }}>{n.title}</div>
              {n.body && <div style={ui.muted}>{n.body}</div>}
              <div style={{ ...ui.muted, marginTop: 'var(--sp-1)' }}>
                {new Date(n.created_at).toLocaleString(lang)}
                {!n.read && ` · ${words.unread}`}
              </div>
            </button>
          ))
        )}
      </div>
    </PageShell>
  )
}
