// src/pages/ForgotPassword.jsx (Phase 8, REWRITTEN once)
// Two steps on one page:
//   1. Ask for a reset link by email. The answer is always the same, so nobody can find out which emails have accounts.
//   2. The link in the email brings the person back here; the page then shows the "choose a new password" form.
// After the new password is saved the person is signed out and sent to the normal login. Staff still need their Admin key there.
// Supabase must list this page's address under Authentication > URL Configuration > Redirect URLs.
import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase/client'
import { useT } from '../i18n'
import AuthLayout from '../components/auth/AuthLayout'
import Button from '../components/shared/Button'
import FormField from '../components/shared/FormField'
import { PASSWORD_MIN } from '../components/auth/ClientRegisterForm'
import { ui } from '../styles/ui'

const linkStyle = { color: 'var(--fg)', fontWeight: 600, textDecoration: 'underline' }

// The reset email link comes back with details in the address, either as a recovery token or as an error
const hashParams = () => new URLSearchParams(window.location.hash.replace(/^#/, ''))
const arrivedFromEmail = () => hashParams().get('type') === 'recovery'
const linkWasBad = () => Boolean(hashParams().get('error') || new URLSearchParams(window.location.search).get('error'))

export default function ForgotPassword() {
  const t = useT()
  // 'ask' = enter email, 'sent' = link on its way, 'reset' = choose a new password, 'done' = all finished
  const [step, setStep] = useState(() => (arrivedFromEmail() ? 'reset' : 'ask'))
  const [badLink, setBadLink] = useState(linkWasBad)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Supabase announces the recovery by itself once it has read the link
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setStep('reset')
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const sendLink = async (e) => {
    e.preventDefault()
    if (busy) return
    setError('')
    setBadLink(false)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(t('auth.err_email'))
      return
    }
    setBusy(true)
    try {
      const { error: sendError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/forgot-password`,
      })
      if (sendError) console.warn('Reset link request failed:', sendError.message)
    } catch (err) {
      console.warn('Reset link request failed:', err)
    } finally {
      setBusy(false)
      setStep('sent') // the same answer whatever happened
    }
  }

  const saveNewPassword = async (e) => {
    e.preventDefault()
    if (busy) return
    setError('')
    if (password.length < PASSWORD_MIN) {
      setError(t('auth.err_password'))
      return
    }
    if (password !== confirm) {
      setError(t('auth.err_password_match'))
      return
    }
    setBusy(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) throw updateError
      await supabase.auth.signOut()
      setStep('done')
    } catch {
      setBadLink(true)
      setStep('ask')
    } finally {
      setBusy(false)
    }
  }

  const backToLogin = (
    <Link to="/login" style={linkStyle}>
      {t('auth.back_to_login')}
    </Link>
  )

  if (step === 'reset') {
    return (
      <AuthLayout title={t('auth.new_password_title')} footer={backToLogin}>
        <form onSubmit={saveNewPassword} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
          <FormField label={t('auth.new_password')} hint={t('auth.password_hint', { n: PASSWORD_MIN })} required>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" style={ui.input} />
          </FormField>
          <FormField label={t('auth.confirm_password')} error={error} required>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" style={ui.input} />
          </FormField>
          <Button type="submit" loading={busy} fullWidth>
            {t('auth.update_password')}
          </Button>
        </form>
      </AuthLayout>
    )
  }

  if (step === 'done') {
    return (
      <AuthLayout title={t('auth.forgot_title')} footer={backToLogin}>
        <p role="status" style={{ margin: 0, textAlign: 'center' }}>
          {t('auth.password_updated')}
        </p>
      </AuthLayout>
    )
  }

  if (step === 'sent') {
    return (
      <AuthLayout title={t('auth.forgot_title')} footer={backToLogin}>
        <p role="status" style={{ margin: 0, textAlign: 'center' }}>
          {t('auth.link_sent')}
        </p>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title={t('auth.forgot_title')} subtitle={t('auth.forgot_subtitle')} footer={backToLogin}>
      <form onSubmit={sendLink} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        {badLink && (
          <div role="alert" style={ui.errorText}>
            {t('auth.reset_link_invalid')}
          </div>
        )}
        <FormField label={t('auth.email')} error={error} required>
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
        <Button type="submit" loading={busy} fullWidth>
          {t('auth.send_link')}
        </Button>
      </form>
    </AuthLayout>
  )
}
