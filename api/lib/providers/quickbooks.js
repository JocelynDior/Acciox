// api/lib/providers/quickbooks.js (Phase 11, ONCE)
// QuickBooks Online (Intuit OAuth 2.0, read only). Keys come from Render:
//   QBO_CLIENT_ID, QBO_CLIENT_SECRET, QBO_ENV ('sandbox' now, 'production' later)
// Redirect address to register in developer.intuit.com:  <API_URL>/api/connectors/quickbooks/callback
//
// Unlike Xero, Intuit sends the company id (realmId) back in the callback address together with the code.
// So exchangeCode takes a second argument: the callback's query object. The connectors route passes req.query.
import { env } from '../env.js'
import { ProviderError, basicAuth, expiryFrom, isoDate, redirectUriFor, requestJson } from './index.js'

const AUTH_URL = 'https://appcenter.intuit.com/connect/oauth2'
const TOKEN_URL = 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer'
const SCOPE = 'com.intuit.quickbooks.accounting'
const MINOR_VERSION = '75'
const PAGE_SIZE = 1000

const apiBase = () =>
  env.QBO_ENV === 'production' ? 'https://quickbooks.api.intuit.com' : 'https://sandbox-quickbooks.api.intuit.com'

const isConfigured = () => Boolean(env.QBO_CLIENT_ID && env.QBO_CLIENT_SECRET)

function requireConfigured() {
  if (!isConfigured()) {
    throw new ProviderError('QuickBooks is not set up yet: QBO_CLIENT_ID and QBO_CLIENT_SECRET are missing on the server', {
      code: 'not_configured',
    })
  }
}

// ---- sign-in ---------------------------------------------------------------------------------

const authUrl = (state) => {
  requireConfigured()
  const params = new URLSearchParams({
    client_id: env.QBO_CLIENT_ID,
    response_type: 'code',
    scope: SCOPE,
    redirect_uri: redirectUriFor('quickbooks'),
    state,
  })
  return `${AUTH_URL}?${params}`
}

