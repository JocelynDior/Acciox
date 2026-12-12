// src/components/shared/Skeleton.jsx (Phase 6, ONCE)
// Grey shimmering placeholders shown while data loads. The shimmer comes from the .sk class in theme.css
// and stops by itself for people who ask their device for less motion.
//   <Skeleton />                          one line of text
//   <Skeleton width="40%" height="1.5rem" />
//   <Skeleton lines={3} />                a short paragraph
//   <Skeleton circle height="3rem" />     avatar or home circle
//   <SkeletonCard />                      a card-shaped block
import React from 'react'
import { ui } from '../../styles/ui'

export default function Skeleton({ width = '100%', height = '1rem', circle = false, lines = 1, style }) {
  const bar = (key, w) => (
    <span
      key={key}
      className="sk"
      aria-hidden="true"
      style={{
        display: 'block',
        width: circle ? height : w,
        height,
        borderRadius: circle ? '50%' : 'var(--radius-sm, 0.5rem)',
        ...style,
      }}
    />
  )

  if (lines <= 1) return bar(0, width)

  // The last line is shorter, like the end of a real paragraph
  return (
    <span role="status" aria-busy="true" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', width }}>
      {Array.from({ length: lines }, (_, i) => bar(i, i === lines - 1 ? '60%' : '100%'))}
    </span>
  )
}

export function SkeletonCard({ lines = 3, style }) {
  return (
    <div role="status" aria-busy="true" style={{ ...ui.card, display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', ...style }}>
      <Skeleton width="45%" height="1.25rem" />
      <Skeleton lines={lines} />
    </div>
  )
}
