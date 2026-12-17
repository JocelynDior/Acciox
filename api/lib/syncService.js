// api/lib/syncService.js (Phase 11, ONCE)
// The ONLY place stored plug-in tokens are decrypted. Pulls accounts, transactions and invoices from
// Xero / QuickBooks into our tables. V1 is read only: nothing is ever written back to the provider.
//
//   storeConnection({ companyId, providerId, tokens })   saves encrypted tokens (used by the callback)
//   syncConnection({ companyId, providerId, actorId })   -> { added, updated, detail }
//
// How rows are matched (our tables have no "external id" column, and the schema does not change later):
//   accounts      by (company, code)
//   invoices      by (company, number)
//   transactions  by (company, source, date, amount, description). New ones are added, existing ones are left alone.
import { supabaseAdmin } from './supabaseAdmin.js'
import { encrypt, decrypt } from './crypto.js'
import { writeAudit } from './audit.js'
import { getProvider, ProviderError } from './providers/index.js'

// code is a short machine word the website can react to; status is the HTTP status the route should send
export class SyncError extends Error {
  constructor(message, { status = 400, code = 'sync_error' } = {}) {
    super(message)
    this.name = 'SyncError'
    this.status = status
    this.code = code
  }
}

const PAGE = 1000
const CHUNK = 500
const REFRESH_MARGIN_MS = 2 * 60 * 1000
const running = new Set() // one sync per company and provider at a time (this server only)

const dbError = (error) => new Error(`Database error: ${error.message}`)

async function fetchAll(build) {
  const rows = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build().range(from, from + PAGE - 1)
    if (error) throw dbError(error)
    rows.push(...data)
    if (data.length < PAGE) break
  }
  return rows
}

async function insertRows(table, rows, returning = 'id') {
  const out = []
  for (let i = 0; i < rows.length; i += CHUNK) {
    const { data, error } = await supabaseAdmin.from(table).insert(rows.slice(i, i + CHUNK)).select(returning)
    if (error) throw dbError(error)
    out.push(...data)
  }
  return out
}

async function updateRow(table, id, values) {
  const { error } = await supabaseAdmin.from(table).update(values).eq('id', id)
  if (error) throw dbError(error)
}

// ---- storing tokens -----------------------------------------------------------------------------

export async function storeConnection({ companyId, providerId, tokens }) {
  if (!tokens?.accessToken || !tokens?.refreshToken) throw new SyncError('The provider did not return tokens', { status: 502 })
  const values = {
    status: 'connected',
    tenant_ref: tokens.tenantRef ?? null,
    expires_at: tokens.expiresAt ?? null,
    access_token_enc: encrypt(tokens.accessToken),
    refresh_token_enc: encrypt(tokens.refreshToken),
  }
  const { data: existing, error } = await supabaseAdmin
    .from('connector_connections')
    .select('id')
    .eq('company_id', companyId)
    .eq('provider', providerId)
    .maybeSingle()
  if (error) throw dbError(error)

  if (existing) {
    await updateRow('connector_connections', existing.id, values)
    return existing.id
  }
  const [row] = await insertRows('connector_connections', [{ company_id: companyId, provider: providerId, ...values }])
  return row.id
}

// ---- tokens: decrypt, refresh when needed -------------------------------------------------------

async function refreshTokens(row, provider, conn) {
  const fresh = await provider.refresh(conn)
  conn.accessToken = fresh.accessToken
  conn.refreshToken = fresh.refreshToken || conn.refreshToken
  conn.expiresAt = fresh.expiresAt
  // Providers hand out a NEW refresh token each time, so save it straight away.
  await updateRow('connector_connections', row.id, {
    access_token_enc: encrypt(conn.accessToken),
    refresh_token_enc: encrypt(conn.refreshToken),
    expires_at: conn.expiresAt,
    status: 'connected',
  })
}

// Runs a provider call; if the provider says the access token is stale, refresh once and try again.
async function withAuth(row, provider, conn, fn) {
  try {
    return await fn()
  } catch (err) {
    if (err instanceof ProviderError && err.code === 'token_expired') {
      await refreshTokens(row, provider, conn)
      return fn()
    }
    throw err
  }
}

