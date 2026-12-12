// api/lib/supabaseAdmin.js (Phase 4, ONCE)
// Three ways to talk to Supabase from the server:
//   supabaseAdmin           service-role client. Skips database rules. ONLY for admin actions
//                           (approve or delete users, store encrypted tokens, write audit rows).
//   createUserClient(token) acts AS the signed-in user, so the database rules (RLS) apply.
//   createAnonClient()      anon key, used to sign people in with a password.
import { createClient } from '@supabase/supabase-js'
import { env } from './env.js'

const serverOptions = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
}

export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, serverOptions)

export function createUserClient(accessToken) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    ...serverOptions,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  })
}

export function createAnonClient() {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, serverOptions)
}
