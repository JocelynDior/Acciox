// src/components/auth/StaffLoginForm.jsx (Phase 8, ONCE)
// The staff login: role, email/username, password and the Admin key. The key is needed on EVERY staff login.
//   <StaffLoginForm initialKey={key} onSignedIn={(profile) => ...} onBack={() => setMode('client')} />
// initialKey is the key already typed through the hidden door, so it is filled in (it only lives in memory).
// The server decides everything. A wrong key, wrong password or wrong role all show the same message.
import React, { useState } from 'react'
import { apiFetch, ApiError } from '../../api/apiClient'
import { supabase } from '../../supabase/client'
import { useT } from '../../i18n'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import AdminKeyField from './AdminKeyField'
import RolePicker from './RolePicker'
import { ui } from '../../styles/ui'

export default function StaffLoginForm({ initialKey = '', onSignedIn, onBack }) {
  const t = useT()
  const [role, setRole] = useState('accountant')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [adminKey, setAdminKey] = useState(initialKey)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    setError('')
    if (!identifier.trim() || !password || !adminKey) {
      setError(t('auth.incorrect_details'))
      return
    }
    setBusy(true)
    try {
      const { session, profile } = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: { identifier: identifier.trim(), password, adminKey, role },
      })
      const { error: sessionError } = await supabase.auth.setSession(session)
      if (sessionError) throw sessionError
      onSignedIn?.(profile)
    } catch (err) {
      const showServer = err instanceof ApiError && (err.status === 0 || err.status === 403 || err.status === 429 || err.message.includes('[debug:'))
      setError(showServer ? err.message : t('auth.incorrect_details') + (err instanceof ApiError || !err ? '' : ` [debug: ${err.message ?? err}]`))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
      <RolePicker value={role} onChange={setRole} disabled={busy} />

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

      <FormField label={t('auth.password')}>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" style={ui.input} />
      </FormField>

      <FormField label={t('auth.admin_key')} error={error}>
        <AdminKeyField value={adminKey} onChange={setAdminKey} />
      </FormField>

      <Button type="submit" loading={busy} fullWidth>
        {t('auth.login')}
      </Button>

      {onBack && (
        <div style={{ textAlign: 'center' }}>
          <button
            type="button"
            onClick={onBack}
            style={{ background: 'none', border: 'none', color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)', cursor: 'pointer', textDecoration: 'underline', padding: 'var(--sp-2)' }}
          >
            {t('auth.back_to_client_login')}
          </button>
        </div>
      )}
    </form>
  )
}
