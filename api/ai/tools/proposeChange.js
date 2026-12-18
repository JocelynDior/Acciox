// api/ai/tools/proposeChange.js (Phase 12, ONCE)
// THE write path. The AI cannot change anything itself: it can only ask, and this tool saves the ask as a proposal
// with status 'pending'. Nothing changes until a human approves it (Phase 13) and the matching applier runs.
//
// The model supplies its own confidence, but the CHECKS are computed here by code, never taken from the model:
//   company_access      the company is one this person may use
//   payload_valid       the payload is a non-empty object of reasonable size
//   references_exist    every transaction, account, invoice, employee or bank line id in the payload exists in that company
// A failed check caps the confidence score (api/lib/confidence.js).
//
// Company and user changes (kinds company_change and user_action) have their own tools in admin.js.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PROPOSAL_KINDS } from '../../../shared/proposalKinds.js'
import { canSeeCompany } from './companySummary.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const appliersDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../lib/appliers')
const MAX_PAYLOAD_CHARS = 100_000
const MAX_REFERENCES = 200

// payload field -> the table it points at
const REFERENCE_TABLES = {
  transactionId: 'transactions',
  accountId: 'accounts',
  invoiceId: 'invoices',
  employeeId: 'employees',
  bankLineId: 'bank_lines',
}

const KINDS = Object.entries(PROPOSAL_KINDS)
  .filter(([, def]) => def.domain !== 'admin')
  .map(([kind]) => kind)

const BOOKS_ROLES = ['accountant', 'bookkeeper']

const text = (value, label, max) => {
  const s = String(value ?? '').trim()
  if (!s) throw new Error(`${label} is required`)
  return s.slice(0, max)
}

const confidenceFrom = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 0), 100) : 50
}

function parsePayload(raw) {
  if (String(raw ?? '').length > MAX_PAYLOAD_CHARS) throw new Error('The payload is too large. Split the work into several proposals.')
  let payload
  try {
    payload = JSON.parse(raw)
  } catch {
    throw new Error('payloadJson must be valid JSON text')
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || Object.keys(payload).length === 0) {
    throw new Error('payloadJson must be a JSON object with the details of exactly what should be applied')
  }
  return payload
}

// every id found under the known keys, anywhere inside the payload
function collectReferences(value, found = new Map()) {
  if (Array.isArray(value)) value.forEach((v) => collectReferences(v, found))
  else if (value && typeof value === 'object') {
    for (const [key, v] of Object.entries(value)) {
      const table = REFERENCE_TABLES[key]
      if (table && typeof v === 'string') (found.get(table) ?? found.set(table, new Set()).get(table)).add(v)
      else collectReferences(v, found)
    }
  }
  return found
}

async function referencesExist(payload, companyId, db) {
  const found = collectReferences(payload)
  let total = 0
  for (const ids of found.values()) total += ids.size
  if (total === 0) return { passed: true }
  if (total > MAX_REFERENCES) return { passed: false, cap: 30 }

  for (const [table, ids] of found) {
    const list = [...ids]
    if (list.some((id) => !UUID.test(id))) return { passed: false, cap: 30 }
    const { count, error } = await db.from(table).select('id', { count: 'exact', head: true }).eq('company_id', companyId).in('id', list)
    if (error || count !== list.length) return { passed: false, cap: 30 } // checked through the database rules, so another company's rows count as missing
  }
  return { passed: true }
}

function cleanSources(sources) {
  return (Array.isArray(sources) ? sources : [])
    .filter((s) => s && typeof s.quote === 'string' && s.quote.trim())
    .slice(0, 10)
    .map((s) => ({ ...(typeof s.taxReportId === 'string' && UUID.test(s.taxReportId) ? { taxReportId: s.taxReportId } : {}), quote: s.quote.trim().slice(0, 500) }))
}

export default {
  name: 'propose_change',
  description:
    'Ask for a change to a company\'s books. This does NOT change anything: it saves a proposal that an accountant or bookkeeper must approve. ' +
    'This is the only way you can change anything. Give a clear title, a plain-language explanation of why, your honest confidence from 0 to 100, ' +
    'and payloadJson: JSON text of exactly what should be applied if a person approves (use real ids from your read tools, never invented ones). ' +
    'For tax_calc add sources with a quote from the active tax report. ' +
    `Kinds: ${KINDS.join(', ')}. Company or user changes are not made with this tool.`,
  access: 'propose',
  parameters: {
    type: 'object',
    properties: {
      companyId: { type: 'string', description: 'The company this is about (required for books changes)' },
      kind: { type: 'string', enum: KINDS },
      title: { type: 'string', description: 'One line, for example "Categorise 14 bank lines"' },
      explanation: { type: 'string', description: 'Plain language: why you propose this and anything unusual' },
      payloadJson: { type: 'string', description: 'JSON text of an object with exactly what will be applied on approval' },
      confidence: { type: 'number', description: 'Your own confidence, 0 to 100' },
      sources: {
        type: 'array',
        description: 'Quotes that support the proposal (needed for tax_calc)',
        items: { type: 'object', properties: { taxReportId: { type: 'string' }, quote: { type: 'string' } }, required: ['quote'] },
      },
    },
    required: ['kind', 'title', 'explanation', 'payloadJson', 'confidence'],
  },
  run: async (args, ctx) => {
    const def = PROPOSAL_KINDS[args.kind]
    if (!def || def.domain === 'admin') throw new Error('Company and user changes have their own tools. Use those.')
    if (def.domain === 'books' && !BOOKS_ROLES.includes(ctx.role)) {
      throw new Error('Only an accountant or bookkeeper can ask for changes to a company\'s books')
    }

    const companyId = args.companyId ?? null
    if (def.domain === 'books' && !companyId) throw new Error('companyId is required for changes to the books')
    if (companyId) {
      if (!UUID.test(companyId)) throw new Error('companyId must be an id of one of the companies you can see')
      if (!canSeeCompany(ctx, companyId)) throw new Error('You do not have access to that company')
      const { data, error } = await ctx.db.from('companies').select('id').eq('id', companyId).maybeSingle()
      if (error || !data) throw new Error('Company not found')
    }

    const title = text(args.title, 'title', 200)
    const explanation = text(args.explanation, 'explanation', 2000)
    const payload = parsePayload(args.payloadJson)

    const reference = companyId ? await referencesExist(payload, companyId, ctx.db) : { passed: true }
    const checks = [
      { name: 'company_access', passed: true },
      { name: 'payload_valid', passed: true },
      { name: 'references_exist', ...reference },
    ]

    const proposal = await ctx.propose({
      companyId,
      kind: args.kind,
      title,
      explanation,
      payload,
      modelConfidence: confidenceFrom(args.confidence),
      checks,
      sources: cleanSources(args.sources),
      needsSource: args.kind === 'tax_calc',
    })

    const applierReady = fs.existsSync(path.join(appliersDir, `${args.kind}.js`))
    return {
      proposed: true,
      proposalId: proposal?.id ?? null,
      status: 'pending',
      confidence: proposal?.confidence ?? null,
      failedChecks: checks.filter((c) => !c.passed).map((c) => c.name),
      note:
        def.domain === 'personal'
          ? 'The person who asked must approve this before anything changes.'
          : 'An accountant or bookkeeper must approve this before anything changes.' +
            (applierReady ? '' : ' This kind of change cannot be applied yet, so it will wait in the queue.'),
    }
  },
}