// ---- the three data types -----------------------------------------------------------------------

async function syncAccounts(companyId, fetched) {
  const existing = await fetchAll(() =>
    supabaseAdmin.from('accounts').select('id, code, name, type').eq('company_id', companyId).order('id'),
  )
  const byCode = new Map(existing.map((a) => [a.code, a]))
  const toInsert = []
  let updated = 0

  for (const a of fetched) {
    const found = byCode.get(a.code)
    if (!found) toInsert.push({ company_id: companyId, code: a.code, name: a.name, type: a.type })
    else if (found.name !== a.name || found.type !== a.type) {
      await updateRow('accounts', found.id, { name: a.name, type: a.type })
      updated++
    }
  }
  const inserted = await insertRows('accounts', toInsert, 'id, code')
  for (const row of inserted) byCode.set(row.code, row)

  return { added: inserted.length, updated, codeToId: new Map([...byCode].map(([code, row]) => [code, row.id])) }
}

const txKey = (date, amount, description) => `${date}|${Number(amount).toFixed(2)}|${description}`

async function syncTransactions(companyId, providerId, fetched, codeToId, currencyFallback) {
  if (fetched.length === 0) return { added: 0, updated: 0 }
  const earliest = fetched.reduce((min, t) => (t.date < min ? t.date : min), fetched[0].date)
  const existing = await fetchAll(() =>
    supabaseAdmin
      .from('transactions')
      .select('id, date, description, amount')
      .eq('company_id', companyId)
      .eq('source', providerId)
      .gte('date', earliest)
      .order('id'),
  )
  // Count what we already hold, so two genuine identical payments on one day are not collapsed into one.
  const held = new Map()
  for (const t of existing) {
    const k = txKey(t.date, t.amount, t.description)
    held.set(k, (held.get(k) ?? 0) + 1)
  }

  const toInsert = []
  for (const t of fetched) {
    const k = txKey(t.date, t.amount, t.description)
    const count = held.get(k) ?? 0
    if (count > 0) {
      held.set(k, count - 1)
      continue
    }
    toInsert.push({
      company_id: companyId,
      date: t.date,
      description: t.description,
      amount: t.amount,
      currency: t.currency ?? currencyFallback,
      account_id: t.accountCode ? (codeToId.get(t.accountCode) ?? null) : null,
      category: null, // the AI or a person decides the category later
      foreign_country: null,
      source: providerId,
      status: 'posted',
    })
  }
  const inserted = await insertRows('transactions', toInsert)
  return { added: inserted.length, updated: 0 }
}

async function syncInvoices(companyId, fetched) {
  if (fetched.length === 0) return { added: 0, updated: 0 }
  const existing = await fetchAll(() =>
    supabaseAdmin
      .from('invoices')
      .select('id, number, customer, issue_date, due_date, total, status')
      .eq('company_id', companyId)
      .order('id'),
  )
  const byNumber = new Map(existing.map((i) => [i.number, i]))
  const toInsert = []
  let updated = 0

  for (const inv of fetched) {
    const found = byNumber.get(inv.number)
    const row = {
      customer: inv.customer,
      issue_date: inv.issue_date,
      due_date: inv.due_date,
      total: inv.total,
      status: inv.status,
    }
    if (!found) {
      toInsert.push({ company_id: companyId, number: inv.number, ...row })
      byNumber.set(inv.number, { ...row, number: inv.number }) // guards against the same number twice in one pull
    } else if (found.id) {
      const changed =
        found.customer !== row.customer ||
        found.issue_date !== row.issue_date ||
        found.due_date !== row.due_date ||
        Number(found.total) !== row.total ||
        found.status !== row.status
      if (changed) {
        await updateRow('invoices', found.id, row)
        updated++
      }
    }
  }
  const inserted = await insertRows('invoices', toInsert)
  return { added: inserted.length, updated }
}

// ---- one full sync ------------------------------------------------------------------------------

