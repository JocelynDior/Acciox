// src/pages/Profile.jsx (Phase 18). Name, username and photo.
import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { apiFetch } from '../api/apiClient'
import { useAuth } from '../context/AuthContext'
import { useT } from '../i18n'
import PageShell from '../components/layout/PageShell'
import AvatarPicker from '../components/settings/AvatarPicker'
import Button from '../components/shared/Button'
import Card from '../components/shared/Card'
import FormField from '../components/shared/FormField'
import { ui } from '../styles/ui'

const USERNAME_RE = /^[a-zA-Z0-9_.]{3,30}$/ // same rule as the server

export default function Profile() {
  const t = useT()
  const { profile, refreshProfile } = useAuth()
  const [name, setName] = useState(profile?.name || '')
  const [username, setUsername] = useState(profile?.username || '')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  const save = async (e) => {
    e.preventDefault()
    const found = {}
    if (!name.trim()) found.name = t('settings.name_required')
    if (username.trim() && !USERNAME_RE.test(username.trim())) found.username = t('settings.username_bad')
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await apiFetch('/api/profile', { method: 'PATCH', body: { name: name.trim(), username: username.trim() } })
      await refreshProfile()
      toast.success(t('settings.saved'))
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell title={t('settings.profile_title')}>
      <Card gradient padding="lg" style={{ maxWidth: '40rem', ...ui.stack, gap: 'var(--sp-5)' }}>
        <AvatarPicker />
        <form onSubmit={save} style={ui.stack} noValidate>
          <FormField label={t('settings.name')} error={errors.name} required>
            <input style={ui.input} value={name} maxLength={120} autoComplete="name" onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FormField label={t('settings.username')} error={errors.username} hint={t('settings.username_hint')}>
            <input style={ui.input} value={username} maxLength={30} autoComplete="username" autoCapitalize="none" onChange={(e) => setUsername(e.target.value)} />
          </FormField>
          <div style={{ ...ui.muted, overflowWrap: 'anywhere' }}>
            <div>{t('settings.email')}: {profile?.email}</div>
            <div>{t('settings.role')}: {profile?.role}</div>
          </div>
          <Button type="submit" loading={busy}>{t('common.save')}</Button>
        </form>
      </Card>
    </PageShell>
  )
}
