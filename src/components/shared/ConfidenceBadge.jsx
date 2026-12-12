// src/components/shared/ConfidenceBadge.jsx (Phase 6, ONCE)
// How sure the AI says it is, as a small pill. 0 to 100.
//   >= 85  High      filled with the pink-to-purple gradient
//   60-84  Medium    purple outline
//   < 60   Low       dashed pink outline
// The level is always written as a word next to the percentage, and the three looks differ in shape, so it never relies on colour alone.
// The percentage is an estimate. It never replaces a human approval.
//   <ConfidenceBadge value={87} />
import React from 'react'
import { useI18n } from '../../i18n'

const WORDS = {
  en: { high: 'High', medium: 'Medium', low: 'Low', label: 'AI confidence' },
  es: { high: 'Alta', medium: 'Media', low: 'Baja', label: 'Confianza de la IA' },
}

export const confidenceLevel = (value) => (value >= 85 ? 'high' : value >= 60 ? 'medium' : 'low')

const LOOK = {
  high: { background: 'var(--grad)', color: '#ffffff', border: '1px solid transparent' },
  medium: { background: 'transparent', color: 'var(--fg)', border: '1.5px solid var(--purple)' },
  low: { background: 'transparent', color: 'var(--fg)', border: '1.5px dashed var(--pink)' },
}

export default function ConfidenceBadge({ value, style }) {
  const { lang } = useI18n()
  const words = WORDS[lang] || WORDS.en
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  const pct = Math.max(0, Math.min(100, Math.round(n)))
  const level = confidenceLevel(pct)

  return (
    <span
      title={`${words.label}: ${pct}%`}
      aria-label={`${words.label}: ${words[level]}, ${pct}%`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 'var(--sp-1)',
        padding: '0.15rem 0.65rem',
        borderRadius: 'var(--radius-pill)',
        fontSize: 'var(--fs-xs)',
        fontWeight: 700,
        whiteSpace: 'nowrap',
        ...LOOK[level],
        ...style,
      }}
    >
      <span aria-hidden="true">{words[level]}</span>
      <span aria-hidden="true">{pct}%</span>
    </span>
  )
}
