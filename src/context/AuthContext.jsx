// src/context/AuthContext.jsx (Phase 5, REWRITE)
// Who is signed in, across the whole app. Replaces Firebase with Supabase.
//   const { session, user, profile, role, status, isApproved, isStaff, isAdmin, loading, blocked,
//           signOut, refreshProfile } = useAuth()
// profile = { id, name, username, email, role, status, avatar_key, avatar_url, preferred_language, preferred_theme }
// isApproved = status === 'active'      blocked = status === 'suspended'
// Keeps the 30-minute inactivity sign-out from the old version (activity in ANY open tab counts).
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../supabase/client'
import { getProfile, logout } from '../supabase/authHelpers'
import { STAFF_ROLES } from '../../shared/roles'
import { useTheme } from './ThemeContext'
import { useI18n } from '../i18n'

const AuthContext = createContext(null)

const SESSION_TIMEOUT = 30 * 60 * 1000 // 30 minutes without activity
const ACTIVITY_KEY = 'acciox_last_activity' // shared by every tab on this device
const ACTIVITY_EVENTS = ['mousemove', 'keydown', 'scroll', 'click', 'touchstart']

const read = (key) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const write = (key, value) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* ignore */
  }
}

export function AuthProvider({ children }) {
  const { setTheme } = useTheme()
  const { setLang } = useI18n()
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileUserId, setProfileUserId] = useState(null) // which user the profile belongs to
  const [profileFailed, setProfileFailed] = useState(false) // signed in, but the profile could not be loaded
  const [initializing, setInitializing] = useState(true) // true until the first session check is done
  const latest = useRef(0)
  const appliedFor = useRef(null)

  const loadProfile = useCallback(
    async (sess) => {
      const run = ++latest.current
      if (!sess) {
        setProfile(null)
        setProfileUserId(null)
        setProfileFailed(false)
        appliedFor.current = null
        setInitializing(false)
        return
      }
      try {
        const p = await getProfile(sess.user.id)
        if (run !== latest.current) return
        if (!p) {
          // A login with no profile row cannot be used, so end it
          await logout()
          return
        }
        setProfile(p)
        setProfileUserId(sess.user.id)
        setProfileFailed(false)
        // A new device has no saved choice yet, so the one saved on the account is applied once per sign-in
        if (appliedFor.current !== sess.user.id) {
          appliedFor.current = sess.user.id
          if (read('acciox_theme') === null && (p.preferred_theme === 'light' || p.preferred_theme === 'dark')) setTheme(p.preferred_theme)
          if (read('acciox_language') === null && p.preferred_language === 'es') setLang('es')
        }
      } catch (err) {
        if (run !== latest.current) return
        console.error('Could not load the profile:', err)
        setProfile(null)
        setProfileUserId(sess.user.id)
        setProfileFailed(true)
      }
      setInitializing(false)
    },
    [setTheme, setLang],
  )

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, sess) => {
      setSession(sess)
      if (event === 'TOKEN_REFRESHED') return // same person, nothing to reload
      if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') write(ACTIVITY_KEY, String(Date.now()))
      // Deferred on purpose: calling Supabase inside this callback can deadlock
      setTimeout(() => loadProfile(sess), 0)
    })
    return () => data.subscription.unsubscribe()
  }, [loadProfile])

  const refreshProfile = useCallback(() => (session ? loadProfile(session) : Promise.resolve()), [session, loadProfile])

  const signOut = useCallback(() => logout(), [])

  // 30-minute inactivity sign-out. The last activity is stored on the device, so work in another tab counts.
  const signedIn = Boolean(session)
  useEffect(() => {
    if (!signedIn) return undefined
    let lastWrite = 0
    const onActivity = () => {
      const now = Date.now()
      if (now - lastWrite > 10000) {
        lastWrite = now
        write(ACTIVITY_KEY, String(now))
      }
    }
    const check = () => {
      const last = Number(read(ACTIVITY_KEY)) || Date.now()
      if (Date.now() - last > SESSION_TIMEOUT) logout().catch(console.error)
    }
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }))
    document.addEventListener('visibilitychange', check) // timers pause while a laptop sleeps, so check on return
    const interval = setInterval(check, 30000)
    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity))
      document.removeEventListener('visibilitychange', check)
      clearInterval(interval)
    }
  }, [signedIn])

  // A person waiting for approval sees it arrive when they come back to the tab
  const waiting = profile?.status === 'pending'
  useEffect(() => {
    if (!waiting) return undefined
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshProfile()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [waiting, refreshProfile])

  // Loading = the first check is not done, OR signed in but the profile has not arrived yet
  const loading = initializing || (Boolean(session) && profileUserId !== session.user.id)

  const value = useMemo(() => {
    const role = profile?.role ?? null
    const status = profile?.status ?? null
    return {
      session,
      user: session?.user ?? null,
      profile,
      role,
      status,
      isApproved: status === 'active',
      isStaff: STAFF_ROLES.includes(role),
      isAdmin: role === 'admin',
      loading,
      blocked: status === 'suspended', // an admin has suspended this account
      profileFailed,
      signOut,
      refreshProfile,
    }
  }, [session, profile, loading, profileFailed, signOut, refreshProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}

export default AuthContext
