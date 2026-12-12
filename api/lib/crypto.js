// api/lib/crypto.js (Phase 4, ONCE)
// AES-256-GCM encryption for plug-in tokens (Xero, QuickBooks).
// Packed format: "v1:<iv>:<tag>:<cipher>", each part base64. A fresh random iv is used every time.
// The 32-byte key is derived from ENCRYPTION_SECRET, which only lives on Render.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'
import { env } from './env.js'

const VERSION = 'v1'
const ALGO = 'aes-256-gcm'
const SALT = 'acciox-token-encryption-v1' // fixed, so the same secret always gives the same key

let cachedKey
function getKey() {
  if (!cachedKey) cachedKey = scryptSync(env.ENCRYPTION_SECRET, SALT, 32)
  return cachedKey
}

export const encrypt = (plain) => {
  if (typeof plain !== 'string') throw new Error('encrypt expects a string')
  const iv = randomBytes(12)
  const cipher = createCipheriv(ALGO, getKey(), iv)
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return [VERSION, iv.toString('base64'), tag.toString('base64'), data.toString('base64')].join(':')
}

export const decrypt = (packed) => {
  const parts = typeof packed === 'string' ? packed.split(':') : []
  if (parts.length !== 4 || parts[0] !== VERSION) throw new Error('Invalid encrypted value')
  const [, ivB64, tagB64, dataB64] = parts
  const decipher = createDecipheriv(ALGO, getKey(), Buffer.from(ivB64, 'base64'))
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'))
  try {
    return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8')
  } catch {
    // wrong key or tampered data: never reveal why
    throw new Error('Invalid encrypted value')
  }
}
