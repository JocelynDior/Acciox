// src/components/shared/GradientText.jsx (Phase 6, ONCE)
// Text filled with the pink-to-purple gradient. Use for page headings.
//   <GradientText as="h1">Proposals</GradientText>
// The look comes from the .text-grad class in theme.css. Keep it for large text: small text is easier to read in the normal colour.
import React from 'react'
import { ui } from '../../styles/ui'

export default function GradientText({ as: Tag = 'span', className, style, children, ...rest }) {
  const isHeading = /^h[1-6]$/.test(Tag)
  return (
    <Tag
      className={`text-grad${className ? ` ${className}` : ''}`}
      style={{ ...(isHeading ? ui.heading : null), ...style }}
      {...rest}
    >
      {children}
    </Tag>
  )
}
