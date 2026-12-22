// api/lib/appliers/expense_decision.js (Phase 15, ONCE)
// Approving this suggestion approves or rejects ONE submitted claim.
// Payload: { claimId, decision: 'approved' | 'rejected', reason }
import { z } from 'zod'
import { decideClaim } from '../../routes/expenses.js'
import { writeAudit } from '../audit.js'

export const kind = 'expense_decision'

const payload = z.object({ claimId: z.string().uuid(), decision: z.enum(['approved', 'rejected']), reason: z.string().max(1500).optional() })

export async function apply(proposal, { reviewerId }) {
  if (!proposal.company_id) throw new Error('This suggestion has no company')
  const parsed = payload.safeParse(proposal.payload)
  if (!parsed.success) throw new Error('The expense decision is not valid')
  const { claimId, decision, reason } = parsed.data
  await decideClaim(proposal.company_id, claimId, decision)
  await writeAudit(reviewerId, `expense.${decision}`, 'expense_claim', claimId, { viaProposal: proposal.id, companyId: proposal.company_id, reason })
  return { ok: true, result: { claimId, decision } }
}
