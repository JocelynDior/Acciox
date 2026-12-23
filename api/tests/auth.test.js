// api/tests/auth.test.js (Phase 20)
// The two sign-in doors never mix, new accounts are always pending, and errors give nothing away.
// Supabase is replaced by stand-ins, so no real project is needed.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { loginWithPassword, registerClient, registerStaff, FAIL } from '../lib/authService.js'
import { requireApproved } from '../middleware/requireApproved.js'
import { env } from '../lib/env.js'

const state = vi.hoisted(() => ({ profile: null, signInError: null, upserted: null, signUps: 0 }))

// The reply must be checked the way real users will get it, with the temporary debug details switched off.
vi.mock('../lib/env.js', async (importOriginal) => {
  const original = await importOriginal()
  return { ...original, env: { ...original.env, debugErrors: false } }
})

vi.mock('../lib/audit.js', () => ({ writeAudit: async () => {} }))

vi.mock('../lib/supabaseAdmin.js', () => {
  const profiles = () => {
    const query = {
      select: () => query,
      eq: () => query,
      maybeSingle: async () => ({ data: state.profile, error: null }),
      upsert: (row) => { state.upserted = row; return query },
      single: async () => ({ data: state.upserted, error: null }),
    }
    return query
  }
  return {
    supabaseAdmin: { from: profiles, auth: { admin: { deleteUser: async () => ({}) } } },
    createAnonClient: () => ({
      auth: {
        signInWithPassword: async () =>
          state.signInError ? { data: {}, error: state.signInError } : { data: { session: { access_token: 't' }, user: { id: 'u1' } }, error: null },
        signUp: async () => { state.signUps += 1; return { data: { session: { access_token: 't' }, user: { id: 'u1' } }, error: null } },
      },
    }),
  }
})

const account = (role, status = 'active') => ({ id: 'u1', email: 'a@b.com', role, status })
const signIn = (extra = {}) => loginWithPassword({ identifier: 'a@b.com', password: 'password123', ...extra })
const staff = (role) => ({ adminKey: env.ADMIN_KEY, role })

beforeEach(() => {
  Object.assign(state, { profile: account('client'), signInError: null, upserted: null, signUps: 0 })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('the client door', () => {
  it('lets a client in', async () => {
    expect((await signIn()).profile.role).toBe('client')
  })

  it('refuses every staff account', async () => {
    for (const role of ['admin', 'accountant', 'bookkeeper']) {
      state.profile = account(role)
      expect(await signIn()).toEqual(FAIL)
    }
  })
})

describe('the staff door', () => {
  it('lets staff in with the key and the right role', async () => {
    state.profile = account('accountant')
    expect((await signIn(staff('accountant'))).profile.role).toBe('accountant')
  })

  it('refuses a client, even with the key', async () => {
    expect(await signIn(staff('client'))).toEqual(FAIL)
    expect(await signIn(staff('admin'))).toEqual(FAIL)
  })

  it('refuses a wrong or empty key, and a role that does not match', async () => {
    state.profile = account('accountant')
    expect(await signIn({ adminKey: 'wrong', role: 'accountant' })).toEqual(FAIL)
    expect(await signIn({ adminKey: '', role: 'accountant' })).toEqual(FAIL)
    expect(await signIn(staff('admin'))).toEqual(FAIL)
  })
})

describe('errors are generic', () => {
  it('a wrong password and an unknown username look the same', async () => {
    state.signInError = { status: 400, message: 'Invalid login credentials' }
    const wrongPassword = await signIn()
    state.signInError = null
    state.profile = null
    const unknownUser = await loginWithPassword({ identifier: 'nobody', password: 'password123' })
    expect(wrongPassword).toEqual(FAIL)
    expect(unknownUser).toEqual(FAIL)
  })
})

describe('pending and suspended accounts', () => {
  it('sign-up always starts as pending, and a client sign-up is always a client', async () => {
    state.profile = null
    const result = await registerClient({ email: 'New@B.com', password: 'password123', role: 'admin', status: 'active' })
    expect(result.status).toBe(201)
    expect(state.upserted).toMatchObject({ role: 'client', status: 'pending', email: 'new@b.com' })
  })

  it('staff sign-up needs the key and is pending too', async () => {
    state.profile = null
    expect(await registerStaff({ email: 'a@b.com', password: 'password123', role: 'admin', adminKey: 'wrong' })).toEqual(FAIL)
    expect(state.signUps).toBe(0)
    await registerStaff({ email: 'a@b.com', password: 'password123', role: 'admin', adminKey: env.ADMIN_KEY })
    expect(state.upserted).toMatchObject({ role: 'admin', status: 'pending' })
  })

  it('a suspended account cannot sign in', async () => {
    state.profile = account('client', 'suspended')
    expect((await signIn()).status).toBe(403)
  })

  it('only approved accounts pass requireApproved', () => {
    const run = (user) => {
      const res = { code: 200, body: null, status(c) { this.code = c; return this }, json(b) { this.body = b; return this } }
      let passed = false
      requireApproved({ user }, res, () => { passed = true })
      return { passed, ...res }
    }
    expect(run({ status: 'active' }).passed).toBe(true)
    expect(run({ status: 'pending' })).toMatchObject({ passed: false, code: 403 })
    expect(run({ status: 'pending' }).body.code).toBe('pending_approval')
    expect(run(undefined)).toMatchObject({ passed: false, code: 401 })
  })
})
