// src/components/shared/FormField.jsx (Phase 6, ONCE)
// A label, one input and an error message, joined together for screen readers.
//   <FormField label="Email" error={msg} hint="We never share it"><input type="email" /></FormField>
// The child input gets an id, aria-invalid and aria-describedby automatically.
// Style the input itself with ui.input from styles/ui.js.
import React, { cloneElement, isValidElement, useId } from 'react'
import { ui } from '../../styles/ui'

export default function FormField({ label, error, hint, required = false, children, style }) {
  const uid = useId()
  const inputId = isValidElement(children) && children.props.id ? children.props.id : `f-${uid}`
  const noteId = `${inputId}-note`
  const note = error || hint

  const field = isValidElement(children)
    ? cloneElement(children, {
        id: inputId,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': note ? noteId : undefined,
        'aria-required': required || undefined,
      })
    : children

  return (
    <div style={{ minWidth: 0, ...style }}>
      {label && (
        <label htmlFor={inputId} style={ui.label}>
          {label}
          {required && <span aria-hidden="true"> *</span>}
        </label>
      )}
      {field}
      {note && (
        <div
          id={noteId}
          role={error ? 'alert' : undefined}
          style={{ ...(error ? ui.errorText : ui.muted), marginTop: 'var(--sp-1)' }}
        >
          {note}
        </div>
      )}
    </div>
  )
}
