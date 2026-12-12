// src/supabase/client.js (Phase 5, ONCE)
// The browser's Supabase client. It uses the public anon key only: the database rules (RLS) decide
// what each signed-in person can read. The master (service role) key lives on Render and never here.
import { createClient } from '@supabase/supabase-js'
import { env } from '../config/env'

export const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true, // keeps the sign-in after a page refresh
    autoRefreshToken: true,
    detectSessionInUrl: true, // needed for the "forgot password" link in the email (Phase 8)
    storageKey: 'acciox_session',
  },
})

export default supabase
