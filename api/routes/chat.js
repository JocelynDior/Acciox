// api/routes/chat.js (Phase 17, ONCE)
// Private chats and one group chat per company. Pending accounts may use private chats only.
//   GET  /users?q=                          -> { users: [{ id, name, role }] }
//   GET  /conversations                     -> { conversations: [{ id, kind, companyId, title, lastMessage, unread }] }
//   POST /conversations/private { userId }  -> { conversationId }
//   GET  /companies/:companyId              -> { conversationId }   (opens or creates the group chat)
//   GET  /conversations/:id/messages?before= -> { messages: [{ id, sender_id, senderName, body, created_at }] }
//   POST /conversations/:id/messages { body } -> { message }
// "Read up to" times are kept in app_settings (key chat_read:<userId>), so no table changes are needed.
// Also exports the helpers used by the AI chat tool and the chat_message applier.
import { Router } from 'express'
import { z } from 'zod'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { fail, handle, uuid } from './payroll.js'

export const mount = '/api/chat'
export const router = Router()
export const allowPending = true

const db = supabaseAdmin
export const MAX_BODY = 4000
const PAGE = 50
const must = ({ data, error }) => {
  if (error) throw error
  return data
}
const readKey = (userId) => `chat_read:${userId}`

export async function findContacts(user, q = '') {
  let query = db.from('profiles').select('id, name, username, role').neq('id', user.id)
  // only active people can be found, plus admins
  query = query.or('status.eq.active,role.eq.admin')
  const term = String(q).replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 60)
  if (term) query = query.or(`name.ilike.%${term}%,username.ilike.%${term}%`)
  const rows = must(await query.order('name').limit(30)) ?? []
  return rows.map((r) => ({ id: r.id, name: r.name || r.username || '?', role: r.role }))
}

async function companyMemberIds(companyId) {
  const [admins, staff, clients] = await Promise.all([
    db.from('profiles').select('id').eq('role', 'admin').eq('status', 'active'),
    db.from('company_staff').select('staff_id').eq('company_id', companyId),
    db.from('company_clients').select('client_id').eq('company_id', companyId),
  ])
  return [...new Set([...must(admins).map((r) => r.id), ...must(staff).map((r) => r.staff_id), ...must(clients).map((r) => r.client_id)])]
}

// The conversation, if this person may use it right now. Otherwise null.
export async function access(user, conversationId) {
  if (!uuid.safeParse(conversationId).success) return null
  const convo = must(await db.from('conversations').select('id, kind, company_id').eq('id', conversationId).maybeSingle())
  if (!convo || convo.kind === 'ai') return null
  if (convo.kind === 'company') {
    const ok = user.status === 'active' && (await companyMemberIds(convo.company_id)).includes(user.id)
    return ok ? convo : null
  }
  const member = must(await db.from('conversation_members').select('user_id').eq('conversation_id', convo.id).eq('user_id', user.id).maybeSingle())
  return member ? convo : null
}

export async function privateConversation(user, otherId) {
  if (otherId === user.id) return null
  const other = must(await db.from('profiles').select('id, role, status').eq('id', otherId).maybeSingle())
  if (!other || (other.status !== 'active' && other.role !== 'admin')) return null
  const mine = must(await db.from('conversation_members').select('conversation_id').eq('user_id', user.id)).map((r) => r.conversation_id)
  if (mine.length) {
    const shared = must(await db.from('conversation_members').select('conversation_id').eq('user_id', otherId).in('conversation_id', mine)).map((r) => r.conversation_id)
    if (shared.length) {
      const found = must(await db.from('conversations').select('id').eq('kind', 'private').in('id', shared).limit(1))
      if (found.length) return found[0].id
    }
  }
  const { id } = must(await db.from('conversations').insert({ kind: 'private', company_id: null }).select('id').single())
  must(await db.from('conversation_members').insert([{ conversation_id: id, user_id: user.id }, { conversation_id: id, user_id: otherId }]))
  return id
}

// Finds or creates the group chat and keeps its members in step, because live updates follow membership
async function companyConversation(companyId, memberIds) {
  const oldest = () => db.from('conversations').select('id').eq('kind', 'company').eq('company_id', companyId).order('created_at').order('id').limit(1)
  let convo = must(await oldest())[0]
  if (!convo) {
    must(await db.from('conversations').insert({ kind: 'company', company_id: companyId }))
    convo = must(await oldest())[0]
  }
  const have = must(await db.from('conversation_members').select('user_id').eq('conversation_id', convo.id)).map((r) => r.user_id)
  const add = memberIds.filter((id) => !have.includes(id))
  const drop = have.filter((id) => !memberIds.includes(id))
  if (add.length) must(await db.from('conversation_members').insert(add.map((user_id) => ({ conversation_id: convo.id, user_id }))))
  if (drop.length) must(await db.from('conversation_members').delete().eq('conversation_id', convo.id).in('user_id', drop))
  return convo.id
}

