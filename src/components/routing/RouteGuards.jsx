// src/components/routing/RouteGuards.jsx (Phase 5, ONCE)
// App.jsx wraps every route like this (outside to inside): ProtectedRoute > ApprovedRoute > RoleRoute > page.
//   <ProtectedRoute>  not signed in -> /login. Suspended -> "account blocked" screen.
//   <ApprovedRoute>   waiting for approval -> /pending-approval (unless the page is in PENDING_ALLOWED)
//   <RoleRoute role={['admin']}>  wrong role -> that person's own home
//   <HomeRedirect />  / and /home -> their home, or /login, or /pending-approval
import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useT } from '../../i18n'
import { PENDING_ALLOWED } from '../../../shared/roles'
import { homeRouteFor } from '../../supabase/authHelpers'
import { ui } from '../../styles/ui'
import LoadingScreen from '../shared/LoadingScreen' // Phase 6

// The words for these two screens arrive with the Phase 8 word file (auth.*). Until then, English shows.
const useWord = () => {
  const t = useT()
  return (key, fallback) => {
    const text = t(key)
    return text && text !== key ? text : fallback
  }
}

function MessageScreen({ title, text, children }) {
  return (
    <div
      role="alert"
      style={{
        minHeight: 'var(--app-height)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--sp-3)',
        textAlign: 'center',
        padding: 'var(--page-gutter)',
        background: 'var(--bg)',
        color: 'var(--fg)',
      }}
    >
      <h1 style={ui.heading}>{title}</h1>
      <p style={{ ...ui.muted, maxWidth: '28rem', lineHeight: 1.5, margin: 0 }}>{text}</p>
      <div style={{ ...ui.row, flexWrap: 'wrap', justifyContent: 'center' }}>{children}</div>
    </div>
  )
}

function LogOutButton() {
  const { signOut } = useAuth()
  const t = useT()
  return (
    <button type="button" onClick={signOut} style={{ ...ui.button, ...ui.buttonSecondary }}>
      {t('shell.menu_log_out')}
    </button>
  )
}

function BlockedScreen() {
  const word = useWord()
  return (
    <MessageScreen
      title={word('auth.blocked_title', 'Account blocked')}
      text={word('auth.blocked_text', 'An administrator has blocked this account. Please contact your administrator.')}
    >
      <LogOutButton />
    </MessageScreen>
  )
}

// Signed in, but the profile could not be loaded (for example the server or database is unreachable)
function ProfileFailedScreen() {
  const word = useWord()
  const { refreshProfile } = useAuth()
  return (
    <MessageScreen
      title={word('auth.profile_failed_title', 'Could not load your account')}
      text={word('auth.profile_failed_text', 'Please check your connection and try again.')}
    >
      <button type="button" onClick={refreshProfile} style={{ ...ui.button, ...ui.buttonPrimary }}>
        {word('auth.try_again', 'Try again')}
      </button>
      <LogOutButton />
    </MessageScreen>
  )
}

export function ProtectedRoute({ children }) {
  const { session, loading, blocked, profileFailed } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingScreen />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (profileFailed) return <ProfileFailedScreen />
  if (blocked) return <BlockedScreen />
  return children
}

const pendingMayOpen = (pathname) => PENDING_ALLOWED.some((p) => pathname === p || pathname.startsWith(`${p}/`))

export function ApprovedRoute({ children }) {
  const { status, loading } = useAuth()
  const { pathname } = useLocation()

  if (loading) return <LoadingScreen />
  if (status === 'pending' && !pendingMayOpen(pathname)) return <Navigate to="/pending-approval" replace />
  return children
}

export function RoleRoute({ role, children }) {
  const { profile, loading } = useAuth()

  if (loading) return <LoadingScreen />
  if (!profile) return <Navigate to="/login" replace />
  const allowed = Array.isArray(role) ? role : [role]
  if (!allowed.includes(profile.role)) return <Navigate to={homeRouteFor(profile)} replace />
  return children
}

export function HomeRedirect() {
  const { session, profile, loading, profileFailed } = useAuth()

  if (loading) return <LoadingScreen />
  if (!session) return <Navigate to="/login" replace />
  if (profileFailed) return <ProfileFailedScreen />
  return <Navigate to={homeRouteFor(profile)} replace />
}
