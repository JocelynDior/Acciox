// src/config/env.js (Phase 2, ONCE)
// Reads the three website variables and fails loudly if one is missing.
// Only VITE_ variables exist in the browser. Secrets live on Render, never here.

const REQUIRED = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'VITE_API_URL']

const raw = import.meta.env

const missing = REQUIRED.filter((name) => !raw[name] || !String(raw[name]).trim())
if (missing.length > 0) {
  throw new Error(
    `Missing environment variable(s): ${missing.join(', ')}. ` +
      'Copy .env.example to .env.local and fill them in (or add them in Vercel).'
  )
}

export const env = {
  SUPABASE_URL: String(raw.VITE_SUPABASE_URL).trim(),
  SUPABASE_ANON_KEY: String(raw.VITE_SUPABASE_ANON_KEY).trim(),
  // no trailing slash, so callers can write `${env.API_URL}/path`
  API_URL: String(raw.VITE_API_URL).trim().replace(/\/+$/, ''),
}

export default env
