// api/ai/tools/expenses.js (Phase 15, ONCE)
//   list_expense_claims  (read)     staff only
//   review_expense       (propose)  -> 'expense_decision' proposal
// The assistant cannot open receipt files. It only knows whether one is attached.
import { companyFor, confidence, passed, waiting, words } from './payroll.js'

const COLUMNS = 'id, staff_name, amount, category, receipt_url, status'

const listClaims = {
  name: 'list_expense_claims',
  description: "List a company's expense claims waiting for a decision, and whether each has a receipt. Read only. The receipt files themselves cannot be read.",
  access: 'read',
  parameters: { type: 'object', properties: { companyId: { type: 'string' } }, required: ['companyId'] },
  run: async (args, ctx) => {
    const companyId = companyFor(args, ctx)
    const { data, error } = await ctx.db.from('expense_claims').select(COLUMNS).eq('company_id', companyId).eq('status', 'submitted').limit(100)
    if (error) throw new Error('Could not read the expense claims')
    return { claims: data.map(({ receipt_url, ...c }) => ({ ...c, hasReceipt: Boolean(receipt_url) })) }
  },
}

const reviewExpense = {
  name: 'review_expense',
  description: 'Suggest approving or rejecting ONE submitted claim. Nothing changes until an accountant or bookkeeper approves. Do not claim to have read the receipt.',
  access: 'propose',
  parameters: {
    type: 'object',
    properties: {
      companyId: { type: 'string' },
      claimId: { type: 'string' },
      decision: { type: 'string', enum: ['approved', 'rejected'] },
      reason: { type: 'string' },
      confidence: { type: 'number', description: '0 to 100' },
    },
    required: ['companyId', 'claimId', 'decision', 'reason', 'confidence'],
  },
  run: async (args, ctx) => {
    const companyId = companyFor(args, ctx, ['accountant', 'bookkeeper'])
    const reason = words(args.reason, 'reason', 1500)
    const { data: claim, error } = await ctx.db.from('expense_claims').select(COLUMNS).eq('id', args.claimId).eq('company_id', companyId).maybeSingle()
    if (error || !claim) throw new Error('Claim not found. Use list_expense_claims.')
    if (claim.status !== 'submitted') throw new Error('That claim has already been decided')
    return waiting(
      await ctx.propose({
        companyId,
        kind: 'expense_decision',
        title: `${args.decision === 'approved' ? 'Approve' : 'Reject'} expense: ${claim.staff_name}, ${claim.category}, ${claim.amount}`,
        explanation: `${reason}\n\nThe receipt file was not read by the assistant. Please open it before approving.`,
        payload: { claimId: claim.id, decision: args.decision, reason },
        modelConfidence: confidence(args.confidence),
        checks: [...passed('company_access', 'payload_valid', 'references_exist'), { name: 'receipt_attached', passed: Boolean(claim.receipt_url), cap: 60 }],
        sources: [],
      }),
    )
  },
}

export default [listClaims, reviewExpense]
