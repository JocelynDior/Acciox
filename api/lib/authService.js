// api/lib/authService.js (Phase 8, ONCE)
// The rules for signing in and creating accounts. routes/auth.js only checks the shape of the request and calls these.
//   loginWithPassword({ identifier, password, adminKey, role })   two doors that never mix (see below)
//   registerClient({ email, username, password, name })           always role client, status pending
//   registerStaff({ email, username, password, name, role, adminKey })   needs the Admin key, status pending
// Every failure to sign in returns the SAME answer (FAIL), so nobody can probe which emails, usernames or keys exist.
// Sign-up can never choose a status: the account always starts as "pending" until an admin approves it.
import { checkAdminKey } from './adminKey.js'
import { createAnonClient, supabaseAdmin } from './supabaseAdmin.js'
import { writeAudit } from './audit.js'
import { STAFF_ROLES } from '../../shared/roles.js'
import { env } from './env.js'

export const FAIL = Object.freeze({ status: 401, error: 'Incorrect details' })
const SUSPENDED = Object.freeze({ status: 403, error: 'This account is suspended' })
const CANNOT_CREATE = Object.freeze({ status: 400, error: 'We could not create the account' })
const USERNAME_TAKEN = Object.freeze({ status: 409, error: 'That username is taken' })
const TOO_MANY = Object.freeze({ status: 429, error: 'Too many attempts, please try again later' })

// Always writes the real reason to the server log (Render, private). Adds it to the reply as `debug` ONLY when
// env.debugErrors is true (see api/lib/env.js). TEMPORARY: sign-in shows it too while you build; switch it off with the one flag.
function failWith(base, step, err, expose = true) {
  const status = err?.status ? ` HTTP ${err.status}` : ''
  const code = err?.code ? ` code=${err.code}` : ''
  const message = err?.message ?? String(err ?? 'unknown')
  console.error(`[auth] ${step} failed:${status}${code} ${message}`)
  if (!env.debugErrors || !expose) return base
  return { ...base, debug: `${step}: ${message}${code}${status}`.trim() }
}

// A refused sign-in that is not a Supabase error (wrong door, no profile...). Logged always; its reason is added to the reply
// only while env.debugErrors is true (TEMPORARY, see api/lib/env.js).
function deny(step, detail) {
  console.error(`[auth] sign-in refused at ${step}: ${detail}`)
  return env.debugErrors ? { ...FAIL, debug: `${step}: ${detail}` } : FAIL
}

// The same rules the website checks (ClientRegisterForm.jsx)
export const PASSWORD_MIN = 8
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const USERNAME_RE = /^[a-zA-Z0-9_.]{3,30}$/

const PROFILE_COLUMNS = 'id, name, email, username, role, status, avatar_key, avatar_url, preferred_language, preferred_theme'

export async function getProfile(userId) {
  const { data } = await supabaseAdmin.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle()
  return data ?? null
}

// An email stays an email; anything else is a username and is turned into its email. null = no such person.
// Usernames are stored in lower case, so lookups are not case sensitive.
export async function resolveEmail(identifier) {
  const value = String(identifier ?? '').trim()
  if (!value) return null
  if (value.includes('@')) return value.toLowerCase()
  const { data } = await supabaseAdmin.from('profiles').select('email').eq('username', value.toLowerCase()).maybeSingle()
  return data?.email ?? null
}

