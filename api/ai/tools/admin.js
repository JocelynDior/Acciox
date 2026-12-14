// api/ai/tools/admin.js (Phase 10, ONCE)
// AI tools for admins: look up people and companies (read) and PROPOSE a company change or a user action.
// The AI never changes anything itself. A proposal waits until an admin approves it, then the applier runs:
//   propose_company_change -> kind 'company_change' -> api/lib/appliers/company_change.js
//   propose_user_action    -> kind 'user_action'    -> api/lib/appliers/user_action.js
// This file's default export is a LIST of tools (api/ai/tools/index.js, Phase 12, accepts a tool or a list of tools).
// ctx = { userId, role, companyIds, db (as the signed-in user), propose(p), calculate }
// A user_action proposal is not about one company, so it is sent with companyId: null.
import { ROLES, STATUS } from '../../../shared/roles.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const COMPANY_FIELDS = ['name', 'industry', 'description', 'owner_name', 'currency', 'tax_country']
const USER_ACTIONS = ['approve', 'suspend', 'change_role']

const assertAdmin = (ctx) => {
  if (ctx.role !== 'admin') throw new Error('Only an admin can use this tool')
}

const limitFrom = (value, fallback = 20) => {
  const n = Math.trunc(Number(value))
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), 50) : fallback
}

// characters that have a meaning inside a database filter are removed from search text
const searchTerm = (q) => String(q ?? '').replace(/[,()*%\\"'`]/g, ' ').trim().slice(0, 80)

const confidenceFrom = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? Math.min(Math.max(Math.round(n), 0), 100) : 50
}

const reasonFrom = (value) => {
  const text = String(value ?? '').trim()
  if (!text) throw new Error('Give a short reason in plain language so the admin knows why you propose this')
  return text.slice(0, 1000)
}

const requireUuid = (value, label) => {
  if (typeof value !== 'string' || !UUID.test(value)) throw new Error(`${label} must be an id from the lookup tools`)
  return value
}

// Checks and cleans the company fields the model wants to change. Mirrors the rules in api/routes/companies.js.
function cleanChanges(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('changes must be an object')
  const out = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!COMPANY_FIELDS.includes(key)) throw new Error(`"${key}" cannot be changed. Allowed fields: ${COMPANY_FIELDS.join(', ')}`)
    if (value === undefined) continue
    const text = value === null ? '' : String(value).trim()
    if (key === 'name') {
      if (!text || text.length > 120) throw new Error('name must be 1 to 120 characters')
      out.name = text
    } else if (key === 'currency') {
      if (!/^[A-Za-z]{3}$/.test(text)) throw new Error('currency must be a 3-letter code such as USD')
      out.currency = text.toUpperCase()
    } else if (key === 'tax_country') {
      if (text && !/^[A-Za-z]{2}$/.test(text)) throw new Error('tax_country must be a 2-letter country code such as ZA')
      out.tax_country = text ? text.toUpperCase() : null
    } else {
      const max = key === 'description' ? 2000 : 120
      if (text.length > max) throw new Error(`${key} must be at most ${max} characters`)
      out[key] = text || null
    }
  }
  return out
}

const listUsers = {
  name: 'list_users',
  description:
    'List people with an Acciox account (admin only). Filter by status or role, or search by name, email or username. Read only. Use it to find the id of a person before proposing an action.',
  access: 'read',
  parameters: {
    type: 'object',
    properties: {
      status: { type: 'string', enum: STATUS, description: 'pending = waiting for approval' },
      role: { type: 'string', enum: ROLES },
      search: { type: 'string', description: 'Part of a name, email or username' },
      limit: { type: 'number', description: 'How many to return, 1 to 50 (default 20)' },
    },
    required: [],
  },
  run: async (args, ctx) => {
    assertAdmin(ctx)
    let query = ctx.db
      .from('profiles')
      .select('id, name, username, email, role, status, created_at')
      .order('created_at', { ascending: false })
      .limit(limitFrom(args?.limit))
    if (STATUS.includes(args?.status)) query = query.eq('status', args.status)
    if (ROLES.includes(args?.role)) query = query.eq('role', args.role)
    const term = searchTerm(args?.search)
    if (term) query = query.or(`name.ilike.%${term}%,email.ilike.%${term}%,username.ilike.%${term}%`)
    const { data, error } = await query
    if (error) throw new Error(`Could not read users: ${error.message}`)
    return data ?? []
  },
}

const listCompanies = {
  name: 'list_companies',
  description:
    'List companies (admin only). Search by name, industry or owner. Read only. Use it to find the id of a company before proposing a change.',
  access: 'read',
  parameters: {
    type: 'object',
    properties: {
      search: { type: 'string', description: 'Part of a company name, industry or owner' },
      limit: { type: 'number', description: 'How many to return, 1 to 50 (default 20)' },
    },
    required: [],
  },
  run: async (args, ctx) => {
    assertAdmin(ctx)
    let query = ctx.db
      .from('companies')
      .select('id, name, industry, description, owner_name, tax_country, currency, created_at')
      .order('name')
      .limit(limitFrom(args?.limit))
    const term = searchTerm(args?.search)
    if (term) query = query.or(`name.ilike.%${term}%,industry.ilike.%${term}%,owner_name.ilike.%${term}%`)
    const { data, error } = await query
    if (error) throw new Error(`Could not read companies: ${error.message}`)
    return data ?? []
  },
}

