// api/lib/appliers/company_change.js (Phase 10, ONCE)
// Runs AFTER an admin approves a 'company_change' proposal. Edits company fields with the service role.
// Payload (the AI tool in api/ai/tools/admin.js and this file must agree):
//   { companyId: uuid, changes: { name?, industry?, description?, owner_name?, currency?, tax_country? } }
// If the proposal row has a company_id column, that is used when the payload has no companyId.
// Problems are thrown as errors; the proposal service marks the proposal as failed and keeps the message.
import { z } from 'zod'
import { writeAudit } from '../audit.js'

export const kind = 'company_change'

const COLUMNS = 'id, name, logo_url, industry, description, owner_name, tax_country, currency, created_by, created_at'

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .nullish()

const changesSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    industry: optionalText(120),
    description: optionalText(2000),
    owner_name: optionalText(120),
    currency: z
      .string()
      .trim()
      .length(3)
      .transform((v) => v.toUpperCase()),
    tax_country: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .refine((v) => v === '' || /^[A-Z]{2}$/.test(v), 'Use a 2-letter country code')
      .transform((v) => v || null)
      .nullish(),
  })
  .partial()
  .strict()

const payloadSchema = z.object({
  companyId: z.string().uuid().optional(),
  changes: changesSchema,
})

export const apply = async (proposal, { adminDb, reviewerId }) => {
  const parsed = payloadSchema.safeParse(proposal.payload ?? {})
  if (!parsed.success) {
    throw new Error(`The company change is not valid: ${parsed.error.issues.map((i) => i.path.join('.') || 'payload').join(', ')}`)
  }
  const companyId = parsed.data.companyId ?? proposal.company_id
  const changes = parsed.data.changes
  if (!companyId) throw new Error('The company change does not say which company it is for')
  if (Object.keys(changes).length === 0) throw new Error('The company change does not change anything')

  const { data: before, error: findError } = await adminDb.from('companies').select(COLUMNS).eq('id', companyId).maybeSingle()
  if (findError) throw new Error(`Could not read the company: ${findError.message}`)
  if (!before) throw new Error('That company no longer exists')

  const { data: after, error } = await adminDb.from('companies').update(changes).eq('id', companyId).select(COLUMNS).single()
  if (error) throw new Error(`Could not update the company: ${error.message}`)

  const changed = Object.keys(changes).filter((k) => (before[k] ?? null) !== (after[k] ?? null))
  await writeAudit(reviewerId, 'company.update', 'company', companyId, {
    viaProposal: proposal.id ?? null,
    changes: Object.fromEntries(changed.map((k) => [k, { from: before[k] ?? null, to: after[k] ?? null }])),
  })

  return { ok: true, result: { companyId, name: after.name, changed } }
}
