// src/components/shared/FeatureIcon.jsx (Phase 6, ONCE)
// The home circles: a round tile with a drawing inside. One SVG serves both modes.
//   The circle is --tile and the drawing is the SVG used as a mask, filled with --glyph (theme.css).
//   Light mode: pink circle, purple drawing.   Dark mode: purple circle, pink drawing.
//   <FeatureIcon name="proposals" size="clamp(5.25rem, 30vw, 8rem)" />
// Files live in /icons/features/<name>.svg (created in Phase 19). Until then the circle shows empty.
import React from 'react'
import { FEATURE_ICONS, featureIconUrl } from '../../config/icons.manifest'

export default function FeatureIcon({ name, size = 'clamp(5.25rem, 30vw, 8rem)', title, className, style }) {
  const url = FEATURE_ICONS.includes(name) ? featureIconUrl(name) : null
  const mask = url ? `url(${url}) center/contain no-repeat` : undefined
  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true }

  return (
    <span
      className={className}
      {...a11y}
      style={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '50%',
        background: 'var(--tile)',
        display: 'grid',
        placeItems: 'center',
        ...style,
      }}
    >
      {url && (
        <span
          style={{
            width: '60%',
            height: '60%',
            background: 'var(--glyph)',
            WebkitMask: mask,
            mask,
          }}
        />
      )}
    </span>
  )
}
