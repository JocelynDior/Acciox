// src/components/ai/ChatComposer.jsx (Phase 12, ONCE)
// The box at the bottom of the AI chat: type, press Enter (or Send) to ask, Stop to cancel an answer in progress.
//   <ChatComposer onSend={(text) => ask(text)} onStop={() => controller.abort()} busy={asking}
//                 disabled={false} autoFocus compact={false} showDisclaimer />
//   onSend      called with the trimmed text; the box clears itself afterwards
//   busy        an answer is arriving: Send is replaced by Stop and typing is still allowed
//   disabled    nothing can be sent (for example while the old conversation loads)
//   compact     the small panel version: smaller box, no disclaimer
// Enter sends, Shift+Enter adds a line, and Enter while choosing a character with an input method never sends.
// Text over MAX_MESSAGE_CHARS cannot be sent and says so.
import React, { useState, useRef, useEffect } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import { ui } from '../../styles/ui'
import { MAX_MESSAGE_CHARS } from '../../services/aiClient'

const MAX_ROWS = 6

export default function ChatComposer({ onSend, onStop, busy = false, disabled = false, autoFocus = false, compact = false, showDisclaimer = true, placeholder, style }) {
  const { t } = useI18n()
  const [value, setValue] = useState('')
  const box = useRef(null)

  useEffect(() => {
    if (autoFocus) box.current?.focus()
  }, [autoFocus])

  const trimmed = value.trim()
  const tooLong = value.length > MAX_MESSAGE_CHARS
  const canSend = !disabled && !busy && trimmed.length > 0 && !tooLong
  const rows = Math.min(MAX_ROWS, Math.max(compact ? 1 : 2, value.split('\n').length))

  const send = () => {
    if (!canSend) return
    onSend?.(trimmed)
    setValue('')
  }

  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent?.isComposing) return
    e.preventDefault()
    send()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', ...style }}>
      <div style={{ display: 'flex', gap: 'var(--sp-2)', alignItems: 'flex-end' }}>
        <textarea
          ref={box}
          value={value}
          rows={rows}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder ?? t('ai.placeholder')}
          aria-label={t('ai.placeholder')}
          aria-invalid={tooLong || undefined}
          style={{ ...ui.input, flex: 1, minWidth: 0, resize: 'none', fontFamily: 'inherit', lineHeight: 1.4 }}
        />
        {busy ? (
          <Button variant="danger" onClick={onStop} aria-label={t('ai.stop')}>
            <span aria-hidden="true">■ </span>
            {t('ai.stop')}
          </Button>
        ) : (
          <Button onClick={send} disabled={!canSend} aria-label={t('ai.send')}>
            {t('ai.send')}
          </Button>
        )}
      </div>

      {tooLong && (
        <div role="alert" style={{ fontSize: 'var(--fs-sm)' }}>
          <span aria-hidden="true">! </span>
          {t('ai.too_long', { max: MAX_MESSAGE_CHARS })}
        </div>
      )}
      {showDisclaimer && !compact && <small style={{ color: 'var(--fg-subtle)' }}>{t('ai.disclaimer')}</small>}
    </div>
  )
}
