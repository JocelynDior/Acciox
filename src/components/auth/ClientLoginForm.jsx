// src/components/auth/ClientLoginForm.jsx (Phase 8, ONCE)
// The default login: email or username + password. This form also holds the hidden staff door:
// if the email/username box is left EMPTY and something is typed in the password box, that text is checked as the
// admin key. A right key opens the staff form; a wrong key looks exactly like a normal failed login.
//   <ClientLoginForm onSignedIn={(profile) => navigate(homeRouteFor(profile))} onStaffDoor={({ key }) => setMode('staff')} />
import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch, ApiError } from '../../api/apiClient'
import { supabase } from '../../supabase/client'
import { useT } from '../../i18n'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import { ui } from '../../styles/ui'

export default function ClientLoginForm({ onSignedIn, onStaffDoor }) {
  const t = useT()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const fail = (err) => {
    // A wrong login says one thing only. Offline, locked-out and suspended messages from the server are safe to show.
    const showServer = err instanceof ApiError && (err.status === 0 || err.status === 403 || err.status === 429 || err.message.includes('[debug:'))
    setError(showServer ? err.message : t('auth.incorrect_details') + (err instanceof ApiError || !err ? '' : ` [debug: ${err.message ?? err}]`))
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    try {
      // The hidden door: nothing in the email/username box, something in the password box
      if (!identifier.trim() && password) {
        const r = await apiFetch('/api/auth/admin-key/check', { method: 'POST', body: { key: password } }).catch(() => null)
        if (r?.ok) {
          const key = password
          setPassword('')
          onStaffDoor?.({ key, ticket: r.ticket })
          return
        }
        setError(t('auth.incorrect_details'))
        return
      }
      if (!identifier.trim() || !password) {
        setError(t('auth.incorrect_details'))
        return
      }

      const { session, profile } = await apiFetch('/api/auth/login', { method: 'POST', body: { identifier: identifier.trim(), password } })
      const { error: sessionError } = await supabase.auth.setSession(session)
      if (sessionError) throw sessionError
      onSignedIn?.(profile)
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
      <FormField label={t('auth.identifier')}>
        <input
          type="text"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          autoComplete="username"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          inputMode="email"
          style={ui.input}
        />
      </FormField>

      <FormField label={t('auth.password')} error={error}>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          style={ui.input}
        />
      </FormField>

      <Button type="submit" loading={busy} fullWidth>
        {t('auth.login')}
      </Button>

      <div style={{ textAlign: 'center' }}>
        <Link to="/forgot-password" style={{ color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)' }}>
          {t('auth.forgot_password')}
        </Link>
      </div>
    </form>
  )
}
