// src/components/auth/AdminKeyField.jsx (Phase 8, ONCE)
// A password-style box with a show/hide eye, used for the Admin key on the staff screens.
//   <AdminKeyField value={key} onChange={setKey} />          onChange gets the text itself, not the event
// Works inside <FormField>: the id and aria props it passes down are placed on the text box.
// The browser is told not to remember it (autoComplete="off"), because the key is not a normal password.
import React, { useState } from 'react'
import Icon from '../shared/Icon'
import { ui } from '../../styles/ui'
import { useT } from '../../i18n'

export default function AdminKeyField({ value = '', onChange, placeholder, disabled = false, style, ...rest }) {
  const t = useT()
  const [shown, setShown] = useState(false)

  return (
    <div style={{ position: 'relative', ...style }}>
      <input
        {...rest}
        type={shown ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        style={{ ...ui.input, paddingInlineEnd: '3rem' }}
      />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? t('auth.hide') : t('auth.show')}
        aria-pressed={shown}
        disabled={disabled}
        style={{
          position: 'absolute',
          insetBlock: 0,
          insetInlineEnd: 0,
          width: '2.75rem',
          display: 'grid',
          placeItems: 'center',
          background: 'transparent',
          border: 'none',
          color: shown ? 'var(--fg)' : 'var(--fg-muted)',
          cursor: 'pointer',
        }}
      >
        <Icon name="eye" size="1.25rem" />
      </button>
    </div>
  )
}
