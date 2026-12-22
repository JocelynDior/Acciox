// api/ai/tools/chat.js (Phase 17, ONCE)
//   list_chat_contacts     (read)     people this user may message
//   propose_chat_message   (propose)  saves a 'chat_message' proposal; nothing is sent until the user approves it
import { access, findContacts, MAX_BODY } from '../../routes/chat.js'

const me = (ctx) => ({ id: ctx.userId, role: ctx.role, status: 'active' }) // pending accounts get no tools

const contacts = {
  name: 'list_chat_contacts',
  description: 'Find people the user can send a chat message to, by name. Returns id, name and role. Read only.',
  access: 'read',
  parameters: { type: 'object', properties: { search: { type: 'string', description: 'Part of a name' } } },
  run: async (args, ctx) => ({ users: await findContacts(me(ctx), args.search ?? '') }),
}

const propose = {
  name: 'propose_chat_message',
  description:
    'Draft a chat message on the user\'s behalf. It is NOT sent: the user must approve it first. ' +
    'Give userId (from list_chat_contacts) for a private message, or conversationId for an existing chat, plus the message and your confidence from 0 to 100.',
  access: 'propose',
  parameters: {
    type: 'object',
    properties: {
      userId: { type: 'string' },
      conversationId: { type: 'string' },
      body: { type: 'string', description: 'The message text' },
      confidence: { type: 'number' },
    },
    required: ['body', 'confidence'],
  },
  run: async (args, ctx) => {
    const body = String(args.body ?? '').trim().slice(0, MAX_BODY)
    if (!body) throw new Error('body is required')
    let target
    let name
    if (args.userId) {
      const person = (await findContacts(me(ctx))).find((u) => u.id === args.userId)
      if (!person) throw new Error('Unknown person. Use an id from list_chat_contacts.')
      target = { userId: person.id }
      name = person.name
    } else {
      if (!(await access(me(ctx), args.conversationId))) throw new Error('Give a userId, or a conversationId the user belongs to')
      target = { conversationId: args.conversationId }
      name = 'a chat'
    }
    const proposal = await ctx.propose({
      companyId: null,
      kind: 'chat_message',
      title: `Send a message to ${name}`.slice(0, 200),
      explanation: body.slice(0, 2000),
      payload: { ...target, body },
      modelConfidence: Math.min(100, Math.max(0, Math.round(Number(args.confidence) || 50))),
      checks: [{ name: 'payload_valid', passed: true }],
      sources: [],
    })
    return { proposed: true, proposalId: proposal?.id ?? null, note: 'The user must approve this before it is sent.' }
  },
}

export default [contacts, propose]