export async function sendMessage(user, conversationId, body) {
  const convo = await access(user, conversationId)
  if (!convo) return null
  if (convo.kind === 'company') await companyConversation(convo.company_id, await companyMemberIds(convo.company_id))
  return must(await db.from('messages').insert({ conversation_id: convo.id, sender_id: user.id, body }).select('id, sender_id, body, created_at').single())
}

const readTimes = async (userId) => must(await db.from('app_settings').select('value').eq('key', readKey(userId)).maybeSingle())?.value ?? {}

async function markRead(userId, conversationId) {
  const value = { ...(await readTimes(userId)), [conversationId]: new Date().toISOString() }
  must(await db.from('app_settings').upsert({ key: readKey(userId), value }, { onConflict: 'key' }))
}

async function summary(user, convo, since) {
  let unreadQuery = db.from('messages').select('id', { count: 'exact', head: true }).eq('conversation_id', convo.id).neq('sender_id', user.id)
  if (since) unreadQuery = unreadQuery.gt('created_at', since)
  const [last, unread, others] = await Promise.all([
    db.from('messages').select('body, sender_id, created_at').eq('conversation_id', convo.id).order('created_at', { ascending: false }).limit(1),
    unreadQuery,
    convo.kind === 'company'
      ? db.from('companies').select('name').eq('id', convo.company_id).maybeSingle()
      : db.from('conversation_members').select('user_id').eq('conversation_id', convo.id).neq('user_id', user.id).limit(1),
  ])
  if (unread.error) throw unread.error
  let title = convo.kind === 'company' ? must(others)?.name : null
  if (convo.kind === 'private') {
    const otherId = must(others)[0]?.user_id
    const p = otherId ? must(await db.from('profiles').select('name, username').eq('id', otherId).maybeSingle()) : null
    title = p?.name || p?.username
  }
  const lastMessage = must(last)[0] ?? null
  return { id: convo.id, kind: convo.kind, companyId: convo.company_id, title: title || '?', lastMessage, unread: unread.count ?? 0, createdAt: convo.created_at }
}

router.get('/users', handle(async (req, res) => {
  res.json({ users: await findContacts(req.user, req.query.q ?? '') })
}))

router.get('/conversations', handle(async (req, res) => {
  const ids = must(await db.from('conversation_members').select('conversation_id').eq('user_id', req.user.id)).map((r) => r.conversation_id)
  if (!ids.length) return res.json({ conversations: [] })
  const rows = must(await db.from('conversations').select('id, kind, company_id, created_at').in('id', ids).neq('kind', 'ai').limit(100))
  const allowed = (await Promise.all(rows.map((c) => access(req.user, c.id).then((ok) => (ok ? c : null))))).filter(Boolean)
  const times = await readTimes(req.user.id)
  const list = await Promise.all(allowed.map((c) => summary(req.user, c, times[c.id])))
  const when = (c) => c.lastMessage?.created_at ?? c.createdAt
  res.json({ conversations: list.sort((a, b) => when(b).localeCompare(when(a))) })
}))

router.post('/conversations/private', handle(async (req, res) => {
  const body = z.object({ userId: uuid }).safeParse(req.body)
  const conversationId = body.success ? await privateConversation(req.user, body.data.userId) : null
  if (!conversationId) return fail(res, 404, 'not_found', 'You cannot message that person')
  res.json({ conversationId })
}))

router.get('/companies/:companyId', handle(async (req, res) => {
  const id = uuid.safeParse(req.params.companyId)
  const members = id.success && req.user.status === 'active' ? await companyMemberIds(id.data) : []
  if (!members.includes(req.user.id)) return fail(res, 403, 'not_allowed', 'You cannot open this group chat')
  res.json({ conversationId: await companyConversation(id.data, members) })
}))

router.get('/conversations/:id/messages', handle(async (req, res) => {
  const convo = await access(req.user, req.params.id)
  if (!convo) return fail(res, 404, 'not_found', 'Conversation not found')
  const before = z.string().datetime({ offset: true }).safeParse(req.query.before)
  let query = db.from('messages').select('id, sender_id, body, created_at').eq('conversation_id', convo.id)
  if (before.success) query = query.lt('created_at', before.data)
  const rows = must(await query.order('created_at', { ascending: false }).limit(PAGE)).reverse()
  const senders = [...new Set(rows.map((m) => m.sender_id).filter(Boolean))]
  const people = senders.length ? must(await db.from('profiles').select('id, name, username').in('id', senders)) : []
  const names = new Map(people.map((p) => [p.id, p.name || p.username]))
  if (!before.success) await markRead(req.user.id, convo.id)
  res.json({ messages: rows.map((m) => ({ ...m, senderName: names.get(m.sender_id) ?? null })) })
}))

router.post('/conversations/:id/messages', handle(async (req, res) => {
  const body = z.object({ body: z.string().trim().min(1).max(MAX_BODY) }).safeParse(req.body)
  if (!body.success) return fail(res, 400, 'invalid', 'Write a message first')
  const message = await sendMessage(req.user, req.params.id, body.data.body)
  if (!message) return fail(res, 404, 'not_found', 'Conversation not found')
  await markRead(req.user.id, req.params.id)
  res.status(201).json({ message })
}))
