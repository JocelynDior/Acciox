// api/routes/ai.js (Phase 12, ONCE)
//   POST /api/ai/chat   { message, conversationId?, language?, context?: { route?, companyId? } }
//        -> a stream of events (text/event-stream), one JSON object per "data:" line:
//             { type: 'meta',  conversationId, runId }          first
//             { type: 'text',  text }                           pieces of the answer
//             { type: 'tool',  name, status }                   status: running | done | error
//             { type: 'done', proposals: [{ id, title, kind, confidence }] }
//             { type: 'error', error, code }                    instead of done, when something failed mid-way
//        Problems BEFORE the first event (bad input, AI not set up, rate limit) are ordinary JSON errors:
//        400 / 403 / 404 / 429 / 502 / 503 with { error, code? }.
//        Pending accounts may use it, but their AI has no tools and only answers questions about using Acciox.
//   POST /api/ai/work   { companyId, task }   (admin, accountant, bookkeeper)
//        -> 202 { runId }. The agent works in the background; what it finds arrives as proposals and one notification.
//   GET  /api/ai/conversation                 -> { conversationId, messages: [{ id, from: 'me'|'ai', body, created_at }] }
//        The person's ongoing AI conversation (latest 50), or { conversationId: null, messages: [] } if none yet.
//
// Every call is logged in ai_runs (model, tokens in/out, status). Prompts are not stored there.
// The ONLY thing the AI can change is the proposals table: ctx.propose() below. Nothing is applied until a human approves.
import { Router } from 'express'
import { z } from 'zod'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { writeAudit } from '../lib/audit.js'
import { scoreProposal } from '../lib/confidence.js'
import { aiLimiter } from '../middleware/rateLimits.js'
import { requireRole } from '../middleware/requireRole.js'
import { AiError } from '../ai/provider.js'
import { runAgent } from '../ai/agent.js'
import { loadTools } from '../ai/tools/index.js'
import { runCalculation } from '../ai/tools/calculate.js'
import { canSeeCompany } from '../ai/tools/companySummary.js'
import { buildSystemPrompt } from '../ai/systemPrompt.js'

export const mount = '/api/ai'
export const allowPending = true
export const router = Router()

// A broken tool file stops the server at start-up instead of failing in front of a customer.
await loadTools()

const HISTORY_MESSAGES = 20
const SHOWN_MESSAGES = 50
const MAX_MESSAGE_CHARS = 4000
const WORK_MAX_OUTPUT_TOKENS = 2500

const uuid = z.string().uuid()
const chatBody = z.object({
  message: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
  conversationId: uuid.optional(),
  language: z.enum(['en', 'es']).optional(),
  context: z
    .object({
      route: z.string().max(200).optional(),
      companyId: uuid.optional().nullable(),
    })
    .optional(),
})
const workBody = z.object({
  companyId: uuid,
  task: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
  language: z.enum(['en', 'es']).optional(),
})

const staffOnly = requireRole('admin', 'accountant', 'bookkeeper')
const isPending = (user) => user.status !== 'active'

// ---------- who can the AI look at ----------
// null = every company (admin). Otherwise the ids this person may see.
async function companyIdsFor(user) {
  if (user.role === 'admin') return null
  const table = user.role === 'client' ? 'company_clients' : 'company_staff'
  const column = user.role === 'client' ? 'client_id' : 'staff_id'
  const { data, error } = await supabaseAdmin.from(table).select('company_id').eq(column, user.id)
  if (error) throw error
  return (data ?? []).map((r) => r.company_id)
}

// The names shown to the model (RLS on req.db decides which companies come back).
async function companyList(req, companyIds) {
  if (Array.isArray(companyIds) && companyIds.length === 0) return []
  let query = req.db.from('companies').select('id, name').order('name').limit(50)
  if (Array.isArray(companyIds)) query = query.in('id', companyIds)
  const { data } = await query
  return data ?? []
}

