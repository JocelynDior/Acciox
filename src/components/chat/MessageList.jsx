// src/components/chat/MessageList.jsx (Phase 17, ONCE)
// Messages oldest first, with a line between days. New messages scroll into view.
//   <MessageList messages={messages} meId={user.id} group={false} onOlder={fn} />
// Message: { id, sender_id, senderName, body, created_at }. Leave out onOlder when there is nothing older.
import React, { useEffect, useRef } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import { ui } from '../../styles/ui'

export default function MessageList({ messages = [], meId, group = false, onOlder }) {
  const { t, lang } = useI18n()
  const end = useRef(null)
  const lastId = messages[messages.length - 1]?.id
  // only a new last message scrolls, so loading older ones keeps your place
  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [lastId])

  const dayName = (date) => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    if (date.toDateString() === new Date().toDateString()) return t('chat.today')
    if (date.toDateString() === yesterday.toDateString()) return t('chat.yesterday')
    return new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(date)
  }
  const time = new Intl.DateTimeFormat(lang, { timeStyle: 'short' })
  let previousDay = ''

  return (
    <div role="log" style={ui.stack}>
      {onOlder && <Button variant="ghost" onClick={onOlder}>{t('chat.load_older')}</Button>}
      {messages.map((m) => {
        const date = new Date(m.created_at)
        const newDay = date.toDateString() !== previousDay
        previousDay = date.toDateString()
        const mine = m.sender_id === meId
        return (
          <React.Fragment key={m.id}>
            {newDay && <div style={{ ...ui.muted, textAlign: 'center' }}>{dayName(date)}</div>}
            <div style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '85%', ...ui.card, padding: 'var(--sp-2) var(--sp-3)', borderColor: mine ? 'var(--purple)' : 'var(--border)' }}>
              {group && !mine && <strong style={{ display: 'block' }}>{m.senderName ?? '?'}</strong>}
              <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.body}</span>
              <div style={{ ...ui.muted, textAlign: 'end' }}>{time.format(date)}</div>
            </div>
          </React.Fragment>
        )
      })}
      <div ref={end} />
    </div>
  )
}
