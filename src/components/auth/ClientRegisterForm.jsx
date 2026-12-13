// src/components/auth/ClientRegisterForm.jsx (Phase 8, ONCE)
// The default sign-up: email, optional username, password. The new account always starts as "pending" until an admin
// approves it; the person cannot choose that (the database sets it).
//   <ClientRegisterForm onSignedIn={(profile) => navigate(homeRouteFor(profile))} onStaffDoor={({ key }) => setMode('staff')} />
// The same hidden door as the login page: email and username left EMPTY with something typed as the password is checked
// as the admin key. A wrong key just carries on as a normal sign-up attempt, so it shows the usual "enter an email" message.
// validateAccount() is shared with the staff sign-up form so both check the same rules the server checks.
import React, { useState } from 'react'
import { apiFetch, ApiError } from '../../api/apiClient'
import { supabase } from '../../supabase/client'
import { useT } from '../../i18n'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import { ui } from '../../styles/ui'

export const PASSWORD_MIN = 8
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_RE = /^[a-zA-Z0-9_.]{3,30}$/ // letters, numbers, underscore, dot. No "@", so it can never be mistaken for an email.

// Returns { email?, username?, password? } with a word key for each problem, or {} when all is well.
export function validateAccount({ email, username, password }) {
  const problems = {}
  if (!EMAIL_RE.test(String(email || '').trim())) problems.email = 'auth.err_email'
  if (username && !USERNAME_RE.test(username.trim())) problems.username = 'auth.err_username'
  if (!password || password.length < PASSWORD_MIN) problems.password = 'auth.err_password'
  return problems
}

export default function ClientRegisterForm({ onSignedIn, onStaffDoor }) {
  const t = useT()
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [problems, setProblems] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setError('')

    if (onStaffDoor && !email.trim() && !username.trim() && password) {
      setBusy(true)
      const r = await apiFetch('/api/auth/admin-key/check', { method: 'POST', body: { key: password } }).catch(() => null)
      setBusy(false)
      if (r?.ok) {
        const key = password
        setPassword('')
        onStaffDoor({ key, ticket: r.ticket })
        return
      }
    }

    const found = validateAccount({ email, username, password })
    setProblems(found)
    if (Object.keys(found).length) return

    setBusy(true)
    try {
      const body = { email: email.trim(), password }
      if (username.trim()) body.username = username.trim()
      const { session, profile } = await apiFetch('/api/auth/register/client', { method: 'POST', body })
      const { error: sessionError } = await supabase.auth.setSession(session)
      if (sessionError) throw sessionError
      onSignedIn?.(profile)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('auth.register_failed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
      <FormField label={t('auth.email')} error={problems.email && t(problems.email)} required>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          autoCapitalize="off"
          spellCheck={false}
          style={ui.input}
        />
      </FormField>

      <FormField label={t('auth.username_optional')} error={problems.username && t(problems.username)}>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          style={ui.input}
        />
      </FormField>

      <FormField
        label={t('auth.password')}
        hint={t('auth.password_hint', { n: PASSWORD_MIN })}
        error={problems.password && t(problems.password)}
        required
      >
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" style={ui.input} />
      </FormField>

      {error && (
        <div role="alert" style={ui.errorText}>
          {error}
        </div>
      )}

      <Button type="submit" loading={busy} fullWidth>
        {t('auth.create_account')}
      </Button>
    </form>
  )
}
