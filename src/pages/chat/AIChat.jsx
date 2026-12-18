// src/pages/chat/AIChat.jsx (Phase 12, REWRITE)
// The full-page chat with the assistant. /ai, open to every signed-in account.
// Talks to POST /api/ai/chat through useAiChat. Shows which tools the assistant used and any suggestions it sent for review.
// A pending account can still chat, but the assistant only answers questions about using Acciox (the server enforces it).
import React, { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useCompanies } from '../../context/CompanyContext'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import ChatBubble from '../../components/ai/ChatBubble'
import ChatComposer from '../../components/ai/ChatComposer'
import AIIndicator from '../../components/AIIndicator'
import Card from '../../components/shared/Card'
import Skeleton from '../../components/shared/Skeleton'
import useAiChat from '../../hooks/useAiChat'
import { ui } from '../../styles/ui'

export default function AIChat() {
  const { t } = useI18n()
  const { role, isApproved } = useAuth()
  const { activeCompany } = useCompanies()
  const { pathname } = useLocation()
  const chat = useAiChat({ route: pathname, companyId: activeCompany?.id })
  const scroller = useRef(null)

  // keep the newest words in view
  useEffect(() => {
    const box = scroller.current
    if (box) box.scrollTop = box.scrollHeight
  }, [chat.messages])

  const suggestions = isApproved ? ['suggest_app', 'suggest_calc', 'suggest_company'] : ['suggest_app']
  const empty = chat.messages.length === 0

  return (
    <PageShell title={t('ai.title')}>
      <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
          <span style={{ color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)' }}>{t('ai.subtitle')}</span>
          <AIIndicator busy={chat.busy} />
        </div>

        <div
          ref={scroller}
          role="log"
          aria-live="polite"
          aria-busy={chat.busy || undefined}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', minHeight: '40vh', maxHeight: 'calc(var(--app-height) - 21rem)', overflowY: 'auto', paddingRight: 'var(--sp-1)' }}
        >
          {chat.loadingHistory && (
            <div aria-label={t('ai.loading_history')}>
              <Skeleton style={{ height: '3rem', marginBottom: 'var(--sp-2)' }} />
              <Skeleton style={{ height: '3rem', width: '70%' }} />
            </div>
          )}

          {!chat.loadingHistory && empty && (
            <div style={{ margin: 'auto', textAlign: 'center', maxWidth: '32rem', display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: 'var(--fs-xl)' }}>{t('ai.intro_title')}</h2>
              <p style={{ margin: 0, color: 'var(--fg-muted)' }}>{isApproved ? t('ai.intro_text') : t('ai.intro_pending_text')}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-2)', justifyContent: 'center' }}>
                {suggestions.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => chat.send(t(`ai.${key}`))}
                    disabled={chat.busy}
                    style={{ ...ui.buttonGhost, border: '1.5px solid var(--purple)', borderRadius: 'var(--radius-pill)', padding: '0.4rem 0.9rem', fontSize: 'var(--fs-sm)', cursor: 'pointer', color: 'var(--fg)', background: 'transparent' }}
                  >
                    {t(`ai.${key}`)}
                  </button>
                ))}
              </div>
            </div>
          )}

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

        <ChatComposer onSend={chat.send} onStop={chat.stop} busy={chat.busy} disabled={chat.loadingHistory} autoFocus />
      </Card>
    </PageShell>
  )
}