async function tokenRequest(fields) {
  requireConfigured()
  const json = await requestJson(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: basicAuth(env.QBO_CLIENT_ID, env.QBO_CLIENT_SECRET),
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

async function exchangeCode(code, callbackQuery = {}) {
  const realmId = callbackQuery.realmId
  if (!realmId) throw new ProviderError('QuickBooks did not say which company was connected')
  const tokens = await tokenRequest({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUriFor('quickbooks'),
  })
  return { ...tokens, tenantRef: String(realmId) }
}

async function refresh(conn) {
  try {
    const tokens = await tokenRequest({ grant_type: 'refresh_token', refresh_token: conn.refreshToken })
    // Intuit may hand out a new refresh token; if it does not, the old one stays valid.
    return { ...tokens, refreshToken: tokens.refreshToken || conn.refreshToken }
  } catch (err) {
    if (err instanceof ProviderError && (err.status === 400 || err.status === 401)) {
      throw new ProviderError('The QuickBooks connection has expired. Connect it again.', { code: 'reauth_required', status: err.status })
    }
    throw err
  }
}

// ---- reading data ----------------------------------------------------------------------------

// Runs a QuickBooks query and follows the pages. `entity` is the name of the list in the answer.
async function queryAll(conn, entity, where = '') {
  const rows = []
  for (let start = 1; start < 100 * PAGE_SIZE; start += PAGE_SIZE) {
    const q = `select * from ${entity}${where ? ` where ${where}` : ''} startposition ${start} maxresults ${PAGE_SIZE}`
    const qs = new URLSearchParams({ query: q, minorversion: MINOR_VERSION })
    const json = await requestJson(`${apiBase()}/v3/company/${encodeURIComponent(conn.tenantRef)}/query?${qs}`, {
      headers: { Authorization: `Bearer ${conn.accessToken}` },
    })
    const batch = json.QueryResponse?.[entity] ?? []
    rows.push(...batch)
    if (batch.length < PAGE_SIZE) break
  }
  return rows
}

const changedSince = (since) => (since ? `MetaData.LastUpdatedTime >= '${new Date(since).toISOString()}'` : '')

const CLASSIFICATIONS = { Asset: 'asset', Liability: 'liability', Equity: 'equity', Revenue: 'income', Expense: 'expense' }

async function loadAccounts(conn) {
  return queryAll(conn, 'Account')
}

async function fetchAccounts(conn) {
  const rows = await loadAccounts(conn)
  return rows
    .filter((a) => a.Active !== false)
    .map((a) => ({
      code: String(a.AcctNum || a.Id),
      name: a.Name ?? String(a.AcctNum || a.Id),
      type: CLASSIFICATIONS[a.Classification] ?? 'expense',
    }))
}

// First account mentioned on a line, whatever kind of line it is (expense line, deposit line ...)
function lineAccountId(txn) {
  for (const line of txn.Line ?? []) {
    for (const [key, detail] of Object.entries(line)) {
      if (key.endsWith('Detail') && detail?.AccountRef?.value) return String(detail.AccountRef.value)
    }
  }
  return null
}

// QuickBooks has no single "bank transaction" list, so V1 reads the three that move money:
// Purchase (money out), Deposit (money in) and SalesReceipt (money in).
const MONEY_SOURCES = [
  { entity: 'Purchase', sign: -1, label: 'Expense' },
  { entity: 'Deposit', sign: 1, label: 'Deposit' },
  { entity: 'SalesReceipt', sign: 1, label: 'Sales receipt' },
]

async function fetchTransactions(conn, { since } = {}) {
  // QuickBooks lines point at accounts by internal Id. We store accounts by their number (or Id), so translate.
  const idToCode = new Map((await loadAccounts(conn)).map((a) => [String(a.Id), String(a.AcctNum || a.Id)]))
  const out = []
  for (const { entity, sign, label } of MONEY_SOURCES) {
    const rows = await queryAll(conn, entity, changedSince(since))
    for (const t of rows) {
      const date = isoDate(t.TxnDate)
      if (!t.Id || !date) continue
      const accountId = lineAccountId(t)
      out.push({
        externalId: `${entity}:${t.Id}`,
        date,
        description: t.EntityRef?.name || t.CustomerRef?.name || t.Line?.[0]?.Description || t.PrivateNote || label,
        amount: sign * Math.abs(Number(t.TotalAmt) || 0),
        currency: t.CurrencyRef?.value ?? null,
        accountCode: accountId ? (idToCode.get(accountId) ?? null) : null,
      })
    }
  }
  return out
}

function invoiceStatus(inv, today) {
  const balance = Number(inv.Balance) || 0
  const total = Number(inv.TotalAmt) || 0
  if (total > 0 && balance === 0) return 'paid'
  const due = isoDate(inv.DueDate)
  if (balance > 0 && due && due < today) return 'overdue'
  return 'sent' // QuickBooks has no draft stage for invoices
}

async function fetchInvoices(conn, { since } = {}) {
  const rows = await queryAll(conn, 'Invoice', changedSince(since))
  const today = new Date().toISOString().slice(0, 10)
  return rows
    .filter((i) => i.Id && !String(i.PrivateNote ?? '').toLowerCase().includes('voided'))
    .map((i) => ({
      externalId: String(i.Id),
      number: String(i.DocNumber || `QB-${i.Id}`),
      customer: i.CustomerRef?.name ?? 'Unknown customer',
      issue_date: isoDate(i.TxnDate),
      due_date: isoDate(i.DueDate),
      total: Number(i.TotalAmt) || 0,
      status: invoiceStatus(i, today),
    }))
    .filter((i) => i.issue_date)
}

export default {
  id: 'quickbooks',
  label: 'QuickBooks',
  isConfigured,
  authUrl,
  exchangeCode,
  refresh,
  fetchAccounts,
  fetchTransactions,
  fetchInvoices,
}
