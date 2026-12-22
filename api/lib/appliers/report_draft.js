// api/lib/appliers/report_draft.js (Phase 15, ONCE)
// Approving a report draft publishes it: the client pages show report_draft proposals with status 'applied'.
// Nothing else is written; this only refuses a draft that a client could not read.
export const kind = 'report_draft'

export async function apply(proposal) {
  const { title, period, data } = proposal.payload ?? {}
  if (!proposal.company_id) throw new Error('This report has no company')
  if (typeof title !== 'string' || !title.trim()) throw new Error('The report needs a title')
  if (typeof period !== 'string') throw new Error('The report period must be text')
  if (!data || typeof data !== 'object') throw new Error('The report has no figures')
  return { ok: true, result: { published: true } }
}
