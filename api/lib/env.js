// api/lib/env.js (Phase 4, ONCE)
// Reads and checks every environment variable when the server starts.
// If something required is missing the server stops and names the variable (never its value).
import 'dotenv/config'
import { z } from 'zod'

const isTest = Boolean(process.env.VITEST) || process.env.NODE_ENV === 'test'

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().positive().default(3000),

  // Secrets that only live on Render
  ADMIN_KEY: z.string().min(32, 'must be at least 32 characters'),
  ENCRYPTION_SECRET: z.string().min(32, 'must be at least 32 characters'),

  // Supabase
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),

  // Developer help: when 'true' the server adds the real reason to failed replies. Keep it 'false' (or unset) for real users.
  DEBUG_ERRORS: z.enum(['true', 'false']).default('false'),

  // Website addresses
  ALLOWED_ORIGINS: z.string().default('http://localhost:5173'),
  APP_URL: z.string().url().default('http://localhost:5173'),
  // This server's own public address (Render). Xero and QuickBooks send people back here after sign-in.
  API_URL: z.string().url().optional(),

  // AI (needed from Phase 12; optional now so the server can start without them)
  AI_PROVIDER: z.enum(['gemini', 'openai_compatible']).default('gemini'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  AI_BASE_URL: z.string().optional(),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),

  // Plug-ins (needed from Phase 11; optional now)
  XERO_CLIENT_ID: z.string().optional(),
  XERO_CLIENT_SECRET: z.string().optional(),
  XERO_SCOPES: z.string().optional(), // space separated; only set this if Xero asks for different scopes
  QBO_CLIENT_ID: z.string().optional(),
  QBO_CLIENT_SECRET: z.string().optional(),
  QBO_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
}).superRefine((v, ctx) => {
  // In production the website addresses must be set on purpose, not left at the local defaults.
  if (v.NODE_ENV === 'production') {
    for (const key of ['ALLOWED_ORIGINS', 'APP_URL']) {
      if (!process.env[key]) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'must be set in production' })
      }
    }
  }
})

// Throwaway values so tests can import server code without a real .env. Never used outside tests.
const TEST_DEFAULTS = {
  ADMIN_KEY: 'test-admin-key-test-admin-key-test-admin-key',
  ENCRYPTION_SECRET: 'test-encryption-secret-test-encryption-secret',
  SUPABASE_URL: 'http://localhost:54321',
  SUPABASE_ANON_KEY: 'test-anon-key-test-anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-key-test-service-key',
}

export function loadEnv(source = process.env) {
  const input = isTest ? { ...TEST_DEFAULTS, ...source } : source
  const result = schema.safeParse(input)
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join('.') || '(env)'}: ${i.message}`)
    throw new Error(`Server cannot start. Fix these environment variables on Render:\n${lines.join('\n')}`)
  }
  const e = result.data
  return Object.freeze({
    ...e,
    isProduction: e.NODE_ENV === 'production',
    debugErrors: e.DEBUG_ERRORS === 'true',
    allowedOrigins: e.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
  })
}

let loaded
try {
  loaded = loadEnv()
} catch (err) {
  console.error(err.message) // names the variables only, never their values
  if (isTest) throw err
  process.exit(1)
}

export const env = loaded

if (env.debugErrors && env.isProduction) {
  console.warn('[warning] DEBUG_ERRORS is on: failed replies include the real reason. Switch it off before real users sign up.')
}
