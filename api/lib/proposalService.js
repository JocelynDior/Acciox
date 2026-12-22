// api/lib/proposalService.js (Phase 13, ONCE)
// The life of a proposal: pending -> approved | edited -> applied (or failed), or pending -> rejected.
// Who sees what:
//   books kinds     admin (read only) and accountants/bookkeepers who imported that company
//   admin kinds     admins only
//   personal kinds  only the person who asked
// Nothing is ever auto-approved. Every step writes the audit log and tells the person who asked.
import { PROPOSAL_KINDS, canApprove, isProposalKind } from '../../shared/proposalKinds.js'
import { supabaseAdmin } from './supabaseAdmin.js'
import { writeAudit } from './audit.js'
import { applyProposal, hasApplier } from './appliers/index.js'

export const COLUMNS =
  'id, company_id, kind, title, explanation, payload, confidence, confidence_checks, sources, status, ai_run_id, reviewed_by, reviewed_at, review_note, created_at'

const MAX_PAYLOAD_CHARS = 100_000
const MAX_RUNS = 150
const kindsIn = (domain) => Object.keys(PROPOSAL_KINDS).filter((k) => PROPOSAL_KINDS[k].domain === domain)

export class ProposalError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const must = ({ data, error }) => {
  if (error) throw error
  return data
}

export async function aiLimits(db = supabaseAdmin) {
  const row = must(await db.from('app_settings').select('value').eq('key', 'ai_settings').maybeSingle())?.value
  // saved by the admin AI settings page; fall back to its defaults
  return { minConfidenceForBatch: row?.minConfidenceForBatch ?? 85, lowConfidenceBelow: row?.lowConfidenceBelow ?? 60 }
}

async function companyIdsFor(user, db) {
  if (user.role !== 'accountant' && user.role !== 'bookkeeper') return []
  return (must(await db.from('company_staff').select('company_id').eq('staff_id', user.id)) ?? []).map((r) => r.company_id)
}

// The PostgREST "or" filter for everything this person may see. null = nothing.
export async function visibilityFilter(user, db = supabaseAdmin) {
  const parts = []
  if (user.role === 'admin') parts.push(`kind.in.(${[...kindsIn('books'), ...kindsIn('admin')].join(',')})`)
  else {
    const ids = await companyIdsFor(user, db)
    if (ids.length) parts.push(`and(kind.in.(${kindsIn('books').join(',')}),company_id.in.(${ids.join(',')}))`)
  }
  const runs = must(await db.from('ai_runs').select('id').eq('user_id', user.id).order('created_at', { ascending: false }).limit(MAX_RUNS)) ?? []
  if (runs.length) parts.push(`and(kind.in.(${kindsIn('personal').join(',')}),ai_run_id.in.(${runs.map((r) => r.id).join(',')}))`)
  return parts.length ? parts.join(',') : null
}

async function requesterOf(proposal, db) {
  if (!proposal.ai_run_id) return null
  return must(await db.from('ai_runs').select('user_id').eq('id', proposal.ai_run_id).maybeSingle())?.user_id ?? null
}

async function access(proposal, user, db) {
  if (!isProposalKind(proposal.kind)) return { visible: false, canReview: false, requesterId: null }
  const { domain } = PROPOSAL_KINDS[proposal.kind]
  const requesterId = await requesterOf(proposal, db)
  const isRequester = requesterId === user.id
  let visible = false
  if (domain === 'personal') visible = isRequester
  else if (user.role === 'admin') visible = true
  else if (domain === 'books') visible = (await companyIdsFor(user, db)).includes(proposal.company_id)
  return { visible, canReview: visible && canApprove(proposal.kind, user.role, isRequester), requesterId }
}

