// src/components/shared/Logo.jsx (Phase 6, ONCE)
// The Acciox logo. Used for the top bar, the loading screen and the app icon.
//   <Logo />                          follows the theme
//   <Logo variant="light" size="2rem" animate />   animate = the logo is revealed from left to right
// Files (created in Phase 19): /brand/acciox-logo-light.svg  = the version made for Light mode (shown on white)
//                              /brand/acciox-logo-dark.svg   = the version made for Dark mode (shown on black)
// Until the files exist, an empty space of the same size is kept so nothing jumps or breaks.
import React, { useState } from 'react'
import { useTheme } from '../../context/ThemeContext'

export const logoUrl = (variant) => `/brand/acciox-logo-${variant}.svg`

const REVEAL_CSS = `
@keyframes acciox-logo-reveal {
  from { clip-path: inset(0 100% 0 0); opacity: 0.4; }
  to   { clip-path: inset(0 0 0 0);    opacity: 1; }
}
`

export default function Logo({ variant = 'auto', size = '2rem', animate = false, alt = 'Acciox', className, style }) {
  const { resolved } = useTheme()
  const [failed, setFailed] = useState(null) // the file address that did not load
  const which = variant === 'light' || variant === 'dark' ? variant : resolved
  const src = logoUrl(which)

  if (failed === src) {
    return <span className={className} aria-hidden="true" style={{ display: 'inline-block', width: size, height: size, flexShrink: 0, ...style }} />
  }

  return (
    <>
      {animate && <style>{REVEAL_CSS}</style>}
      <img
        key={src}
        src={src}
        alt={alt}
        draggable={false}
        decoding="async"
        onError={() => setFailed(src)}
        className={className}
        style={{
          height: size,
          width: 'auto',
          display: 'block',
          flexShrink: 0,
          animation: animate ? 'acciox-logo-reveal 1.1s ease-out both' : undefined,
          ...style,
        }}
      />
    </>
  )
}
