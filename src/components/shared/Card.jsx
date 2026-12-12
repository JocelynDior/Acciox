// src/components/shared/Card.jsx (Phase 6, ONCE)
// The panel every page is built from. With gradient, the border is pink-to-purple.
//   <Card>plain panel</Card>
//   <Card gradient padding="lg" as="section">...</Card>
// padding: none | sm | md (default) | lg      Any extra style or className is passed through.
import React from 'react'
import { ui } from '../../styles/ui'

const PADDING = {
  none: 0,
  sm: 'var(--sp-3)',
  md: 'var(--sp-4)',
  lg: 'var(--sp-6)',
}

export default function Card({ gradient = false, padding = 'md', as: Tag = 'div', className, style, children, ...rest }) {
  const base = gradient ? ui.cardGrad : ui.card
  return (
    <Tag
      className={className}
      style={{ ...base, padding: PADDING[padding] ?? PADDING.md, minWidth: 0, ...style }}
      {...rest}
    >
      {children}
    </Tag>
  )
}
