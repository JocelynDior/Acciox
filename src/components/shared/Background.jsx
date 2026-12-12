// src/components/shared/Background.jsx (Phase 6, ONCE)
// Full-screen page background: one plain theme colour (black in Dark, white in Light).
// The old animated video background is gone, so pages load fast and text stays easy to read.
//   <Background />      place once near the top of a page or layout
import React from 'react'

export default function Background() {
  return (
    <div
      aria-hidden="true"
      style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', zIndex: -1, background: 'var(--bg)' }}
    />
  )
}
