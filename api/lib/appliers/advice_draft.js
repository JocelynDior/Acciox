// api/lib/appliers/advice_draft.js (Phase 15, ONCE)
// Approving an advice note publishes it: clients only ever see advice_draft proposals with status 'applied'.
export const kind = 'advice_draft'

export async function apply(proposal) {
  const { title, body } = proposal.payload ?? {}
  if (!proposal.company_id) throw new Error('This advice note has no company')
  if (typeof title !== 'string' || !title.trim()) throw new Error('The advice note needs a title')
  if (typeof body !== 'string' || !body.trim()) throw new Error('The advice note is empty')
  return { ok: true, result: { published: true } }
}
