// src/components/auth/StaffRegisterForm.jsx (Phase 8, ONCE)
// Staff sign-up: name, role, email, optional username, password and the Admin key. Without the right key the
// server refuses. The new account always starts as "pending" until an admin approves it.
//   <StaffRegisterForm initialKey={key} onSignedIn={(profile) => ...} onBack={() => setMode('client')} />
import React, { useState } from 'react'
import { apiFetch, ApiError } from '../../api/apiClient'
import { supabase } from '../../supabase/client'
import { useT } from '../../i18n'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import AdminKeyField from './AdminKeyField'
import RolePicker from './RolePicker'
import { PASSWORD_MIN, validateAccount } from './ClientRegisterForm'
import { ui } from '../../styles/ui'

export default function StaffRegisterForm({ initialKey = '', onSignedIn, onBack }) {
  const t = useT()
  const [name, setName] = useState('')
  const [role, setRole] = useState('accountant')
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [adminKey, setAdminKey] = useState(initialKey)
  const [problems, setProblems] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setError('')
    const found = validateAccount({ email, username, password })
    if (!name.trim()) found.name = 'auth.err_name'
    setProblems(found)
    if (Object.keys(found).length) return
    if (!adminKey) {
      setError(t('auth.incorrect_details'))
      return
    }

    setBusy(true)
    try {
      const body = { email: email.trim(), password, name: name.trim(), role, adminKey }
      if (username.trim()) body.username = username.trim()
      const { session, profile } = await apiFetch('/api/auth/register/staff', { method: 'POST', body })
      const { error: sessionError } = await supabase.auth.setSession(session)
      if (sessionError) throw sessionError
      onSignedIn?.(profile)
    } catch (err) {
      // A wrong key gets the same plain message as everything else
      setError(err instanceof ApiError && err.status !== 401 ? err.message : t('auth.incorrect_details'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
      <FormField label={t('auth.name')} error={problems.name && t(problems.name)} required>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" style={ui.input} />
      </FormField>

      <RolePicker value={role} onChange={setRole} disabled={busy} />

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

      <FormField label={t('auth.admin_key')} error={error} required>
        <AdminKeyField value={adminKey} onChange={setAdminKey} />
      </FormField>

      <Button type="submit" loading={busy} fullWidth>
        {t('auth.create_account')}
      </Button>

      {onBack && (
        <div style={{ textAlign: 'center' }}>
          <button
            type="button"
            onClick={onBack}
            style={{ background: 'none', border: 'none', color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)', cursor: 'pointer', textDecoration: 'underline', padding: 'var(--sp-2)' }}
          >
            {t('auth.back_to_client_register')}
          </button>
        </div>
      )}
    </form>
  )
}
