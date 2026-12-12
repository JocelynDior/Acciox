// shared/proposalKinds.js (Phase 4, ONCE)
// Every proposal kind, its domain and who may approve it. The AI, the proposals queue and the
// server appliers all read this one list (website AND server).
// A kind whose applier file does not exist yet shows "Coming in Phase N" and cannot be approved.
export const PROPOSAL_KINDS = {
  // books domain: approved by an accountant or bookkeeper
  transaction_create: { domain: 'books', phase: 14 },
  transaction_categorize: { domain: 'books', phase: 14 },
  reconciliation_match: { domain: 'books', phase: 14 },
  invoice_draft: { domain: 'books', phase: 14 },
  invoice_reminder: { domain: 'books', phase: 14 },
  payroll_run: { domain: 'books', phase: 15 },
  expense_decision: { domain: 'books', phase: 15 },
  report_draft: { domain: 'books', phase: 15 },
  advice_draft: { domain: 'books', phase: 15 },
  tax_calc: { domain: 'books', phase: 16 },
  // admin domain: approved by an admin
  company_change: { domain: 'admin', phase: 10 },
  user_action: { domain: 'admin', phase: 10 },
  // personal domain: approved by the person who asked
  chat_message: { domain: 'personal', phase: 17 },
  sheet_edit: { domain: 'personal', phase: 18 },
}

// Admin is READ-ONLY on books proposals.
export const APPROVERS = { books: ['accountant', 'bookkeeper'], admin: ['admin'], personal: ['requester'] }

export const isProposalKind = (kind) => Object.hasOwn(PROPOSAL_KINDS, kind)

// canApprove('tax_calc', 'bookkeeper') -> true
// For personal kinds pass isRequester = true when the signed-in user is the person who asked.
export const canApprove = (kind, role, isRequester = false) => {
  if (!isProposalKind(kind)) return false
  const allowed = APPROVERS[PROPOSAL_KINDS[kind].domain]
  return allowed.includes('requester') ? Boolean(isRequester) : allowed.includes(role)
}
