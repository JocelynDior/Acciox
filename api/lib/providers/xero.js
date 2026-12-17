// api/lib/providers/xero.js (Phase 11, ONCE)
// Xero (OAuth 2.0, read only). Keys come from Render: XERO_CLIENT_ID and XERO_CLIENT_SECRET.
// Redirect address to register in developer.xero.com:  <API_URL>/api/connectors/xero/callback
//
// Scopes: Xero apps created from March 2026 must use the narrow ("granular") scopes below.
// If Xero tells you a scope is invalid for your app, set XERO_SCOPES on Render with the list it shows.
import { env } from '../env.js'
import { ProviderError, basicAuth, expiryFrom, isoDate, redirectUriFor, requestJson } from './index.js'

const AUTH_URL = 'https://login.xero.com/identity/connect/authorize'
const TOKEN_URL = 'https://identity.xero.com/connect/token'
const CONNECTIONS_URL = 'https://api.xero.com/connections'
const API = 'https://api.xero.com/api.xro/2.0'

const DEFAULT_SCOPES = [
  'offline_access', // gives us a refresh token
  'accounting.settings.read', // chart of accounts
  'accounting.banktransactions.read', // money in and out
  'accounting.invoices.read', // sales invoices
]
const scopes = () => (env.XERO_SCOPES ? env.XERO_SCOPES.split(/\s+/).filter(Boolean) : DEFAULT_SCOPES)

const isConfigured = () => Boolean(env.XERO_CLIENT_ID && env.XERO_CLIENT_SECRET)

function requireConfigured() {
  if (!isConfigured()) {
    throw new ProviderError('Xero is not set up yet: XERO_CLIENT_ID and XERO_CLIENT_SECRET are missing on the server', {
      code: 'not_configured',
    })
  }
}

// ---- sign-in ---------------------------------------------------------------------------------

const authUrl = (state) => {
  requireConfigured()
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: env.XERO_CLIENT_ID,
    redirect_uri: redirectUriFor('xero'),
    scope: scopes().join(' '),
    state,
  })
  return `${AUTH_URL}?${params}`
}

async function tokenRequest(fields) {
  requireConfigured()
  const json = await requestJson(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: basicAuth(env.XERO_CLIENT_ID, env.XERO_CLIENT_SECRET),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(fields).toString(),
  })
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token,
    expiresAt: expiryFrom(json.expires_in),
  }
}

async function exchangeCode(code) {
  const tokens = await tokenRequest({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUriFor('xero'),
  })
  // One sign-in can cover several Xero organisations. V1 connects the first one the admin allowed.
  const tenants = await requestJson(CONNECTIONS_URL, { headers: { Authorization: `Bearer ${tokens.accessToken}` } })
  const org = (Array.isArray(tenants) ? tenants : []).find((t) => t.tenantType === 'ORGANISATION') ?? tenants?.[0]
  if (!org?.tenantId) throw new ProviderError('Xero did not share any organisation with this app')
  return { ...tokens, tenantRef: org.tenantId }
}

async function refresh(conn) {
  try {
    return await tokenRequest({ grant_type: 'refresh_token', refresh_token: conn.refreshToken })
  } catch (err) {
    // A refresh token that Xero refuses (expired, already used, access removed) means: sign in again.
    if (err instanceof ProviderError && (err.status === 400 || err.status === 401)) {
      throw new ProviderError('The Xero connection has expired. Connect it again.', { code: 'reauth_required', status: err.status })
    }
    throw err
  }
}

// ---- reading data ----------------------------------------------------------------------------

const api = (conn, pathAndQuery, extraHeaders = {}) =>
  requestJson(`${API}/${pathAndQuery}`, {
    headers: { Authorization: `Bearer ${conn.accessToken}`, 'xero-tenant-id': conn.tenantRef, ...extraHeaders },
  })

// Xero pages hold 100 rows. Stop at a safe limit so a runaway loop can never happen.
async function getAllPages(conn, resource, key, params, since) {
  const headers = since ? { 'If-Modified-Since': new Date(since).toISOString().slice(0, 19) } : {}
  const rows = []
  for (let page = 1; page <= 100; page++) {
    const qs = new URLSearchParams({ ...params, page: String(page) })
    const json = await api(conn, `${resource}?${qs}`, headers)
    const batch = json[key] ?? []
    rows.push(...batch)
    if (batch.length < 100) break
  }
  return rows
}

// Xero "Class" -> the plain account types we store
const ACCOUNT_TYPES = { ASSET: 'asset', LIABILITY: 'liability', EQUITY: 'equity', REVENUE: 'income', EXPENSE: 'expense' }

async function fetchAccounts(conn) {
  const json = await api(conn, 'Accounts')
  return (json.Accounts ?? [])
    .filter((a) => a.Code && a.Status !== 'ARCHIVED')
    .map((a) => ({
      code: String(a.Code),
      name: a.Name ?? String(a.Code),
      type: ACCOUNT_TYPES[a.Class] ?? 'expense',
    }))
}

async function fetchTransactions(conn, { since } = {}) {
  const rows = await getAllPages(conn, 'BankTransactions', 'BankTransactions', {}, since)
  return rows
    .filter((t) => t.BankTransactionID && t.Status !== 'DELETED')
    .map((t) => {
      const spend = String(t.Type ?? '').startsWith('SPEND')
      const total = Number(t.Total) || 0
      return {
        externalId: t.BankTransactionID,
        date: isoDate(t.DateString ?? t.Date),
        description: t.Reference || t.Contact?.Name || t.LineItems?.[0]?.Description || t.Type || 'Bank transaction',
        amount: spend ? -Math.abs(total) : Math.abs(total), // money out is negative, money in is positive
        currency: t.CurrencyCode ?? null,
        accountCode: t.LineItems?.[0]?.AccountCode ?? null,
      }
    })
    .filter((t) => t.date)
}

function invoiceStatus(inv, today) {
  switch (inv.Status) {
    case 'PAID':
      return 'paid'
    case 'AUTHORISED': {
      const due = isoDate(inv.DueDateString ?? inv.DueDate)
      return due && due < today && Number(inv.AmountDue) > 0 ? 'overdue' : 'sent'
    }
    default:
      return 'draft' // DRAFT and SUBMITTED are not yet sent to the customer
  }
}

async function fetchInvoices(conn, { since } = {}) {
  // Sales invoices only (what the customer owes us). Bills we owe are not part of V1.
  const rows = await getAllPages(conn, 'Invoices', 'Invoices', { where: 'Type=="ACCREC"' }, since)
  const today = new Date().toISOString().slice(0, 10)
  return rows
    .filter((i) => i.InvoiceID && i.Status !== 'DELETED' && i.Status !== 'VOIDED')
    .map((i) => ({
      externalId: i.InvoiceID,
      number: i.InvoiceNumber || i.Reference || i.InvoiceID.slice(0, 8),
      customer: i.Contact?.Name ?? 'Unknown customer',
      issue_date: isoDate(i.DateString ?? i.Date),
      due_date: isoDate(i.DueDateString ?? i.DueDate),
      total: Number(i.Total) || 0,
      status: invoiceStatus(i, today),
    }))
    .filter((i) => i.issue_date)
}

export default {
  id: 'xero',
  label: 'Xero',
  isConfigured,
  authUrl,
  exchangeCode,
  refresh,
  fetchAccounts,
  fetchTransactions,
  fetchInvoices,
}