const proposeCompanyChange = {
  name: 'propose_company_change',
  description:
    'Propose a change to a company\'s details (name, industry, description, owner_name, currency, tax_country). Nothing changes until an admin approves it. Only send the fields that should change.',
  access: 'propose',
  parameters: {
    type: 'object',
    properties: {
      companyId: { type: 'string', description: 'Company id from list_companies' },
      changes: {
        type: 'object',
        description: 'Only the fields to change. currency is a 3-letter code, tax_country a 2-letter code (empty to clear).',
        properties: {
          name: { type: 'string' },
          industry: { type: 'string' },
          description: { type: 'string' },
          owner_name: { type: 'string' },
          currency: { type: 'string' },
          tax_country: { type: 'string' },
        },
      },
      reason: { type: 'string', description: 'One or two plain sentences: why this change is proposed' },
      confidence: { type: 'number', description: 'Your own confidence from 0 to 100' },
    },
    required: ['companyId', 'changes', 'reason', 'confidence'],
  },
  run: async (args, ctx) => {
    assertAdmin(ctx)
    const companyId = requireUuid(args?.companyId, 'companyId')
    const reason = reasonFrom(args?.reason)
    const requested = cleanChanges(args?.changes)

    const { data: company, error } = await ctx.db
      .from('companies')
      .select('id, name, industry, description, owner_name, tax_country, currency')
      .eq('id', companyId)
      .maybeSingle()
    if (error) throw new Error(`Could not read the company: ${error.message}`)
    if (!company) throw new Error('That company does not exist')

    const changes = Object.fromEntries(Object.entries(requested).filter(([key, value]) => (company[key] ?? null) !== value))
    if (Object.keys(changes).length === 0) throw new Error('Those values are already set, so there is nothing to change')

    const lines = Object.entries(changes).map(([key, value]) => `${key}: ${company[key] ?? '(empty)'} -> ${value ?? '(empty)'}`)
    const proposal = await ctx.propose({
      companyId,
      kind: 'company_change',
      title: `Change details for ${company.name}`,
      explanation: `${reason}\n\n${lines.join('\n')}`,
      payload: { companyId, changes },
      modelConfidence: confidenceFrom(args?.confidence),
      checks: [
        { name: 'company_exists', passed: true },
        { name: 'values_valid', passed: true },
        { name: 'changes_something', passed: true },
      ],
      sources: [],
    })
    return { proposed: true, proposalId: proposal?.id ?? null, status: 'pending', note: 'An admin must approve this before anything changes.' }
  },
}

const proposeUserAction = {
  name: 'propose_user_action',
  description:
    'Propose approving a pending account, suspending an active account, or changing a person\'s role. Nothing changes until an admin approves it. Deleting accounts cannot be proposed.',
  access: 'propose',
  parameters: {
    type: 'object',
    properties: {
      userId: { type: 'string', description: 'Person id from list_users' },
      action: { type: 'string', enum: USER_ACTIONS },
      role: { type: 'string', enum: ROLES, description: 'Required for change_role. Optional for approve (the role to give on approval).' },
      reason: { type: 'string', description: 'One or two plain sentences: why this is proposed' },
      confidence: { type: 'number', description: 'Your own confidence from 0 to 100' },
    },
    required: ['userId', 'action', 'reason', 'confidence'],
  },
  run: async (args, ctx) => {
    assertAdmin(ctx)
    const userId = requireUuid(args?.userId, 'userId')
    const action = args?.action
    if (!USER_ACTIONS.includes(action)) throw new Error(`action must be one of: ${USER_ACTIONS.join(', ')}`)
    const reason = reasonFrom(args?.reason)
    const role = args?.role
    if (role !== undefined && !ROLES.includes(role)) throw new Error(`role must be one of: ${ROLES.join(', ')}`)
    if (action === 'change_role' && !role) throw new Error('change_role needs a role')
    if (userId === ctx.userId) throw new Error('An admin cannot change their own account')

    const { data: person, error } = await ctx.db.from('profiles').select('id, name, email, role, status').eq('id', userId).maybeSingle()
    if (error) throw new Error(`Could not read the user: ${error.message}`)
    if (!person) throw new Error('That user does not exist')

    let title
    let payload
    if (action === 'approve') {
      if (person.status !== 'pending') throw new Error('Only pending accounts can be approved')
      payload = { userId, action, ...(role ? { role } : {}) }
      title = `Approve ${person.name || person.email}${role ? ` as ${role}` : ''}`
    } else if (action === 'suspend') {
      if (person.status !== 'active') throw new Error('Only active accounts can be suspended')
      payload = { userId, action }
      title = `Suspend ${person.name || person.email}`
    } else {
      if (person.role === role) throw new Error(`This person already has the ${role} role`)
      payload = { userId, action, role }
      title = `Change ${person.name || person.email} from ${person.role} to ${role}`
    }

    const proposal = await ctx.propose({
      companyId: null,
      kind: 'user_action',
      title,
      explanation: reason,
      payload,
      modelConfidence: confidenceFrom(args?.confidence),
      checks: [
        { name: 'user_exists', passed: true },
        { name: 'not_own_account', passed: true },
        { name: 'status_allows_action', passed: true },
      ],
      sources: [],
    })
    return { proposed: true, proposalId: proposal?.id ?? null, status: 'pending', note: 'An admin must approve this before anything changes.' }
  },
}

export default [listUsers, listCompanies, proposeCompanyChange, proposeUserAction]