// ---------- the one write path ----------
function makeProposer({ user, runId, created }) {
  return async function propose(p) {
    const { score, checks } = scoreProposal({
      modelConfidence: p.modelConfidence,
      checks: p.checks ?? [],
      sources: p.sources ?? [],
      needsSource: Boolean(p.needsSource),
    })
    const { data, error } = await supabaseAdmin
      .from('proposals')
      .insert({
        company_id: p.companyId ?? null,
        kind: p.kind,
        title: String(p.title ?? '').slice(0, 200),
        explanation: String(p.explanation ?? '').slice(0, 4000),
        payload: p.payload ?? {},
        confidence: score,
        confidence_checks: checks,
        sources: p.sources ?? [],
        status: 'pending',
        ai_run_id: runId,
      })
      .select('id, kind, title, confidence')
      .single()
    if (error) throw new Error('Could not save the proposal')
    created.push({ id: data.id, kind: data.kind, title: data.title, confidence: data.confidence })
    await writeAudit(user.id, 'proposal.create', 'proposal', data.id, { kind: data.kind, via: 'ai', runId, confidence: data.confidence })
    return data
  }
}

function makeContext({ req, companyIds, runId, created, toolsOff }) {
  return {
    userId: req.user.id,
    role: req.user.role,
    companyIds,
    db: req.db,
    propose: makeProposer({ user: req.user, runId, created }),
    calculate: runCalculation,
    toolsOff,
  }
}

// ---------- ai_runs ----------
async function startRun(userId, companyId) {
  const { data, error } = await supabaseAdmin
    .from('ai_runs')
    .insert({ user_id: userId, company_id: companyId ?? null, status: 'running', tokens_in: 0, tokens_out: 0 })
    .select('id')
    .single()
  if (error) throw new Error('Could not start the AI run')
  return data.id
}

async function finishRun(runId, { status, model, usage, result }) {
  const { error } = await supabaseAdmin
    .from('ai_runs')
    .update({ status, model: model ?? null, tokens_in: usage?.tokensIn ?? 0, tokens_out: usage?.tokensOut ?? 0, result: result ?? {} })
    .eq('id', runId)
  if (error) console.error('[ai] could not close run:', error.message)
}

// Words that may be shown to the person. Never the raw error of a database or a provider.
function describeError(err) {
  if (err instanceof AiError) return { status: err.status, code: err.code, error: err.message }
  if (err?.name === 'AbortError') return { status: 499, code: 'stopped', error: 'Stopped' }
  console.error('[ai] failed:', err?.message ?? err)
  return { status: 500, code: 'ai_failed', error: 'The assistant ran into a problem. Please try again.' }
}

// ---------- the conversation ----------
async function findConversation(userId, conversationId) {
  const { data, error } = await supabaseAdmin
    .from('conversation_members')
    .select('conversation_id')
    .eq('conversation_id', conversationId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const { data: convo, error: convoError } = await supabaseAdmin
    .from('conversations')
    .select('id, kind')
    .eq('id', conversationId)
    .maybeSingle()
  if (convoError) throw convoError
  return convo?.kind === 'ai' ? convo.id : null
}

async function latestConversationId(userId) {
  const { data: mine, error } = await supabaseAdmin.from('conversation_members').select('conversation_id').eq('user_id', userId)
  if (error) throw error
  const ids = (mine ?? []).map((r) => r.conversation_id)
  if (ids.length === 0) return null
  const { data, error: convoError } = await supabaseAdmin
    .from('conversations')
    .select('id')
    .eq('kind', 'ai')
    .in('id', ids)
    .order('created_at', { ascending: false })
    .limit(1)
  if (convoError) throw convoError
  return data?.[0]?.id ?? null
}

async function createConversation(userId) {
  const { data, error } = await supabaseAdmin.from('conversations').insert({ kind: 'ai', company_id: null }).select('id').single()
  if (error) throw new Error('Could not start the conversation')
  const { error: memberError } = await supabaseAdmin.from('conversation_members').insert({ conversation_id: data.id, user_id: userId })
  if (memberError) throw new Error('Could not start the conversation')
  return data.id
}

async function recentMessages(conversationId, limit) {
  const { data, error } = await supabaseAdmin
    .from('messages')
    .select('id, sender_id, body, created_at')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []).reverse()
}

