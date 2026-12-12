// src/components/shared/LoadingScreen.jsx (Phase 6, ONCE)
// Full-screen wait screen: the logo reveals itself inside a slowly turning pink-to-purple ring.
// The ring always shows, so there is something to look at even before the logo files exist (Phase 19).
// People who ask their device for less motion get a still screen (theme.css switches animations off).
//   <LoadingScreen />
import React from 'react'
import Logo from './Logo'
import { useT } from '../../i18n'

export default function LoadingScreen() {
  const t = useT()
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={t('common.loading')}
      style={{
        minHeight: 'var(--app-height)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
      }}
    >
      <div style={{ position: 'relative', width: '7rem', height: '7rem', display: 'grid', placeItems: 'center' }}>
        {/* Turning ring: a gradient circle with the middle cut out */}
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            background: 'conic-gradient(from 0deg, transparent 0%, var(--pink) 45%, var(--purple) 100%)',
            WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px))',
            mask: 'radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px))',
            animation: 'acciox-spin 1.4s linear infinite',
          }}
        />
        <Logo size="3rem" animate alt="" />
      </div>
    </div>
  )
}
