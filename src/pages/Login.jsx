// src/pages/Login.jsx (Phase 8, REWRITTEN once)
// /login opens as the normal client login. Typing the admin key into the password box with the email/username box empty
// (handled inside ClientLoginForm) swaps this screen to the staff login. Nothing on the page hints that the door exists.
// After signing in everyone goes to /home-style routing: their own dashboard, or the pending screen if not approved yet.
import React, { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useT } from '../i18n'
import { homeRouteFor } from '../supabase/authHelpers'
import AuthLayout from '../components/auth/AuthLayout'
import ClientLoginForm from '../components/auth/ClientLoginForm'
import StaffLoginForm from '../components/auth/StaffLoginForm'

const linkStyle = { color: 'var(--fg)', fontWeight: 600, textDecoration: 'underline' }

export default function Login() {
  const t = useT()
  const navigate = useNavigate()
  const { profile, loading } = useAuth()
  const [mode, setMode] = useState('client') // 'client' | 'staff'
  const [staffKey, setStaffKey] = useState('')

  // Someone who is already signed in has no business here
  if (!loading && profile) return <Navigate to={homeRouteFor(profile)} replace />

  const goHome = (p) => navigate(homeRouteFor(p), { replace: true })
  const staff = mode === 'staff'

  return (
    <AuthLayout
      title={staff ? t('auth.staff_login_title') : t('auth.login_title')}
      subtitle={staff ? t('auth.staff_login_subtitle') : t('auth.login_subtitle')}
      footer={
        staff ? null : (
          <span>
            {t('auth.no_account')}{' '}
            <Link to="/register" style={linkStyle}>
              {t('auth.sign_up')}
            </Link>
          </span>
        )
      }
    >
      {staff ? (
        <StaffLoginForm
          initialKey={staffKey}
          onSignedIn={goHome}
          onBack={() => {
            setStaffKey('')
            setMode('client')
          }}
        />
      ) : (
        <ClientLoginForm
          onSignedIn={goHome}
          onStaffDoor={({ key }) => {
            setStaffKey(key)
            setMode('staff')
          }}
        />
      )}
    </AuthLayout>
  )
}
