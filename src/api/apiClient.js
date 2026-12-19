// src/api/apiClient.js (Phase 5, ONCE)
// Talks to the Acciox server on Render and attaches the signed-in person's login token.
//   const data = await apiFetch('/api/proposals?status=pending')
//   await apiFetch('/api/proposals/123/approve', { method: 'POST', body: { note: 'ok' } })
//   await apiStream('/api/ai/chat', { body, signal, onChunk: (text) => ... })
// A failed call throws an ApiError whose message is safe to show, plus .status and .code
// (for example code 'pending_approval' when the account is still waiting for an admin).
import { supabase } from '../supabase/client'
import { env } from '../config/env'

export class ApiError extends Error {
  constructor(message, status = 0, code = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const OFFLINE_MESSAGE = 'Cannot reach the server. It may be waking up, please try again in a moment.'

// Developer help. Set VITE_DEBUG_ERRORS=true in Vercel to see more detail on screen. Leave it unset for real users.
const DEBUG = import.meta.env.VITE_DEBUG_ERRORS === 'true'

async function authHeaders() {
  // getSession() refreshes an expired token by itself
  const { data } = await supabase.auth.getSession()
  const token = data?.session?.access_token
  return token ? { Authorization: `Bearer ${token}` } : {}
}

async function request(path, { method = 'GET', body, signal } = {}) {
  if (typeof path !== 'string' || !path.startsWith('/')) throw new Error('apiFetch path must start with "/"')
  try {
    return await fetch(`${env.API_URL}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    const hint = DEBUG
      ? ` [debug: ${method} ${env.API_URL}${path} failed (${err?.message ?? 'network error'}). Check VITE_API_URL, that the Render service is live, and that ALLOWED_ORIGINS on Render equals ${window.location.origin}]`
      : ''
    throw new ApiError(OFFLINE_MESSAGE + hint, 0, 'network')
  }
}

async function failure(res) {
  const data = await res.json().catch(() => ({}))
  // `debug` only arrives when the server runs with DEBUG_ERRORS=true, so real users never see it.
  const detail = data.debug ? ` [debug: ${data.debug}]` : DEBUG ? ` [debug: HTTP ${res.status} from ${res.url}]` : ''
  return new ApiError((data.error || `Request failed (${res.status})`) + detail, res.status, data.code ?? null)
}

export async function apiFetch(path, options = {}) {
  const res = await request(path, options)
  if (!res.ok) throw await failure(res)
  return res.json().catch(() => ({})) // an empty reply (204) is fine
}

// For endpoints that stream plain text, such as the AI chat. Calls onChunk(text) as pieces arrive.
export async function apiStream(path, { body, signal, onChunk } = {}) {
  const res = await request(path, { method: 'POST', body, signal })
  if (!res.ok) throw await failure(res)
  if (!res.body) return
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    onChunk?.(decoder.decode(value, { stream: true }))
  }
}
