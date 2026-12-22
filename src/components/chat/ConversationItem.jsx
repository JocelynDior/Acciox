// src/components/chat/ConversationItem.jsx (Phase 17, ONCE)
// One row of the conversation list. Unread shows as a dot plus a number, not colour alone.
//   <ConversationItem conversation={c} active={false} onOpen={(c) => ...} />
import React from 'react'
import { useT } from '../../i18n'
import { ui } from '../../styles/ui'

export default function ConversationItem({ conversation, active = false, onOpen }) {
  const t = useT()
  const { title, kind, lastMessage, unread } = conversation
  return (
    <button type="button" onClick={() => onOpen?.(conversation)} aria-current={active || undefined} style={{ ...ui.card, ...ui.row, width: '100%', textAlign: 'start', cursor: 'pointer', borderColor: active ? 'var(--purple)' : 'var(--border)' }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ display: 'block' }}>{title}</strong>
        {kind === 'company' && <span style={ui.pill}>{t('chat.company_chat')}</span>}
        {lastMessage && <span style={{ ...ui.muted, display: 'block', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{lastMessage.body}</span>}
      </span>
      {unread > 0 && (
        <span style={ui.pill} aria-label={t('chat.unread', { count: unread })}>
          <span aria-hidden="true" style={{ color: 'var(--pink)' }}>● </span>
          {unread}
        </span>
      )}
    </button>
  )
}
