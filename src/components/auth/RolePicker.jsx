// src/components/auth/RolePicker.jsx (Phase 8, ONCE)
// Admin / Accountant / Bookkeeper chooser for the staff screens. Clients never see it.
//   <RolePicker value={role} onChange={setRole} />       value is 'admin' | 'accountant' | 'bookkeeper' (or '' for none yet)
// Keyboard: Left/Right (or Up/Down) arrows move the choice. Wraps onto two lines on a narrow phone.
import React, { useRef } from 'react'
import { useT } from '../../i18n'
import { ui } from '../../styles/ui'

export const STAFF_CHOICES = ['admin', 'accountant', 'bookkeeper']

export default function RolePicker({ value = '', onChange, label, disabled = false, style }) {
  const t = useT()
  const refs = useRef({})

  const move = (index) => {
    const next = STAFF_CHOICES[(index + STAFF_CHOICES.length) % STAFF_CHOICES.length]
    onChange?.(next)
    refs.current[next]?.focus()
  }

  const onKeyDown = (e, i) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(i + 1) }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(i - 1) }
  }

  return (
    <div style={style}>
      <div id="role-picker-label" style={ui.label}>{label || t('auth.role')}</div>
      <div role="radiogroup" aria-labelledby="role-picker-label" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-2)' }}>
        {STAFF_CHOICES.map((choice, i) => {
          const selected = value === choice
          return (
            <button
              key={choice}
              ref={(el) => { refs.current[choice] = el }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected || (!value && i === 0) ? 0 : -1}
              disabled={disabled}
              onClick={() => onChange?.(choice)}
              onKeyDown={(e) => onKeyDown(e, i)}
              style={{
                flex: '1 1 auto',
                minHeight: '2.75rem',
                padding: '0.5rem var(--sp-4)',
                borderRadius: 'var(--radius-pill)',
                cursor: disabled ? 'not-allowed' : 'pointer',
                fontSize: 'var(--fs-md)',
                fontWeight: selected ? 700 : 500,
                background: selected ? 'var(--grad)' : 'transparent',
                color: selected ? '#ffffff' : 'var(--fg)',
                border: selected ? '1px solid transparent' : '1px solid var(--border-strong)',
                opacity: disabled ? 0.5 : 1,
              }}
            >
              {t(`auth.role_${choice}`)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
