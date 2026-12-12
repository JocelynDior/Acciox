// src/supabase/authHelpers.js (Phase 5, ONCE)
// login(), logout(), getProfile(), homeRouteFor(profile).
// Signing in is a SERVER call (POST /api/auth/login, built in Phase 8). The server checks the password
// (and the admin key for staff) and sends back the session, which is handed to Supabase here.
import { supabase } from './client'
import { apiFetch } from '../api/apiClient'
import { ROLE_HOME } from '../../shared/roles'

export const PROFILE_COLUMNS =
  'id, name, username, email, role, status, avatar_key, avatar_url, preferred_language, preferred_theme'

// Hands a session { access_token, refresh_token } from the server to Supabase so this browser stays signed in.
// Phase 8 sign-up forms use it too, because sign-up also answers with a session.
export async function applySession(session) {
  if (!session?.access_token || !session?.refresh_token) throw new Error('Could not start your session. Please try again.')
  const { error } = await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })
  if (error) throw new Error('Could not start your session. Please try again.')
}

// Client door: login({ identifier, password })
// Staff door:  login({ identifier, password, adminKey, role })   (the key is required every time)
// Returns the profile. Throws the server's message when the details are wrong.
export async function login({ identifier, password, adminKey, role } = {}) {
  const body = { identifier, password }
  if (adminKey) {
    body.adminKey = adminKey
    body.role = role
  }
  const { session, profile } = await apiFetch('/api/auth/login', { method: 'POST', body })
  await applySession(session)
  return profile
}

// The signed-in person's profile row, or null if there is none. Throws if the database cannot be reached.
export async function getProfile(userId) {
  const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle()
  if (error) throw error
  return data
}

// Where a person lands: no profile -> /login, waiting for approval -> /pending-approval, otherwise their own home.
// (A suspended account goes to its home too, where the route guard shows the "account blocked" screen.)
export function homeRouteFor(profile) {
  if (!profile || !ROLE_HOME[profile.role]) return '/login'
  if (profile.status === 'pending') return '/pending-approval'
  return ROLE_HOME[profile.role]
}

export async function logout() {
  try {
    await supabase.auth.signOut()
  } finally {
    // Things kept on this device belong to the last person, so they go with them
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith('acciox_active_company') || k === 'acciox_last_activity')
        .forEach((k) => localStorage.removeItem(k))
    } catch {
      /* private mode: nothing was stored */
    }
  }
}
