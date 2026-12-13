// src/pages/Register.jsx (Phase 8, REWRITTEN once)
// /register is the normal client sign-up. The same hidden door as the login page (email and username empty, admin key typed
// as the password) swaps it to the staff sign-up. New accounts always start as pending until an admin approves them.
import React, { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useT } from '../i18n'
import { homeRouteFor } from '../supabase/authHelpers'
import AuthLayout from '../components/auth/AuthLayout'
import ClientRegisterForm from '../components/auth/ClientRegisterForm'
import StaffRegisterForm from '../components/auth/StaffRegisterForm'

const linkStyle = { color: 'var(--fg)', fontWeight: 600, textDecoration: 'underline' }

export default function Register() {
  const t = useT()
  const navigate = useNavigate()
  const { profile, loading } = useAuth()
  const [mode, setMode] = useState('client') // 'client' | 'staff'
  const [staffKey, setStaffKey] = useState('')

  if (!loading && profile) return <Navigate to={homeRouteFor(profile)} replace />

  // A new account is pending, so this lands on /pending-approval
  const goHome = (p) => navigate(homeRouteFor(p), { replace: true })
  const staff = mode === 'staff'

  return (
    <AuthLayout
      title={staff ? t('auth.staff_register_title') : t('auth.register_title')}
      subtitle={staff ? t('auth.staff_register_subtitle') : t('auth.register_subtitle')}
      footer={
        <span>
          {t('auth.have_account')}{' '}
          <Link to="/login" style={linkStyle}>
            {t('auth.login')}
          </Link>
        </span>
      }
    >
      {staff ? (
        <StaffRegisterForm
          initialKey={staffKey}
          onSignedIn={goHome}
          onBack={() => {
            setStaffKey('')
            setMode('client')
          }}
        />
      ) : (
        <ClientRegisterForm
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