function toSyncError(err) {
  if (err instanceof SyncError) return err
  if (err instanceof ProviderError) {
    const status = { reauth_required: 409, rate_limited: 429, not_configured: 503 }[err.code] ?? 502
    return new SyncError(err.message, { status, code: err.code })
  }
  return err // a real bug or database problem: the error handler logs it and answers 500
}

export async function syncConnection({ companyId, providerId, actorId = null }) {
  const provider = await getProvider(providerId)
  if (!provider) throw new SyncError('Unknown accounting app', { status: 404, code: 'unknown_provider' })

  const lockKey = `${companyId}:${providerId}`
  if (running.has(lockKey)) throw new SyncError('A sync is already running for this company', { status: 409, code: 'sync_running' })
  running.add(lockKey)

  let row = null
  try {
    const { data, error } = await supabaseAdmin
      .from('connector_connections')
      .select('id, status, tenant_ref, expires_at, last_sync_at, access_token_enc, refresh_token_enc')
      .eq('company_id', companyId)
      .eq('provider', providerId)
      .maybeSingle()
    if (error) throw dbError(error)
    if (!data) throw new SyncError(`This company is not connected to ${provider.label}`, { status: 404, code: 'not_connected' })
    row = data

    let conn
    try {
      conn = {
        accessToken: decrypt(row.access_token_enc),
        refreshToken: decrypt(row.refresh_token_enc),
        tenantRef: row.tenant_ref,
        expiresAt: row.expires_at,
      }
    } catch {
      throw new SyncError('The saved connection cannot be read. Connect it again.', { status: 409, code: 'reauth_required' })
    }

    const startedAt = new Date().toISOString()
    const expiresMs = conn.expiresAt ? Date.parse(conn.expiresAt) : 0
    if (!expiresMs || expiresMs - Date.now() < REFRESH_MARGIN_MS) await refreshTokens(row, provider, conn)

    const since = row.last_sync_at ?? null // null on the first sync = everything
    const { data: company, error: companyError } = await supabaseAdmin
      .from('companies')
      .select('currency')
      .eq('id', companyId)
      .maybeSingle()
    if (companyError) throw dbError(companyError)
    const currencyFallback = company?.currency || 'USD'

    const accounts = await withAuth(row, provider, conn, () => provider.fetchAccounts(conn))
    const transactions = await withAuth(row, provider, conn, () => provider.fetchTransactions(conn, { since }))
    const invoices = await withAuth(row, provider, conn, () => provider.fetchInvoices(conn, { since }))

    const a = await syncAccounts(companyId, accounts)
    const t = await syncTransactions(companyId, providerId, transactions, a.codeToId, currencyFallback)
    const i = await syncInvoices(companyId, invoices)

    const detail = {
      accounts: { added: a.added, updated: a.updated },
      transactions: { added: t.added, updated: t.updated },
      invoices: { added: i.added, updated: i.updated },
    }
    const added = a.added + t.added + i.added
    const updated = a.updated + t.updated + i.updated

    await updateRow('connector_connections', row.id, { last_sync_at: startedAt, status: 'connected' })
    await supabaseAdmin.from('sync_logs').insert({
      connection_id: row.id,
      provider: providerId,
      status: 'success',
      message: `Added ${added}, updated ${updated}`,
      detail,
    })
    await writeAudit(actorId, 'connector.sync', 'connector_connections', row.id, { provider: providerId, companyId, ...detail })

    return { added, updated, detail }
  } catch (err) {
    const syncError = toSyncError(err)
    if (row) {
      try {
        if (syncError.code === 'reauth_required') await updateRow('connector_connections', row.id, { status: 'needs_attention' })
        await supabaseAdmin.from('sync_logs').insert({
          connection_id: row.id,
          provider: providerId,
          status: 'error',
          message: String(syncError.message).slice(0, 300),
          detail: { code: syncError.code ?? null },
        })
      } catch (logErr) {
        console.error('could not record sync failure:', logErr.message)
      }
    }
    throw syncError
  } finally {
    running.delete(lockKey)
  }
}
