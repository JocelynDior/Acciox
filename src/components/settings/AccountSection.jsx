// src/components/settings/AccountSection.jsx (Phase 18). Change password, export data, ask for deletion.
import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { supabase } from '../../supabase/client'
import { useAuth } from '../../context/AuthContext'
import { useApiData } from '../../hooks/useApiData'
import { useT } from '../../i18n'
import { isPasswordAcceptable } from '../../../shared/password'
import Button from '../shared/Button'
import Card from '../shared/Card'
import FormField from '../shared/FormField'
import Modal from '../shared/Modal'
import { ui } from '../../styles/ui'

const EMPTY = { current: '', next: '', confirm: '' }

export default function AccountSection() {
  const t = useT()
  const { user } = useAuth()
  const { data: deletion, reload } = useApiData('/api/account/deletion-request')
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('') // which action is running
  const [asking, setAsking] = useState(false)

  const changePassword = async (e) => {
    e.preventDefault()
    if (!isPasswordAcceptable(form.next)) return setError(t('settings.password_weak'))
    if (form.next !== form.confirm) return setError(t('settings.password_mismatch'))
    setError('')
    setBusy('password')
    try {
      const check = await supabase.auth.signInWithPassword({ email: user.email, password: form.current })
      if (check.error) return setError(t('settings.password_wrong'))
      const { error: updateError } = await supabase.auth.updateUser({ password: form.next })
      if (updateError) return setError(t('settings.password_failed'))
      setForm(EMPTY)
      toast.success(t('settings.password_changed'))
    } catch {
      setError(t('settings.password_failed'))
    } finally {
      setBusy('')
    }
  }

  const run = async (name, task) => {
    setBusy(name)
    try {
      await task()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy('')
    }
  }

  const exportData = () =>
    run('export', async () => {
      const data = await apiFetch('/api/account/export')
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'acciox-my-data.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    })

  const requestDeletion = () =>
    run('delete', async () => {
      await apiFetch('/api/account/deletion-request', { method: 'POST' })
      setAsking(false)
      await reload()
    })

  const field = (key, label, autoComplete) => (
    <FormField label={label}>
      <input type="password" style={ui.input} value={form[key]} autoComplete={autoComplete} required onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </FormField>
  )

  return (
    <Card as="section" padding="lg" style={ui.stack}>
      <h2 style={ui.subheading}>{t('settings.account')}</h2>

      <form onSubmit={changePassword} style={ui.stack}>
        {field('current', t('settings.current_password'), 'current-password')}
        {field('next', t('settings.new_password'), 'new-password')}
        {field('confirm', t('settings.confirm_password'), 'new-password')}
        <div style={error ? ui.errorText : ui.muted} role={error ? 'alert' : undefined}>{error || t('settings.password_rule')}</div>
        <Button type="submit" loading={busy === 'password'}>{t('settings.change_password')}</Button>
      </form>

      <Button variant="ghost" loading={busy === 'export'} onClick={exportData}>{t('settings.export_data')}</Button>

      {deletion?.requested ? (
        <p style={ui.muted}>{t('settings.delete_sent')}</p>
      ) : (
        <Button variant="danger" onClick={() => setAsking(true)}>{t('settings.delete_account')}</Button>
      )}

      <Modal open={asking} onClose={() => setAsking(false)} title={t('settings.delete_account')}>
        <div style={ui.stack}>
          <p>{t('settings.delete_text')}</p>
          <Button variant="danger" loading={busy === 'delete'} onClick={requestDeletion}>{t('settings.delete_confirm')}</Button>
          <Button variant="ghost" onClick={() => setAsking(false)}>{t('common.cancel')}</Button>
        </div>
      </Modal>
    </Card>
  )
}
