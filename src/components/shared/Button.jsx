// src/components/shared/Button.jsx (Phase 6, ONCE)
// <Button variant="primary|ghost|danger" loading={false} onClick={fn}>Save</Button>
//   primary = pink-to-purple fill     ghost = quiet text button     danger = pink outline (delete, reject)
// loading shows a small spinner, blocks clicks and tells screen readers the button is busy.
// type defaults to "button" so a button inside a form never submits it by accident; pass type="submit" when it should.
import React from 'react'
import { ui } from '../../styles/ui'

const VARIANTS = {
  primary: ui.buttonPrimary,
  ghost: ui.buttonGhost,
  danger: ui.buttonDanger,
}

export default function Button({
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = false,
  type = 'button',
  className,
  style,
  children,
  ...rest
}) {
  const off = disabled || loading
  return (
    <button
      type={type}
      className={className}
      disabled={off}
      aria-busy={loading || undefined}
      style={{
        ...ui.button,
        ...(VARIANTS[variant] || VARIANTS.primary),
        ...(off ? ui.buttonDisabled : null),
        ...(fullWidth ? { width: '100%' } : null),
        ...style,
      }}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden="true"
          style={{
            width: '1em',
            height: '1em',
            border: '2px solid currentColor',
            borderTopColor: 'transparent',
            borderRadius: '50%',
            animation: 'acciox-spin 0.8s linear infinite',
            flexShrink: 0,
          }}
        />
      )}
      {children}
    </button>
  )
}
