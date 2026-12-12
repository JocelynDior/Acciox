// src/components/shared/Tabs.jsx (Phase 6, ONCE)
// A strip of tabs. On a phone it scrolls sideways instead of wrapping or squashing.
//   <Tabs tabs={[{ key: 'pending', label: 'Pending' }, { key: 'done', label: 'Done' }]} value={tab} onChange={setTab} />
// Keyboard: Left/Right arrows move between tabs, Home/End jump to the first/last.
// The page shows its own content under the strip based on `value`.
import React, { useRef } from 'react'

export default function Tabs({ tabs = [], value, onChange, label, style }) {
  const refs = useRef({})

  const move = (index) => {
    const next = tabs[(index + tabs.length) % tabs.length]
    if (!next) return
    onChange?.(next.key)
    refs.current[next.key]?.focus()
  }

  const onKeyDown = (e, index) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); move(index + 1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); move(index - 1) }
    else if (e.key === 'Home') { e.preventDefault(); move(0) }
    else if (e.key === 'End') { e.preventDefault(); move(tabs.length - 1) }
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      style={{
        display: 'flex',
        gap: 'var(--sp-2)',
        overflowX: 'auto',
        overflowY: 'hidden',
        WebkitOverflowScrolling: 'touch',
        scrollbarWidth: 'none',
        borderBottom: '1px solid var(--border)',
        ...style,
      }}
    >
      {tabs.map((tab, i) => {
        const selected = tab.key === value
        return (
          <button
            key={tab.key}
            ref={(el) => { refs.current[tab.key] = el }}
            role="tab"
            type="button"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange?.(tab.key)}
            onKeyDown={(e) => onKeyDown(e, i)}
            style={{
              flexShrink: 0,
              minHeight: '2.75rem',
              padding: '0.5rem var(--sp-4)',
              background: 'transparent',
              border: 'none',
              borderBottom: '3px solid transparent',
              borderImage: selected ? 'var(--grad) 1' : 'none',
              color: selected ? 'var(--fg)' : 'var(--fg-muted)',
              fontSize: 'var(--fs-md)',
              fontWeight: selected ? 700 : 500,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {tab.label}
            {tab.badge != null && tab.badge !== 0 && (
              <span style={{ marginInlineStart: 'var(--sp-2)', color: 'var(--fg-subtle)', fontSize: 'var(--fs-xs)' }}>
                {tab.badge}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
