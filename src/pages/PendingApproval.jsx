// src/pages/PendingApproval.jsx (Phase 8, NEW)
// Shown whenever the signed-in account is still "pending". The person can message the team, use the AI assistant or log out.
// The page checks the account again every 30 seconds and whenever the tab comes back into view, and moves to the person's own
// home by itself the moment an admin approves them.
import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useT } from '../i18n'
import { homeRouteFor } from '../supabase/authHelpers'
import AuthLayout from '../components/auth/AuthLayout'
import Button from '../components/shared/Button'

const CHECK_EVERY_MS = 30 * 1000

export default function PendingApproval() {
  const t = useT()
  const navigate = useNavigate()
  const { profile, refreshProfile, signOut } = useAuth()
  const [checking, setChecking] = useState(false)

  // Approved? Go to the proper home.
  useEffect(() => {
    if (profile && profile.status !== 'pending') navigate(homeRouteFor(profile), { replace: true })
  }, [profile, navigate])

  // Look again every 30 seconds and when the person returns to this tab
  useEffect(() => {
    let active = true
    const check = async () => {
      setChecking(true)
      try {
        await refreshProfile()
      } finally {
        if (active) setChecking(false)
      }
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }
    const timer = setInterval(check, CHECK_EVERY_MS)
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refreshProfile])

  const logOut = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <AuthLayout title={t('auth.pending_title')} maxWidth="30rem">
      <p style={{ margin: 0, textAlign: 'center', lineHeight: 1.5 }}>{t('auth.pendingMessage')}</p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
        <Button fullWidth onClick={() => navigate('/messages')}>
          {t('auth.pending_messages')}
        </Button>
        <Button fullWidth onClick={() => navigate('/ai')}>
          {t('auth.pending_ai')}
        </Button>
        <Button variant="ghost" fullWidth onClick={logOut}>
          {t('auth.pending_log_out')}
        </Button>
      </div>

      <p role="status" aria-live="polite" style={{ margin: 0, minHeight: '1.25rem', textAlign: 'center', color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)' }}>
        {checking ? t('auth.pending_checking') : ''}
      </p>
    </AuthLayout>
  )
}
