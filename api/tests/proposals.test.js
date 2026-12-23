// api/tests/proposals.test.js (Phase 20)
// Nothing is approved without a person, batch rules hold, and an admin can only read books proposals.
// The database is a small in-memory stand-in.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { approveProposal, rejectProposal, batchApprove, getProposal } from '../lib/proposalService.js'
import { canApprove } from '../../shared/proposalKinds.js'

const mocks = vi.hoisted(() => ({ applied: [], fail: false }))

vi.mock('../lib/supabaseAdmin.js', () => ({ supabaseAdmin: {} }))
vi.mock('../lib/audit.js', () => ({ writeAudit: async () => {} }))
vi.mock('../lib/appliers/index.js', () => ({
  hasApplier: () => true,
  applyProposal: async (proposal) => {
    if (mocks.fail) throw new Error('could not post')
    mocks.applied.push(proposal.id)
    return { result: { ok: true } }
  },
}))

const fakeDb = (tables) => ({
  from(name) {
    const rows = (tables[name] ??= [])
    const filters = []
    let changes = null
    const found = () => {
      const match = rows.filter((r) => filters.every((f) => f(r)))
      if (changes) match.forEach((r) => Object.assign(r, changes))
      return match.map((r) => ({ ...r }))
    }
    const query = {
      select: () => query,
      order: () => query,
      limit: () => query,
      eq: (c, v) => { filters.push((r) => r[c] === v); return query },
      in: (c, v) => { filters.push((r) => v.includes(r[c])); return query },
      update: (v) => { changes = v; return query },
      insert: async (row) => { rows.push(row); return { error: null } },
      maybeSingle: async () => ({ data: found()[0] ?? null, error: null }),
      single: async () => ({ data: found()[0] ?? null, error: null }),
      then: (resolve, reject) => Promise.resolve({ data: found(), error: null }).then(resolve, reject),
    }
    return query
  },
})

const accountant = { id: 'acc', role: 'accountant' }
const bookkeeper = { id: 'book', role: 'bookkeeper' }
const outsider = { id: 'other', role: 'accountant' }
const admin = { id: 'boss', role: 'admin' }

const proposal = (id, extra = {}) => ({ id, company_id: 'c1', kind: 'transaction_create', title: id, payload: { a: 1 }, confidence: 95, status: 'pending', ai_run_id: null, ...extra })

let tables
let db
const statusOf = (id) => tables.proposals.find((p) => p.id === id).status

beforeEach(() => {
  mocks.applied = []
  mocks.fail = false
  tables = {
    proposals: [proposal('p1'), proposal('p2'), proposal('low', { confidence: 50 }), proposal('other-kind', { kind: 'invoice_draft' })],
    company_staff: [{ staff_id: 'acc', company_id: 'c1' }, { staff_id: 'book', company_id: 'c1' }],
    companies: [{ id: 'c1', name: 'Test Co' }],
    app_settings: [],
    notifications: [],
    ai_runs: [],
    profiles: [],
  }
  db = fakeDb(tables)
})

describe('nothing is approved without a person', () => {
  it('even a very confident suggestion waits until someone approves it', async () => {
    const shown = await getProposal('p1', accountant, db)
    expect(shown.status).toBe('pending')
    expect(mocks.applied).toEqual([])
    const out = await approveProposal('p1', accountant, {}, db)
    expect(out.proposal.status).toBe('applied')
    expect(out.proposal.reviewed_by).toBe('acc')
    expect(mocks.applied).toEqual(['p1'])
  })

  it('cannot be reviewed twice', async () => {
    await approveProposal('p1', accountant, {}, db)
    await expect(approveProposal('p1', bookkeeper, {}, db)).rejects.toMatchObject({ status: 409 })
    await expect(rejectProposal('p1', bookkeeper, { note: 'no' }, db)).rejects.toMatchObject({ status: 409 })
    expect(mocks.applied).toEqual(['p1'])
  })

  it('a rejected suggestion is never applied', async () => {
    await rejectProposal('p1', bookkeeper, { note: 'wrong account' }, db)
    expect(statusOf('p1')).toBe('rejected')
    expect(mocks.applied).toEqual([])
  })

  it('records a failure instead of pretending it worked', async () => {
    mocks.fail = true
    const out = await approveProposal('p1', accountant, {}, db)
    expect(out.error).toBe('could not post')
    expect(statusOf('p1')).toBe('failed')
  })
})

describe('who may review', () => {
  it('an admin can read a books suggestion but not act on it', async () => {
    expect((await getProposal('p1', admin, db)).can_review).toBe(false)
    await expect(approveProposal('p1', admin, {}, db)).rejects.toMatchObject({ status: 403 })
    await expect(rejectProposal('p1', admin, { note: 'no' }, db)).rejects.toMatchObject({ status: 403 })
    await expect(batchApprove(['p1'], 'transaction_create', admin, db)).rejects.toMatchObject({ status: 403 })
    expect(statusOf('p1')).toBe('pending')
  })

  it('staff without that company cannot even see it', async () => {
    await expect(getProposal('p1', outsider, db)).rejects.toMatchObject({ status: 404 })
    await expect(approveProposal('p1', outsider, {}, db)).rejects.toMatchObject({ status: 404 })
  })

  it('follows the shared list of approvers', () => {
    expect(canApprove('tax_calc', 'bookkeeper')).toBe(true)
    expect(canApprove('tax_calc', 'admin')).toBe(false)
    expect(canApprove('user_action', 'accountant')).toBe(false)
    expect(canApprove('chat_message', 'client', false)).toBe(false)
    expect(canApprove('chat_message', 'client', true)).toBe(true)
  })
})

describe('batch approval', () => {
  it('approves several confident items of one kind', async () => {
    const out = await batchApprove(['p1', 'p2', 'p1'], 'transaction_create', accountant, db)
    expect(out).toEqual({ approved: ['p1', 'p2'], failed: [] })
  })

  it('touches nothing when any item is below the limit or of another kind', async () => {
    await expect(batchApprove(['p1', 'low'], 'transaction_create', accountant, db)).rejects.toMatchObject({ status: 409 })
    await expect(batchApprove(['p1', 'other-kind'], 'transaction_create', accountant, db)).rejects.toMatchObject({ status: 409 })
    expect(statusOf('p1')).toBe('pending')
    expect(mocks.applied).toEqual([])
  })

  it('uses the limit the admin saved', async () => {
    tables.app_settings.push({ key: 'ai_settings', value: { minConfidenceForBatch: 99 } })
    await expect(batchApprove(['p1'], 'transaction_create', accountant, db)).rejects.toMatchObject({ status: 409 })
  })
})
