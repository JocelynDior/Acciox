// api/tests/crypto.test.js (Phase 20)
// Encrypt then decrypt, and make sure any tampering is detected. Uses the test secrets from lib/env.js.
import { describe, it, expect } from 'vitest'
import { encrypt, decrypt } from '../lib/crypto.js'

// change one byte inside a base64 part, so the value is still well formed but different
const flip = (value, index) => {
  const parts = value.split(':')
  const bytes = Buffer.from(parts[index], 'base64')
  bytes[0] ^= 1
  parts[index] = bytes.toString('base64')
  return parts.join(':')
}

describe('crypto', () => {
  it('decrypts what it encrypted', () => {
    for (const plain of ['sk-secret-123', '', 'Müller & Sons — R 1 000', 'x'.repeat(5000)]) {
      expect(decrypt(encrypt(plain))).toBe(plain)
    }
  })

  it('never contains the plain text and never repeats', () => {
    const a = encrypt('my-api-key')
    const b = encrypt('my-api-key')
    expect(a).not.toContain('my-api-key')
    expect(a).not.toBe(b)
    expect(a.startsWith('v1:')).toBe(true)
  })

  it('rejects a changed iv, tag or data', () => {
    const value = encrypt('my-api-key')
    for (const index of [1, 2, 3]) {
      expect(() => decrypt(flip(value, index))).toThrow('Invalid encrypted value')
    }
  })

  it('rejects values it did not make', () => {
    for (const bad of ['', 'hello', 'v2:a:b:c', 'v1:only:two']) {
      expect(() => decrypt(bad)).toThrow('Invalid encrypted value')
    }
  })

  it('only encrypts strings', () => {
    expect(() => encrypt(42)).toThrow('encrypt expects a string')
    expect(() => encrypt(undefined)).toThrow('encrypt expects a string')
  })
})
