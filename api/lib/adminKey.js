// api/lib/adminKey.js (Phase 4, ONCE)
// Admin key check and short-lived signed tickets.
//   checkAdminKey(supplied)         constant-time compare against ADMIN_KEY
//   signTicket(payload, ttlSeconds) proof that something was verified (admin key entered, OAuth state ...)
//   verifyTicket(ticket)            -> payload, or null if forged, tampered or expired
// A ticket is NOT a login. It only proves one narrow fact for a few minutes.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { env } from './env.js'

const sha256 = (value) => createHash('sha256').update(value).digest()

export const checkAdminKey = (supplied) => {
  if (typeof supplied !== 'string' || supplied.length === 0) return false
  // Hash both sides first so the compare always sees 32 bytes, whatever was typed.
  return timingSafeEqual(sha256(supplied), sha256(env.ADMIN_KEY))
}

// The signing key is derived from ENCRYPTION_SECRET with its own label, so tickets
// and token encryption never share a key.
let cachedKey
const ticketKey = () => (cachedKey ??= createHmac('sha256', env.ENCRYPTION_SECRET).update('acciox-ticket-v1').digest())

const sign = (body) => createHmac('sha256', ticketKey()).update(body).digest('base64url')

export const signTicket = (payload, ttlSeconds) => {
  if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) throw new Error('ttlSeconds must be a positive number')
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds })).toString('base64url')
  return `${body}.${sign(body)}`
}

export const verifyTicket = (ticket) => {
  if (typeof ticket !== 'string') return null
  const parts = ticket.split('.')
  if (parts.length !== 2) return null
  const [body, sig] = parts
  const expected = sign(body)
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) return null
    return payload
  } catch {
    return null
  }
}