// Two doors that never mix:
//   client door (no adminKey)   only client accounts get in
//   staff door  (adminKey)      the key is needed EVERY time, and only admin / accountant / bookkeeper accounts get in,
//                               and the role chosen on the form must match the account
export async function loginWithPassword({ identifier, password, adminKey, role }) {
  const staffDoor = adminKey !== undefined
  if (staffDoor && !checkAdminKey(adminKey)) return deny('admin key', 'the key typed does not match ADMIN_KEY on Render')

  const email = await resolveEmail(identifier)
  if (!email) return deny('finding the account', `no profile has the username "${String(identifier ?? '').trim()}" (use the email, or check the username)`)
  if (typeof password !== 'string' || !password) return deny('password', 'no password was sent')

  const anon = createAnonClient()
  const { data, error } = await anon.auth.signInWithPassword({ email, password })
  if (error || !data?.session || !data?.user) {
    if (error?.status === 429) return TOO_MANY
    return failWith(FAIL, 'sign-in (Supabase)', error ?? new Error('no session returned'))
  }

  const profile = await getProfile(data.user.id)
  if (!profile) return deny('profile lookup', `signed in, but there is no profiles row for user ${data.user.id}`)
  if (staffDoor !== STAFF_ROLES.includes(profile.role)) {
    // clients cannot use the staff door and the other way round
    return deny('login door', staffDoor ? `this is the staff door but the account role is "${profile.role}"` : `the account role is "${profile.role}", which must sign in through the staff door`)
  }
  if (staffDoor && role !== profile.role) return deny('staff role', `the form says "${role}" but the account role is "${profile.role}"`)
  if (profile.status === 'suspended') return SUSPENDED

  if (staffDoor) await writeAudit(profile.id, 'auth.staff_login', 'profiles', profile.id, { role: profile.role })
  return { session: data.session, profile } // pending accounts DO get a session (they may chat and use the AI)
}

// Creates the sign-in, then writes the profile with the status forced to "pending".
async function createAccount({ email, username, password, name, role }) {
  const cleanEmail = String(email).trim().toLowerCase()
  const cleanUsername = username ? String(username).trim().toLowerCase() : null
  const cleanName = (name && String(name).trim()) || cleanEmail.split('@')[0]

  if (cleanUsername) {
    const { data: taken } = await supabaseAdmin.from('profiles').select('id').eq('username', cleanUsername).maybeSingle()
    if (taken) return USERNAME_TAKEN
  }

  const anon = createAnonClient()
  const { data, error } = await anon.auth.signUp({
    email: cleanEmail,
    password,
    options: { data: { name: cleanName, username: cleanUsername } },
  })
  if (error) return error.status === 429 ? TOO_MANY : failWith(CANNOT_CREATE, 'sign-up (Supabase auth)', error) // "already registered" gets the same words as any other problem
  if (!data?.user) return failWith(CANNOT_CREATE, 'sign-up (Supabase auth)', new Error('Supabase returned no user'))

  // Confirm-email switched on in Supabase: the person must click the link first, so there is no session yet.
  if (!data.session) {
    if (!data.user.identities || data.user.identities.length === 0) return { status: 202, confirmEmail: true } // address already in use: say nothing different
    return { status: 202, confirmEmail: true }
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .upsert({ id: data.user.id, email: cleanEmail, name: cleanName, username: cleanUsername, role, status: 'pending' }, { onConflict: 'id' })
    .select(PROFILE_COLUMNS)
    .single()

  if (profileError) {
    // Undo the half-made account so the email can be used again
    await supabaseAdmin.auth.admin.deleteUser(data.user.id).catch(() => {})
    return profileError.code === '23505' ? USERNAME_TAKEN : failWith(CANNOT_CREATE, 'saving the profile (database)', profileError)
  }

  return { status: 201, session: data.session, profile }
}

export async function registerClient({ email, username, password, name }) {
  const result = await createAccount({ email, username, password, name, role: 'client' })
  if (result.status === 201) await writeAudit(result.profile.id, 'auth.register_client', 'profiles', result.profile.id)
  return result
}

export async function registerStaff({ email, username, password, name, role, adminKey }) {
  if (!checkAdminKey(adminKey) || !STAFF_ROLES.includes(role)) return FAIL
  const result = await createAccount({ email, username, password, name, role })
  if (result.status === 201) await writeAudit(result.profile.id, 'auth.register_staff', 'profiles', result.profile.id, { role })
  return result
}
