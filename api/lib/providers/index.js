// api/lib/providers/index.js (Phase 11, ONCE)
// Finds provider files by id. A new accounting app = ONE new file in this folder, nothing else changes.
//
// A provider file default-exports:
//   {
//     id: 'xero', label: 'Xero',
//     isConfigured: () => boolean,                 // are its keys set on Render?
//     authUrl: (state) => string,
//     exchangeCode: async (code) => ({ accessToken, refreshToken, expiresAt, tenantRef }),
//     refresh: async (conn) => ({ accessToken, refreshToken, expiresAt }),
//     fetchAccounts: async (conn) => [{ code, name, type }],
//     fetchTransactions: async (conn, { since }) => [{ externalId, date, description, amount, currency, accountCode }],
//     fetchInvoices: async (conn, { since }) => [{ externalId, number, customer, issue_date, due_date, total, status }],
//   }
// "conn" is { accessToken, refreshToken, tenantRef, expiresAt } with PLAIN tokens. Only syncService
// decrypts the stored tokens and builds it; the browser never sees any of this.
// V1 is READ ONLY: providers pull data in, they never write to Xero or QuickBooks.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { env } from '../env.js'

const dir = path.dirname(fileURLToPath(import.meta.url))

// code: 'not_configured' | 'token_expired' | 'reauth_required' | 'rate_limited' | 'provider_error'
export class ProviderError extends Error {
  constructor(message, { code = 'provider_error', status, retryAfter } = {}) {
    super(message)
    this.name = 'ProviderError'
    this.code = code
    this.status = status
    this.retryAfter = retryAfter
  }
}

export const providerIds = () =>
  fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.js') && f !== 'index.js')
    .map((f) => f.slice(0, -3))
    .sort()

const cache = new Map()

// Returns the provider object, or null for an unknown id (the route turns that into a 404).
export async function getProvider(id) {
  if (typeof id !== 'string' || !/^[a-z][a-z0-9_]*$/.test(id) || !providerIds().includes(id)) return null
  if (!cache.has(id)) {
    const mod = await import(pathToFileURL(path.join(dir, `${id}.js`)).href)
    cache.set(id, mod.default)
  }
  return cache.get(id)
}

// This server's public address. Set API_URL on Render (for example https://acciox-api.onrender.com).
export const apiBaseUrl = () => (env.API_URL ?? `http://localhost:${env.PORT}`).replace(/\/+$/, '')

// The address to register in the Xero / Intuit developer pages.
export const redirectUriFor = (id) => `${apiBaseUrl()}/api/connectors/${id}/callback`

// ---- helpers the provider files share ----------------------------------------------------------

// fetch + JSON with a timeout and plain errors. Never puts tokens or request bodies into an error message.
export async function requestJson(url, { method = 'GET', headers = {}, body, timeoutMs = 20000 } = {}) {
  let res
  try {
    res = await fetch(url, {
      method,
      headers: { Accept: 'application/json', ...headers },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (err) {
    const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError'
    throw new ProviderError(timedOut ? 'The accounting app took too long to answer' : 'Could not reach the accounting app')
  }

  const text = await res.text()
  let json = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }

  if (res.ok) return json ?? {}

  if (res.status === 401) throw new ProviderError('The accounting app rejected the access token', { code: 'token_expired', status: 401 })
  if (res.status === 429) {
    const retryAfter = Number(res.headers.get('retry-after')) || undefined
    throw new ProviderError('The accounting app asked us to slow down', { code: 'rate_limited', status: 429, retryAfter })
  }
  const detail = json?.error_description || json?.error || json?.Message || json?.message
  throw new ProviderError(
    `The accounting app answered with an error (${res.status})${typeof detail === 'string' ? `: ${detail.slice(0, 160)}` : ''}`,
    { status: res.status },
  )
}

// Turns "2026-03-01", "2026-03-01T00:00:00" or the old "/Date(1772323200000+0000)/" into "YYYY-MM-DD", or null.
export function isoDate(value) {
  if (!value) return null
  let input = value
  if (typeof input === 'string') {
    const plain = /^(\d{4}-\d{2}-\d{2})/.exec(input)
    if (plain) return plain[1]
    const legacy = /\/Date\((-?\d+)/.exec(input)
    if (!legacy) return null
    input = Number(legacy[1])
  }
  const d = new Date(input)
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10)
}

export const basicAuth = (id, secret) => `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`

// expires_in (seconds) -> an ISO time, with a minute knocked off so we refresh a little early
export const expiryFrom = (expiresInSeconds) =>
  new Date(Date.now() + (Number(expiresInSeconds) || 1800) * 1000 - 60_000).toISOString()
