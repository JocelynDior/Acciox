// src/components/shared/EmptyState.jsx (Phase 6, ONCE)
// The friendly "nothing here yet" panel. Say what is missing and what the person can do about it.
//   <EmptyState icon="proposals" title="Nothing to review" text="New AI proposals will show up here." />
//   <EmptyState title="No companies yet" text="Import one to get started."><Button>Import company</Button></EmptyState>
// icon is a home-circle name (FEATURE_ICONS). Anything placed inside the tags appears under the text (usually a Button).
import React from 'react'
import FeatureIcon from './FeatureIcon'
import { ui } from '../../styles/ui'

export default function EmptyState({ icon, title, text, children, style }) {
  return (
    <div
      style={{
        ...ui.card,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 'var(--sp-3)',
        padding: 'var(--sp-6) var(--sp-4)',
        ...style,
      }}
    >
      {icon && <FeatureIcon name={icon} size="clamp(4rem, 20vw, 5.5rem)" />}
      {title && <h3 style={{ ...ui.subheading, textAlign: 'center' }}>{title}</h3>}
      {text && <p style={{ ...ui.muted, margin: 0, maxWidth: '30rem' }}>{text}</p>}
      {children && <div style={{ marginTop: 'var(--sp-2)' }}>{children}</div>}
    </div>
  )
}
