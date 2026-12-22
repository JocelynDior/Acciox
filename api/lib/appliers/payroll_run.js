// api/lib/appliers/payroll_run.js (Phase 15, ONCE)
// Approving a payroll suggestion creates the run as a DRAFT. It is still approved and marked paid on the Payroll page.
// Payload: { periodStart, periodEnd, lines: [{ employeeId, gross, deductions: { tax, pension, other }, net }] }
import { createRun, runInput } from '../../routes/payroll.js'
import { writeAudit } from '../audit.js'

export const kind = 'payroll_run'

export async function apply(proposal, { reviewerId }) {
  if (!proposal.company_id) throw new Error('This suggestion has no company')
  const parsed = runInput.safeParse(proposal.payload)
  if (!parsed.success) throw new Error(`The pay run is not valid: ${parsed.error.issues[0].message}`)
  const run = await createRun(proposal.company_id, parsed.data)
  await writeAudit(reviewerId, 'payroll.create', 'payroll_run', run.id, { viaProposal: proposal.id, companyId: proposal.company_id })
  return { ok: true, result: { runId: run.id } }
}
