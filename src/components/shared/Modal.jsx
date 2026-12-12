// src/components/shared/Modal.jsx (Phase 6, ONCE)
// A dialog on top of the page. Closes on Escape and when the dark area outside is tapped.
// While it is open the page behind does not scroll, and Tab stays inside the dialog.
//   <Modal open={open} onClose={() => setOpen(false)} title="Import company">...</Modal>
// Pass dismissable={false} for a step the person must finish (Escape and outside taps do nothing).
import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'
import { ui } from '../../styles/ui'
import { useT } from '../../i18n'

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Several dialogs can be open at once: the page only unlocks when the last one closes
let openCount = 0
let savedOverflow = ''

export default function Modal({ open, onClose, title, children, dismissable = true, maxWidth = '34rem' }) {
  const t = useT()
  const box = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  // Lock page scroll while open
  useEffect(() => {
    if (!open) return undefined
    if (openCount === 0) {
      savedOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    openCount += 1
    return () => {
      openCount -= 1
      if (openCount === 0) document.body.style.overflow = savedOverflow
    }
  }, [open])

  // Escape closes; Tab stays inside; focus goes in on open and back to where it was on close
  useEffect(() => {
    if (!open) return undefined
    const before = document.activeElement
    const node = box.current
    node?.focus()

    const onKey = (e) => {
      if (e.key === 'Escape' && dismissable) {
        e.stopPropagation()
        closeRef.current?.()
        return
      }
      if (e.key !== 'Tab' || !node) return
      const items = [...node.querySelectorAll(FOCUSABLE)]
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === node)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (before && typeof before.focus === 'function') before.focus()
    }
  }, [open, dismissable])

  if (!open) return null

  return createPortal(
    <div
      onMouseDown={(e) => {
        if (dismissable && e.target === e.currentTarget) closeRef.current?.()
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'var(--overlay)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--sp-4)',
      }}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        style={{
          ...ui.cardGrad,
          width: '100%',
          maxWidth,
          maxHeight: 'calc(var(--app-height) - 2rem)',
          overflowY: 'auto',
          padding: 'var(--sp-5)',
          outline: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--sp-3)', marginBottom: 'var(--sp-4)' }}>
          {title ? <h2 style={{ ...ui.subheading, minWidth: 0 }}>{title}</h2> : <span />}
          {dismissable && (
            <button
              type="button"
              onClick={() => closeRef.current?.()}
              aria-label={t('common.close')}
              style={{ background: 'transparent', border: 'none', color: 'var(--fg)', cursor: 'pointer', padding: '0.25rem', minWidth: '2.75rem', minHeight: '2.75rem', display: 'grid', placeItems: 'center' }}
            >
              <Icon name="close" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