// adds what the cards need: can_review, applier_ready, company_name
export async function decorate(proposals, user, db = supabaseAdmin) {
  const companyIds = [...new Set(proposals.map((p) => p.company_id).filter(Boolean))]
  const companies = companyIds.length ? must(await db.from('companies').select('id, name').in('id', companyIds)) : []
  const names = new Map((companies ?? []).map((c) => [c.id, c.name]))
  const mine = new Set(user.role === 'admin' ? [] : await companyIdsFor(user, db))
  return proposals.map((p) => {
    const domain = PROPOSAL_KINDS[p.kind]?.domain
    // personal rows only reach this list when they belong to the person asking
    const canReview =
      domain === 'personal' ? true : domain === 'books' ? canApprove(p.kind, user.role) && mine.has(p.company_id) : canApprove(p.kind, user.role)
    return { ...p, can_review: canReview, applier_ready: hasApplier(p.kind), company_name: names.get(p.company_id) ?? null }
  })
}

// what is there now, for the before / after view
async function currentValues(proposal, db) {
  const payload = proposal.payload ?? {}
  if (proposal.kind === 'transaction_categorize') {
    const ids = (payload.items ?? []).map((i) => i.transactionId).filter(Boolean)
    if (!ids.length) return null
    const rows = must(await db.from('transactions').select('id, account_id, category').eq('company_id', proposal.company_id).in('id', ids)) ?? []
    const byId = new Map(rows.map((r) => [r.id, r]))
    return { items: payload.items.map((i) => ({ transactionId: i.transactionId, accountId: byId.get(i.transactionId)?.account_id ?? null, category: byId.get(i.transactionId)?.category ?? null })) }
  }
  if (proposal.kind === 'company_change') {
    const id = payload.companyId ?? proposal.company_id
    const fields = Object.keys(payload.changes ?? {})
    if (!id || !fields.length) return null
    const row = must(await db.from('companies').select('name, industry, description, owner_name, currency, tax_country').eq('id', id).maybeSingle())
    return row ? { companyId: id, changes: Object.fromEntries(fields.map((f) => [f, row[f] ?? null])) } : null
  }
  if (proposal.kind === 'user_action' && payload.userId) {
    const row = must(await db.from('profiles').select('role, status').eq('id', payload.userId).maybeSingle())
    return row ? { userId: payload.userId, role: row.role, status: row.status } : null
  }
  return null
}

async function load(id, user, db) {
  const proposal = must(await db.from('proposals').select(COLUMNS).eq('id', id).maybeSingle())
  const rights = proposal ? await access(proposal, user, db) : null
  if (!rights?.visible) throw new ProposalError(404, 'Suggestion not found')
  return { proposal, ...rights }
}

export async function getProposal(id, user, db = supabaseAdmin) {
  const { proposal, canReview } = await load(id, user, db)
  const [shown] = await decorate([proposal], user, db)
  const before = proposal.status === 'pending' ? await currentValues(proposal, db) : null
  return { ...shown, can_review: canReview, before }
}

// only one reviewer can move a proposal out of 'pending'
async function claim(id, changes, db) {
  const row = must(await db.from('proposals').update(changes).eq('id', id).eq('status', 'pending').select(COLUMNS).maybeSingle())
  if (!row) throw new ProposalError(409, 'Someone has already reviewed this suggestion')
  return row
}

async function tell(requesterId, reviewerId, proposal, title, db) {
  if (!requesterId || requesterId === reviewerId) return
  const requester = must(await db.from('profiles').select('role').eq('id', requesterId).maybeSingle())
  const { error } = await db.from('notifications').insert({
    user_id: requesterId,
    kind: 'proposal_reviewed',
    title,
    body: String(proposal.title ?? '').slice(0, 300),
    link: requester?.role === 'client' ? '/ai' : '/proposals',
    read: false,
  })
  if (error) console.error('[proposals] notification failed:', error.message)
}

function checkPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !Object.keys(payload).length) {
    throw new ProposalError(400, 'The changes are empty or not valid')
  }
  if (JSON.stringify(payload).length > MAX_PAYLOAD_CHARS) throw new ProposalError(400, 'The changes are too large')
}