const saveMessage = async (conversationId, senderId, body) => {
  const { error } = await supabaseAdmin.from('messages').insert({ conversation_id: conversationId, sender_id: senderId, body })
  if (error) throw new Error('Could not save the message')
}

// ---------- streaming helper ----------
// Headers go out with the first event, so an error before that can still be a proper HTTP status.
function openStream(res) {
  let started = false
  const send = (event) => {
    if (res.writableEnded || res.destroyed) return
    if (!started) {
      started = true
      res.status(200)
      res.set({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' })
      res.flushHeaders?.()
    }
    res.write(`data: ${JSON.stringify(event)}\n\n`)
  }
  return { send, get started() { return started } }
}

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    next(err)
  }
}

// ---------- POST /api/ai/chat ----------
router.post(
  '/chat',
  aiLimiter,
  handle(async (req, res) => {
    const body = chatBody.safeParse(req.body)
    if (!body.success) return res.status(400).json({ error: 'Send a message of up to 4000 characters' })
    const { message, language, context = {} } = body.data
    const user = req.user
    const pending = isPending(user)

    // which conversation
    let conversationId = null
    if (body.data.conversationId) {
      conversationId = await findConversation(user.id, body.data.conversationId)
      if (!conversationId) return res.status(404).json({ error: 'Conversation not found' })
    } else {
      conversationId = (await latestConversationId(user.id)) ?? (await createConversation(user.id))
    }

    const history = (await recentMessages(conversationId, HISTORY_MESSAGES)).map((m) => ({
      role: m.sender_id === null ? 'assistant' : 'user',
      content: String(m.body ?? ''),
    }))

    const companyIds = pending ? [] : await companyIdsFor(user)
    const companies = pending ? [] : await companyList(req, companyIds)
    const active = !pending && context.companyId && canSeeCompany({ companyIds }, context.companyId) ? companies.find((c) => c.id === context.companyId) ?? null : null

    const runId = await startRun(user.id, active?.id ?? null)
    const created = []
    const ctx = makeContext({ req, companyIds, runId, created, toolsOff: pending })

    const system = buildSystemPrompt({
      user: { name: user.name, role: user.role, status: user.status },
      companies,
      activeCompany: active,
      toolsEnabled: !pending,
      mode: 'chat',
      language: language ?? 'en',
    })
    const routeNote = context.route ? `\n\n(The person is on this screen of the app: ${String(context.route).replace(/[^\w/\-.:]/g, '').slice(0, 120)})` : ''
    const messages = [...history, { role: 'user', content: message + routeNote }]

    // the person's own message is saved first, so a failed answer never loses what they wrote
    await saveMessage(conversationId, user.id, message)

    const out = openStream(res)
    const controller = new AbortController()
    res.on('close', () => {
      if (!res.writableEnded) controller.abort()
    })

    // the first event carries the ids; sending it only together with real output keeps early errors as plain HTTP errors
    let metaSent = false
    const emit = (event) => {
      if (!metaSent) {
        metaSent = true
        out.send({ type: 'meta', conversationId, runId })
      }
      out.send(event)
    }

    let streamed = ''
    let outcome = null
    try {
      outcome = await runAgent({
        system,
        messages,
        ctx,
        stream: true,
        signal: controller.signal,
        onText: (text) => {
          streamed += text
          emit({ type: 'text', text })
        },
        onEvent: emit,
      })
      const answer = (streamed || outcome.text || '').trim() || 'I could not put an answer together. Please try again.'
      if (!streamed) emit({ type: 'text', text: answer })
      await saveMessage(conversationId, null, answer)
      await finishRun(runId, {
        status: 'done',
        model: outcome.model,
        usage: outcome.usage,
        result: { kind: 'chat', steps: outcome.steps, tools: outcome.toolsUsed, proposals: created.map((c) => c.id), limitReached: outcome.limitReached },
      })
      emit({ type: 'done', proposals: created })
      res.end()
    } catch (err) {
      const info = describeError(err)
      await finishRun(runId, { status: 'failed', model: outcome?.model, usage: outcome?.usage, result: { kind: 'chat', error: info.code, proposals: created.map((c) => c.id) } })
      if (!out.started) return res.status(info.status === 499 ? 400 : info.status).json({ error: info.error, code: info.code })
      emit({ type: 'error', error: info.error, code: info.code })
      res.end()
    }
  }),
)

