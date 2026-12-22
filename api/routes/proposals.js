// api/routes/proposals.js (Phase 13, ONCE)
//   GET  /api/proposals?status=pending|...|all&companyId=&kind=&minConfidence=&maxConfidence=&page=
//   GET  /api/proposals/:id
//   POST /api/proposals/:id/approve { note? }
//   POST /api/proposals/:id/edit    { payload, note? }
//   POST /api/proposals/:id/reject  { note }
//   POST /api/proposals/batch-approve { ids, kind }
// The rules about who sees and reviews what live in api/lib/proposalService.js.
import { Router } from 'express'
import { z } from 'zod'
import { PROPOSAL_KINDS } from '../../shared/proposalKinds.js'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import {
  COLUMNS,
  ProposalError,
  aiLimits,
  approveProposal,
  batchApprove,
  decorate,
  getProposal,
  rejectProposal,
  visibilityFilter,
} from '../lib/proposalService.js'

export const mount = '/api/proposals'
export const router = Router()

const PAGE_SIZE = 50
const uuid = z.string().uuid()
const kind = z.enum(Object.keys(PROPOSAL_KINDS))
const score = z.coerce.number().int().min(0).max(100)
const note = z.string().trim().max(1000)

const listQuery = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'edited', 'applied', 'failed', 'all']).default('pending'),
  companyId: uuid.optional(),
  kind: kind.optional(),
  minConfidence: score.optional(),
  maxConfidence: score.optional(),
  page: z.coerce.number().int().min(0).max(1000).default(0),
})

// our own refusals are safe to show; anything else goes to the error handler
const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    if (err instanceof ProposalError) return res.status(err.status).json({ error: err.message })
    next(err)
  }
}

const idOf = (req) => {
  const parsed = uuid.safeParse(req.params.id)
  if (!parsed.success) throw new ProposalError(404, 'Suggestion not found')
  return parsed.data
}

router.get(
  '/',
  handle(async (req, res) => {
    const q = listQuery.parse(req.query)
    const [filter, limits] = await Promise.all([visibilityFilter(req.user), aiLimits()])
    if (!filter) return res.json({ proposals: [], total: 0, page: 0, pageSize: PAGE_SIZE, ...limits })

    let query = supabaseAdmin.from('proposals').select(COLUMNS, { count: 'exact' }).or(filter)
    if (q.status !== 'all') query = query.eq('status', q.status)
    if (q.companyId) query = query.eq('company_id', q.companyId)
    if (q.kind) query = query.eq('kind', q.kind)
    if (q.minConfidence !== undefined) query = query.gte('confidence', q.minConfidence)
    if (q.maxConfidence !== undefined) query = query.lte('confidence', q.maxConfidence)
    // waiting items: the least certain first
    if (q.status === 'pending') query = query.order('confidence', { ascending: true })
    const from = q.page * PAGE_SIZE
    const { data, count, error } = await query.order('created_at', { ascending: false }).range(from, from + PAGE_SIZE - 1)
    if (error) throw error

    res.json({ proposals: await decorate(data ?? [], req.user), total: count ?? 0, page: q.page, pageSize: PAGE_SIZE, ...limits })
  }),
)

router.post(
  '/batch-approve',
  handle(async (req, res) => {
    const body = z.object({ ids: z.array(uuid).min(1).max(PAGE_SIZE), kind }).parse(req.body)
    res.json(await batchApprove(body.ids, body.kind, req.user))
  }),
)

router.get(
  '/:id',
  handle(async (req, res) => {
    res.json({ proposal: await getProposal(idOf(req), req.user) })
  }),
)

router.post(
  '/:id/approve',
  handle(async (req, res) => {
    const body = z.object({ note: note.optional() }).parse(req.body ?? {})
    res.json(await approveProposal(idOf(req), req.user, { note: body.note }))
  }),
)

router.post(
  '/:id/edit',
  handle(async (req, res) => {
    const body = z.object({ payload: z.record(z.unknown()), note: note.optional() }).parse(req.body)
    res.json(await approveProposal(idOf(req), req.user, body))
  }),
)

router.post(
  '/:id/reject',
  handle(async (req, res) => {
    const body = z.object({ note: note.min(1) }).parse(req.body)
    res.json(await rejectProposal(idOf(req), req.user, body))
  }),
)
