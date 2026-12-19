// api/routes/auth.js (Phase 8, ONCE)
// The open endpoints (no login needed) for signing in and creating accounts. Mounted by server.js by itself.
//   POST /api/auth/admin-key/check    { key }                                     -> 200 { ok: true, ticket } | 401
//   POST /api/auth/login              { identifier, password }                    -> client door  -> 200 { session, profile }
//   POST /api/auth/login              { identifier, password, adminKey, role }    -> staff door (key needed every time)
//   POST /api/auth/register/client    { email, username?, password, name? }       -> 201 { session, profile }  role client, status pending
//   POST /api/auth/register/staff     { email, username?, password, name, role, adminKey } -> 201 { session, profile }  status pending
// Every route is rate limited (10 tries / 15 min / IP). Any failure to sign in says exactly "Incorrect details".
// The ticket from admin-key/check only reveals the staff screens. It is NOT a login.
import { Router } from 'express'
import { z } from 'zod'
import { checkAdminKey, signTicket } from '../lib/adminKey.js'
import { FAIL, EMAIL_RE, PASSWORD_MIN, USERNAME_RE, loginWithPassword, registerClient, registerStaff } from '../lib/authService.js'
import { adminKeyLimiter, loginLimiter } from '../middleware/rateLimits.js'

export const mount = '/api/auth'
export const open = true
export const router = Router()

const TICKET_SECONDS = 5 * 60

const sendFail = (res, result) =>
  res.status(result.status ?? 401).json({ error: result.error ?? FAIL.error, ...(result.debug ? { debug: result.debug } : {}) })

const text = (max) => z.string().max(max)
const emailField = z.string().trim().max(254).regex(EMAIL_RE)
const usernameField = z.string().trim().regex(USERNAME_RE).optional().or(z.literal('').transform(() => undefined))
const passwordField = z.string().min(PASSWORD_MIN).max(128)
const nameField = z.string().trim().min(1).max(100)
const staffRole = z.enum(['admin', 'accountant', 'bookkeeper'])

const adminKeyCheckBody = z.object({ key: text(500).min(1) })
const loginBody = z.object({
  identifier: text(254).min(1),
  password: text(128).min(1),
  adminKey: text(500).optional(),
  role: z.string().max(20).optional(),
})
const clientRegisterBody = z.object({ email: emailField, username: usernameField, password: passwordField, name: nameField.optional() })
const staffRegisterBody = z.object({
  email: emailField,
  username: usernameField,
  password: passwordField,
  name: nameField,
  role: staffRole,
  adminKey: text(500).min(1),
})

router.post('/admin-key/check', adminKeyLimiter, (req, res) => {
  const body = adminKeyCheckBody.safeParse(req.body)
  if (!body.success || !checkAdminKey(body.data.key)) return sendFail(res, FAIL)
  res.json({ ok: true, ticket: signTicket({ purpose: 'staff-door' }, TICKET_SECONDS) })
})

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const body = loginBody.safeParse(req.body)
    if (!body.success) return sendFail(res, FAIL)
    const result = await loginWithPassword(body.data)
    if (result.error) return sendFail(res, result)
    res.json({ session: result.session, profile: result.profile })
  } catch (err) {
    next(err)
  }
})

router.post('/register/client', loginLimiter, async (req, res, next) => {
  try {
    const body = clientRegisterBody.safeParse(req.body)
    if (!body.success) return res.status(400).json({ error: 'Please check your details and try again' })
    const result = await registerClient(body.data)
    if (result.error) return sendFail(res, result)
    if (result.confirmEmail) return res.status(202).json({ confirmEmail: true })
    res.status(201).json({ session: result.session, profile: result.profile })
  } catch (err) {
    next(err)
  }
})

router.post('/register/staff', loginLimiter, async (req, res, next) => {
  try {
    const body = staffRegisterBody.safeParse(req.body)
    // A missing or wrong key looks like any other failed sign-in
    if (!body.success) return sendFail(res, FAIL)
    const result = await registerStaff(body.data)
    if (result.error) return sendFail(res, result)
    if (result.confirmEmail) return res.status(202).json({ confirmEmail: true })
    res.status(201).json({ session: result.session, profile: result.profile })
  } catch (err) {
    next(err)
  }
})
