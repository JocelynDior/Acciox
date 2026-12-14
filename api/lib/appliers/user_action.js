// api/lib/appliers/user_action.js (Phase 10, ONCE)
// Runs AFTER an admin approves a 'user_action' proposal. Changes a person's status or role with the service role.
// Payload (the AI tool in api/ai/tools/admin.js and this file must agree):
//   { userId: uuid, action: 'approve', role?: role }     pending -> active, optionally with a different role
//   { userId: uuid, action: 'suspend' }                   active  -> suspended
//   { userId: uuid, action: 'change_role', role: role }
// Same rules as api/routes/admin-users.js: never your own account, and only the allowed status changes.
// Deleting accounts is not something the AI can propose. Problems are thrown as errors; the proposal service
// marks the proposal as failed and keeps the message.
import { z } from 'zod'
import { writeAudit } from '../audit.js'
import { ROLES } from '../../../shared/roles.js'

export const kind = 'user_action'

const COLUMNS = 'id, name, email, role, status'

const userId = z.string().uuid()
const payloadSchema = z.discriminatedUnion('action', [
  z.object({ userId, action: z.literal('approve'), role: z.enum(ROLES).optional() }),
  z.object({ userId, action: z.literal('suspend') }),
  z.object({ userId, action: z.literal('change_role'), role: z.enum(ROLES) }),
])

export const apply = async (proposal, { adminDb, reviewerId }) => {
  const parsed = payloadSchema.safeParse(proposal.payload ?? {})
  if (!parsed.success) {
    throw new Error(`The user action is not valid: ${parsed.error.issues.map((i) => i.path.join('.') || 'payload').join(', ')}`)
  }
  const payload = parsed.data
  if (payload.userId === reviewerId) throw new Error('An admin cannot change their own account')

  const { data: target, error: findError } = await adminDb.from('profiles').select(COLUMNS).eq('id', payload.userId).maybeSingle()
  if (findError) throw new Error(`Could not read the user: ${findError.message}`)
  if (!target) throw new Error('That user no longer exists')

  let changes
  let auditAction
  let auditDetail

  if (payload.action === 'approve') {
    if (target.status !== 'pending') throw new Error('Only pending accounts can be approved')
    changes = {
      status: 'active',
      role: payload.role ?? target.role,
      approved_by: reviewerId,
      approved_at: new Date().toISOString(),
    }
    auditAction = 'user.approve'
    auditDetail = { email: target.email, requestedRole: target.role, role: changes.role }
  } else if (payload.action === 'suspend') {
    if (target.status !== 'active') throw new Error('Only active accounts can be suspended')
    changes = { status: 'suspended' }
    auditAction = 'user.suspend'
    auditDetail = { email: target.email, role: target.role }
  } else {
    if (target.role === payload.role) throw new Error(`This user already has the ${payload.role} role`)
    changes = { role: payload.role }
    auditAction = 'user.role_change'
    auditDetail = { email: target.email, from: target.role, to: payload.role }
  }

  const { data: after, error } = await adminDb.from('profiles').update(changes).eq('id', payload.userId).select(COLUMNS).single()
  if (error) throw new Error(`Could not update the user: ${error.message}`)

  await writeAudit(reviewerId, auditAction, 'profile', payload.userId, { ...auditDetail, viaProposal: proposal.id ?? null })

  if (payload.action === 'approve') {
    const { error: notifyError } = await adminDb.from('notifications').insert({
      user_id: payload.userId,
      kind: 'account_approved',
      title: 'Account approved',
      body: 'Your account has been approved. All features are now available.',
      link: '/home',
    })
    if (notifyError) console.error('approval notification failed:', notifyError.message)
  }

  return { ok: true, result: { userId: payload.userId, action: payload.action, role: after.role, status: after.status } }
}