// ---------- GET /api/ai/conversation ----------
router.get(
  '/conversation',
  handle(async (req, res) => {
    const conversationId = await latestConversationId(req.user.id)
    if (!conversationId) return res.json({ conversationId: null, messages: [] })
    const rows = await recentMessages(conversationId, SHOWN_MESSAGES)
    res.json({
      conversationId,
      messages: rows.map((m) => ({ id: m.id, from: m.sender_id === null ? 'ai' : 'me', body: m.body, created_at: m.created_at })),
    })
  }),
)

// ---------- POST /api/ai/work ----------
router.post(
  '/work',
  aiLimiter,
  staffOnly,
  handle(async (req, res) => {
    const body = workBody.safeParse(req.body)
    if (!body.success) return res.status(400).json({ error: 'Send a companyId and a task of up to 4000 characters' })
    const user = req.user
    if (isPending(user)) return res.status(403).json({ error: 'Your account is waiting for admin approval', code: 'pending_approval' })

    const companyIds = await companyIdsFor(user)
    if (!canSeeCompany({ companyIds }, body.data.companyId)) return res.status(404).json({ error: 'Company not found' })
    const companies = await companyList(req, companyIds)
    const company = companies.find((c) => c.id === body.data.companyId)
    if (!company) return res.status(404).json({ error: 'Company not found' })

    const runId = await startRun(user.id, company.id)
    res.status(202).json({ runId })

    // from here on the person is not waiting; everything is caught and recorded
    const created = []
    const ctx = makeContext({ req, companyIds, runId, created, toolsOff: false })
    const system = buildSystemPrompt({
      user: { name: user.name, role: user.role, status: user.status },
      companies,
      activeCompany: company,
      toolsEnabled: true,
      mode: 'work',
      language: body.data.language ?? 'en',
    })
    let outcome = null
    try {
      outcome = await runAgent({ system, messages: [{ role: 'user', content: body.data.task }], ctx, maxOutputTokens: WORK_MAX_OUTPUT_TOKENS })
      await finishRun(runId, {
        status: 'done',
        model: outcome.model,
        usage: outcome.usage,
        result: { kind: 'work', steps: outcome.steps, tools: outcome.toolsUsed, proposals: created.map((c) => c.id), summary: (outcome.text ?? '').slice(0, 1500), limitReached: outcome.limitReached },
      })
      await notify(user.id, {
        kind: 'ai_work',
        title: created.length ? `AI work finished: ${created.length} proposal${created.length === 1 ? '' : 's'} to review` : 'AI work finished: nothing to propose',
        body: `${company.name}: ${(outcome.text ?? '').trim().slice(0, 300)}`,
        link: created.length ? '/proposals' : '/ai',
      })
    } catch (err) {
      const info = describeError(err)
      await finishRun(runId, { status: 'failed', model: outcome?.model, usage: outcome?.usage, result: { kind: 'work', error: info.code, proposals: created.map((c) => c.id) } })
      await notify(user.id, { kind: 'ai_work', title: 'AI work could not finish', body: `${company.name}: ${info.error}`, link: '/ai' })
    }
  }),
)

async function notify(userId, { kind, title, body, link }) {
  try {
    const { error } = await supabaseAdmin.from('notifications').insert({ user_id: userId, kind, title, body, link, read: false })
    if (error) console.error('[ai] notification failed:', error.message)
  } catch (err) {
    console.error('[ai] notification failed:', err.message)
  }
}
