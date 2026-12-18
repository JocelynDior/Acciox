// src/components/ai/ChatBubble.jsx (Phase 12, ONCE)
// One message in the AI chat.
//   <ChatBubble from="me" text="..." />
//   <ChatBubble from="ai" text={answer} streaming={busy} tools={[...]} proposals={[...]} error={null}
//               canReview onRetry={() => ...} />
//   from        'me' (right, gradient) or 'ai' (left, plain surface)
//   streaming   true while the answer is still arriving: shows "Thinking..." until the first words come
//   tools       [{ name, status }]  what the assistant did (see ToolActivity), shown above the words
//   proposals   [{ id, title, kind, confidence }]  suggestions this answer sent for review
//   canReview   show the "Review suggestions" link (admin, accountant, bookkeeper)
//   error       words to show when the answer failed; onRetry shows a "Try again" button
// Text is shown exactly as written (never as HTML), with line breaks kept.
import React from 'react'
import { Link } from 'react-router-dom'
import { useI18n } from '../../i18n'
import ToolActivity from './ToolActivity'

const LOW_CONFIDENCE_BELOW = 60

export default function ChatBubble({ from = 'ai', text = '', streaming = false, tools = [], proposals = [], canReview = true, error = null, onRetry, style }) {
  const { t } = useI18n()
  const mine = from === 'me'
  const hasText = Boolean(text && text.trim())
  const list = Array.isArray(proposals) ? proposals : []
  const low = list.some((p) => Number.isFinite(Number(p.confidence)) && Number(p.confidence) < LOW_CONFIDENCE_BELOW)

  return (
    <div style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', ...style }}>
      <article
        aria-label={mine ? t('ai.you') : t('ai.assistant')}
        style={{
          maxWidth: 'min(42rem, 88%)',
          padding: 'var(--sp-3) var(--sp-4)',
          borderRadius: 'var(--radius-lg)',
          borderBottomRightRadius: mine ? 'var(--radius-sm)' : 'var(--radius-lg)',
          borderBottomLeftRadius: mine ? 'var(--radius-lg)' : 'var(--radius-sm)',
          background: mine ? 'var(--grad)' : 'var(--surface)',
          color: mine ? '#ffffff' : 'var(--fg)',
          border: mine ? '1px solid transparent' : '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--sp-2)',
          fontSize: 'var(--fs-md)',
          overflowWrap: 'anywhere',
        }}
      >
        {!mine && <ToolActivity tools={tools} />}

        {hasText && <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{text}</div>}

        {!mine && streaming && !hasText && !error && (
          <div role="status" style={{ color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)' }}>
            {t('ai.thinking')}
          </div>
        )}

        {!mine && error && (
          <div role="alert" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', alignItems: 'flex-start' }}>
            <span style={{ border: '1.5px dashed var(--pink)', borderRadius: 'var(--radius-sm)', padding: '0.25rem 0.6rem', fontSize: 'var(--fs-sm)' }}>
              <span aria-hidden="true">! </span>
              {error}
            </span>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                style={{ background: 'transparent', color: 'var(--fg)', border: '1.5px solid var(--purple)', borderRadius: 'var(--radius-pill)', padding: '0.25rem 0.9rem', fontSize: 'var(--fs-sm)', cursor: 'pointer' }}
              >
                {t('ai.retry')}
              </button>
            )}
          </div>
        )}

        {!mine && list.length > 0 && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 'var(--sp-2)', display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)', fontSize: 'var(--fs-sm)' }}>
            <strong>{list.length === 1 ? t('ai.proposals_created_one') : t('ai.proposals_created_many', { count: list.length })}</strong>
            <ul style={{ margin: 0, paddingLeft: '1.1rem', color: 'var(--fg-muted)' }}>
              {list.map((p) => (
                <li key={p.id}>
                  {p.title}
                  {Number.isFinite(Number(p.confidence)) && <span> ({t('ai.confidence', { score: Math.round(Number(p.confidence)) })})</span>}
                </li>
              ))}
            </ul>
            {low && (
              <span>
                <span aria-hidden="true">! </span>
                {t('ai.low_confidence')}
              </span>
            )}
            {canReview && (
              <Link to="/proposals" style={{ color: 'var(--purple)', fontWeight: 700 }}>
                {t('ai.view_proposals')}
              </Link>
            )}
          </div>
        )}
      </article>
    </div>
  )
}