// approve (no payload) or edit-and-approve (with payload)
export async function approveProposal(id, user, { payload, note } = {}, db = supabaseAdmin) {
  const { proposal, canReview, requesterId } = await load(id, user, db)
  if (!canReview) throw new ProposalError(403, 'You can view this but not review it')
  if (proposal.status !== 'pending') throw new ProposalError(409, 'Someone has already reviewed this suggestion')
  if (!hasApplier(proposal.kind)) throw new ProposalError(409, `Applying this arrives in Phase ${PROPOSAL_KINDS[proposal.kind].phase}`)

  const edited = payload !== undefined
  if (edited) checkPayload(payload)

  const claimed = await claim(
    id,
    { status: edited ? 'edited' : 'approved', reviewed_by: user.id, reviewed_at: new Date().toISOString(), review_note: note || null, ...(edited ? { payload } : {}) },
    db,
  )
  await writeAudit(user.id, edited ? 'proposal.edit' : 'proposal.approve', 'proposal', id, { kind: proposal.kind, ...(edited ? { original: proposal.payload } : {}) })

  let status = 'applied'
  let result = null
  let failure = null
  try {
    result = (await applyProposal(claimed, { db, adminDb: db, reviewerId: user.id, requesterId }))?.result ?? null
  } catch (err) {
    status = 'failed'
    failure = String(err?.message || 'Could not be applied').slice(0, 1000)
  }

  const finished = must(
    await db.from('proposals').update({ status, ...(failure ? { review_note: failure } : {}) }).eq('id', id).select(COLUMNS).single(),
  )
  await writeAudit(user.id, failure ? 'proposal.fail' : 'proposal.apply', 'proposal', id, { kind: proposal.kind, ...(failure ? { error: failure } : {}) })
  await tell(requesterId, user.id, proposal, failure ? 'A suggestion could not be applied' : 'A suggestion was approved', db)
  return { proposal: finished, result, error: failure }
}

export async function rejectProposal(id, user, { note }, db = supabaseAdmin) {
  const { proposal, canReview, requesterId } = await load(id, user, db)
  if (!canReview) throw new ProposalError(403, 'You can view this but not review it')
  const row = await claim(id, { status: 'rejected', reviewed_by: user.id, reviewed_at: new Date().toISOString(), review_note: note }, db)
  await writeAudit(user.id, 'proposal.reject', 'proposal', id, { kind: proposal.kind, note })
  await tell(requesterId, user.id, proposal, 'A suggestion was rejected', db)
  return { proposal: row }
}

// Several high-confidence items of ONE kind. All are checked before any is touched.
export async function batchApprove(ids, kind, user, db = supabaseAdmin) {
  const unique = [...new Set(ids)]
  const { minConfidenceForBatch } = await aiLimits(db)
  for (const id of unique) {
    const { proposal, canReview } = await load(id, user, db)
    if (!canReview) throw new ProposalError(403, 'You cannot review one of these')
    if (proposal.status !== 'pending') throw new ProposalError(409, 'One of these has already been reviewed')
    if (proposal.kind !== kind) throw new ProposalError(409, 'All selected items must be the same type')
    if (!(proposal.confidence >= minConfidenceForBatch)) {
      throw new ProposalError(409, `Every item needs a confidence of at least ${minConfidenceForBatch}%`)
    }
  }
  const approved = []
  const failed = []
  for (const id of unique) {
    try {
      const out = await approveProposal(id, user, {}, db)
      if (out.error) failed.push({ id, error: out.error })
      else approved.push(id)
    } catch (err) {
      if (!(err instanceof ProposalError)) console.error('[proposals] batch item failed:', err?.message ?? err)
      failed.push({ id, error: err instanceof ProposalError ? err.message : 'Something went wrong' })
    }
  }
  return { approved, failed }
}
