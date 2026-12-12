// src/components/shared/Icon.jsx (Phase 6, ONCE)
// Small line icons by name. The drawing is the SVG file used as a mask, filled with the current text
// colour, so it follows the theme (white in Dark, black in Light) and never needs a colour of its own.
//   <Icon name="search" size="1.25rem" />
//   <Icon name="bell" title="Notifications" />      (with a title it is read out loud; without, it is decoration)
// Files live in /icons/ui/<name>.svg (created in Phase 19). Until a file exists, an empty circle is drawn.
//   <Icon set="features" name="home" />   draws a home-circle drawing on its own (no coloured tile), from /icons/features/
import React, { useEffect, useState } from 'react'
import { UI_ICONS, FEATURE_ICONS, uiIconUrl, featureIconUrl } from '../../config/icons.manifest'

// Remember which files exist so each one is only checked once per visit
const known = new Map() // url -> 'ok' | 'missing'
const inFlight = new Map() // url -> Promise

function checkFile(url) {
  if (known.has(url)) return Promise.resolve(known.get(url))
  if (inFlight.has(url)) return inFlight.get(url)
  const promise = new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve('ok')
    img.onerror = () => resolve('missing')
    img.src = url
  }).then((result) => {
    known.set(url, result)
    inFlight.delete(url)
    return result
  })
  inFlight.set(url, promise)
  return promise
}

export default function Icon({ name, set = 'ui', size = '1.25rem', title, className, style }) {
  const features = set === 'features'
  const listed = (features ? FEATURE_ICONS : UI_ICONS).includes(name)
  const url = listed ? (features ? featureIconUrl(name) : uiIconUrl(name)) : null
  const [state, setState] = useState(() => (url && known.get(url)) || 'checking')

  useEffect(() => {
    if (!url) return undefined
    let active = true
    checkFile(url).then((result) => {
      if (active) setState(result)
    })
    return () => {
      active = false
    }
  }, [url])

  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true }
  const box = { display: 'inline-block', width: size, height: size, flexShrink: 0, verticalAlign: 'middle' }

  // Not in the list, still checking, or the file is missing: an empty circle holds the space (no layout jump)
  if (!listed || state !== 'ok') {
    return (
      <span
        className={className}
        {...a11y}
        style={{ ...box, borderRadius: '50%', border: '1.5px solid currentColor', opacity: 0.3, ...style }}
      />
    )
  }

  const mask = `url(${url}) center/contain no-repeat`
  return (
    <span
      className={className}
      {...a11y}
      style={{ ...box, background: 'currentColor', WebkitMask: mask, mask, ...style }}
    />
  )
}
