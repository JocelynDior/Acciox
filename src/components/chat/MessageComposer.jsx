// src/components/chat/MessageComposer.jsx (Phase 17, ONCE)
// Enter sends, Shift+Enter makes a new line. The text stays if sending fails.
//   <MessageComposer onSend={async (text) => true} />   onSend returns false when it did not send
import React, { useState } from 'react'
import { useT } from '../../i18n'
import Button from '../shared/Button'
import { ui } from '../../styles/ui'

export default function MessageComposer({ onSend, disabled = false }) {
  const t = useT()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  const send = async () => {
    const body = text.trim()
    if (!body || busy || disabled) return
    setBusy(true)
    try {
      if ((await onSend(body)) !== false) setText('')
    } finally {
      setBusy(false)
    }
  }
  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    e.preventDefault()
    send()
  }

  return (
    <div style={{ ...ui.row, alignItems: 'flex-end' }}>
      <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown} rows={2} maxLength={4000} disabled={disabled} placeholder={t('chat.placeholder')} aria-label={t('chat.placeholder')} style={{ ...ui.input, resize: 'none', flex: 1 }} />
      <Button onClick={send} loading={busy} disabled={disabled || !text.trim()}>{t('chat.send')}</Button>
    </div>
  )
}
