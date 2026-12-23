// api/tests/adminKey.test.js (Phase 20)
// The right key is accepted, wrong ones are rejected, and tickets expire.
import { describe, it, expect, vi, afterEach } from 'vitest'
import { checkAdminKey, signTicket, verifyTicket } from '../lib/adminKey.js'
import { env } from '../lib/env.js'

afterEach(() => vi.useRealTimers())

describe('checkAdminKey', () => {
  it('accepts the configured key', () => {
    expect(checkAdminKey(env.ADMIN_KEY)).toBe(true)
  })

  it('rejects anything else', () => {
    for (const wrong of ['', 'wrong', env.ADMIN_KEY + 'x', env.ADMIN_KEY.slice(0, -1), env.ADMIN_KEY.toUpperCase(), undefined, null, 123, {}]) {
      expect(checkAdminKey(wrong)).toBe(false)
    }
  })
})

describe('tickets', () => {
  it('gives the payload back while valid', () => {
    const ticket = signTicket({ purpose: 'admin', userId: 'u1' }, 60)
    expect(verifyTicket(ticket)).toMatchObject({ purpose: 'admin', userId: 'u1' })
  })

  it('expires', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    const ticket = signTicket({ purpose: 'admin' }, 60)
    vi.setSystemTime(new Date('2026-01-01T00:00:59Z'))
    expect(verifyTicket(ticket)).not.toBeNull()
    vi.setSystemTime(new Date('2026-01-01T00:01:02Z'))
    expect(verifyTicket(ticket)).toBeNull()
  })

  it('rejects a tampered ticket', () => {
    const ticket = signTicket({ purpose: 'admin' }, 60)
    const middle = Math.floor(ticket.length / 2)
    const swapped = ticket[middle] === 'A' ? 'B' : 'A'
    expect(verifyTicket(ticket.slice(0, middle) + swapped + ticket.slice(middle + 1))).toBeNull()
    for (const bad of ['', 'abc', 'a.b.c', undefined, null]) expect(verifyTicket(bad)).toBeNull()
  })

  it('needs a positive lifetime', () => {
    expect(() => signTicket({}, 0)).toThrow('ttlSeconds must be a positive number')
    expect(() => signTicket({}, -5)).toThrow('ttlSeconds must be a positive number')
  })
})
