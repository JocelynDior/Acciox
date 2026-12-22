// api/lib/appliers/chat_message.js (Phase 17, ONCE)
// Sends an approved 'chat_message' proposal as the person who asked for it.
// Payload: { userId, body } or { conversationId, body }
import { z } from 'zod'
import { writeAudit } from '../audit.js'
import { privateConversation, sendMessage, MAX_BODY } from '../../routes/chat.js'

export const kind = 'chat_message'

const schema = z
  .object({ userId: z.string().uuid().optional(), conversationId: z.string().uuid().optional(), body: z.string().trim().min(1).max(MAX_BODY) })
  .strict()
  .refine((p) => Boolean(p.userId) !== Boolean(p.conversationId))

export const apply = async (proposal, { adminDb, reviewerId, requesterId }) => {
  const parsed = schema.safeParse(proposal.payload ?? {})
  if (!parsed.success) throw new Error('The message is not valid')
  if (!requesterId || requesterId !== reviewerId) throw new Error('Only the person who asked can send this message')
  const { data: user, error } = await adminDb.from('profiles').select('id, role, status').eq('id', requesterId).maybeSingle()
  if (error || !user || user.status === 'suspended') throw new Error('This account cannot send messages')

  const { userId, body } = parsed.data
  const conversationId = userId ? await privateConversation(user, userId) : parsed.data.conversationId
  const message = conversationId ? await sendMessage(user, conversationId, body) : null
  if (!message) throw new Error('You can no longer message there')
  await writeAudit(reviewerId, 'chat.send_via_ai', 'message', message.id, { viaProposal: proposal.id ?? null })
  return { ok: true, result: { conversationId, messageId: message.id } }
}
