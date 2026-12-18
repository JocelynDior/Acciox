// src/components/ai/AiLauncher.jsx (Phase 12, ONCE)
// The floating "Ask Acciox" button on every screen. Opens a small panel with the same chat as the /ai page.
// The shells mount it (PageShell, DashboardShell). No props.
// It sends the screen the person is on and their active company with every question, so answers fit what they are looking at.
// It shows nothing when signed out and nothing on the /ai page itself (that page already is the chat).
import React, { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useCompanies } from '../../context/CompanyContext'
import { useI18n } from '../../i18n'
import ChatBubble from './ChatBubble'
import ChatComposer from './ChatComposer'
import AIIndicator from '../AIIndicator'
import useAiChat from '../../hooks/useAiChat'

export default function AiLauncher() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user, role } = useAuth()
  const { activeCompany } = useCompanies()
  const [open, setOpen] = useState(false)
  const chat = useAiChat({ route: pathname, companyId: activeCompany?.id, enabled: open })
  const scroller = useRef(null)
  const opener = useRef(null)

  useEffect(() => {
    const box = scroller.current
    if (box) box.scrollTop = box.scrollHeight
  }, [chat.messages, open])

  // Escape closes the panel and puts focus back on the button
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        opener.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  // going to another screen closes the panel
  useEffect(() => setOpen(false), [pathname])

  if (!user || pathname === '/ai' || pathname.startsWith('/ai/')) return null

  const place = { position: 'fixed', right: 'calc(var(--sp-4) + var(--safe-right))', bottom: 'calc(var(--bottom-bar-h) + var(--safe-bottom) + var(--sp-4))', zIndex: 60 }

  return (
    <>
      {open && (
        <section
          role="dialog"
          aria-label={t('ai.launcher_title')}
          style={{
            ...place,
            bottom: 'calc(var(--bottom-bar-h) + var(--safe-bottom) + var(--sp-4) + 3.5rem)',
            width: 'min(24rem, calc(100vw - 2rem))',
            height: 'min(34rem, calc(var(--app-height) - var(--bottom-bar-h) - 9rem))',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--sp-2)',
            padding: 'var(--sp-3)',
            background: 'var(--surface)',
            color: 'var(--fg)',
            border: '1px solid var(--border-strong)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: '0 12px 32px rgba(0,0,0,0.35)',
          }}
        >
          <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-2)' }}>
            <strong>{t('ai.launcher_title')}</strong>
            <AIIndicator busy={chat.busy} />
          </header>

          <div ref={scroller} role="log" aria-live="polite" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
            {chat.loadingHistory && <span style={{ color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)' }}>{t('ai.loading_history')}</span>}
            {!chat.loadingHistory && chat.messages.length === 0 && <span style={{ color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)' }}>{t('ai.intro_text')}</span>}
            {chat.messages.map((m) => (
              <ChatBubble
                key={m.id}
                from={m.from}
                text={m.text || (m.stopped ? t('ai.stopped') : '')}
                streaming={m.streaming}
                tools={m.tools}
                proposals={m.proposals}
                canReview={role !== 'client'}
                error={m.error}
                onRetry={m.error ? () => chat.retry(m.id) : undefined}
              />
            ))}
          </div>

          <ChatComposer compact onSend={chat.send} onStop={chat.stop} busy={chat.busy} disabled={chat.loadingHistory} autoFocus />

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <button
              type="button"
              onClick={() => navigate('/ai')}
              style={{ background: 'transparent', border: 'none', color: 'var(--purple)', fontWeight: 700, cursor: 'pointer', fontSize: 'var(--fs-sm)', padding: '0.4rem 0' }}
            >
              {t('ai.launcher_open_full')}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                opener.current?.focus()
              }}
              style={{ background: 'transparent', border: 'none', color: 'var(--fg-muted)', cursor: 'pointer', fontSize: 'var(--fs-sm)', padding: '0.4rem 0' }}
            >
              {t('ai.launcher_close')}
            </button>
          </div>
        </section>
      )}

      <button
        ref={opener}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? t('ai.launcher_close') : t('ai.launcher_open')}
        style={{
          ...place,
          minHeight: '3rem',
          padding: '0 var(--sp-4)',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 'var(--sp-2)',
          borderRadius: 'var(--radius-pill)',
          border: '1px solid transparent',
          background: 'var(--grad)',
          color: '#ffffff',
          fontWeight: 700,
          fontSize: 'var(--fs-sm)',
          cursor: 'pointer',
          boxShadow: '0 6px 18px rgba(0,0,0,0.35)',
        }}
      >
        <span aria-hidden="true">✦</span>
        {open ? t('ai.launcher_close') : t('ai.launcher_open')}
      </button>
    </>
  )
}
