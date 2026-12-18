// src/components/AIIndicator.jsx (Phase 12, REWRITE)
// A small badge that says whether the assistant is ready or busy.
//   <AIIndicator />                 ready
//   <AIIndicator busy />            working
// It only shows what the page tells it (busy), so it never claims the AI is working when nothing is running.
// "processing" is accepted as the old name for "busy". Ready = filled gradient + tick, busy = dashed ring + dots,
// so the two never rely on colour alone.
import React from 'react'
import { useI18n } from '../i18n'

export default function AIIndicator({ busy = false, processing = false, style }) {
  const { t } = useI18n()
  const working = Boolean(busy || processing)

  return (
    <span
      role="status"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 'var(--sp-2)',
        padding: '0.2rem 0.75rem',
        borderRadius: 'var(--radius-pill)',
        fontSize: 'var(--fs-xs)',
        fontWeight: 700,
        whiteSpace: 'nowrap',
        color: 'var(--fg)',
        background: 'var(--surface)',
        border: working ? '1.5px dashed var(--pink)' : '1px solid var(--border-strong)',
        ...style,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: '1.1rem',
          height: '1.1rem',
          borderRadius: 'var(--radius-pill)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '0.7rem',
          background: working ? 'transparent' : 'var(--grad)',
          border: working ? '1.5px solid var(--purple)' : '1px solid transparent',
          color: working ? 'var(--fg)' : '#ffffff',
        }}
      >
        {working ? '…' : '✓'}
      </span>
      {working ? t('ai.indicator_working') : t('ai.indicator_idle')}
    </span>
  )
}
