// api/routes/companies.js (Phase 10, ONCE)
// Companies: who may see which one, and the admin tools to create and set them up.
//   GET    /api/companies                    companies visible to this user (admin: all, staff: imported, client: shared)  ?q=
//   GET    /api/companies/importable         companies a staff member has not imported yet           (accountant, bookkeeper)
//   GET    /api/companies/:id                one company; admins also get clientIds and clients
//   POST   /api/companies                    create                                                  (admin)
//   PATCH  /api/companies/:id                change name, industry, description, owner_name, currency, tax_country  (admin)
//   DELETE /api/companies/:id                                                                        (admin)
//   PUT    /api/companies/:id/clients        { clientIds: [uuid] }  replaces who may read it         (admin)
//   PUT    /api/companies/:id/tax-country    { country }  2-letter code, or null to clear            (admin)
//   POST   /api/companies/:id/logo           { fileName, dataBase64 }  image only, max 2 MB          (admin)
//   POST   /api/companies/:id/import         add to my companies                                     (accountant, bookkeeper)
//   DELETE /api/companies/:id/import         remove from my companies                                (accountant, bookkeeper)
// Visibility is checked here with explicit lookups, and the database rules back it up for anything read as the user.
import { Router } from 'express'
import { z } from 'zod'
import { requireRole } from '../middleware/requireRole.js'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { writeAudit } from '../lib/audit.js'

export const mount = '/api/companies'
export const router = Router()

const COLUMNS = 'id, name, logo_url, industry, description, owner_name, tax_country, currency, created_by, created_at'
const LOGO_BUCKET = 'company-logos'
const MAX_LOGO_BYTES = 2 * 1024 * 1024

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    next(err)
  }
}

const notFound = (res) => res.status(404).json({ error: 'Company not found' })

// ---------- input checks ----------
const idParams = z.object({ id: z.string().uuid() })
const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .nullish()
const countryCode = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => v === '' || /^[A-Z]{2}$/.test(v), 'Use a 2-letter country code')
  .transform((v) => v || null)
  .nullish()

const fields = {
  name: z.string().trim().min(1).max(120),
  industry: optionalText(120),
  description: optionalText(2000),
  owner_name: optionalText(120),
  currency: z
    .string()
    .trim()
    .length(3)
    .transform((v) => v.toUpperCase()),
  tax_country: countryCode,
}
const createBody = z.object(fields).strict()
const patchBody = z.object(fields).partial().strict()
const clientsBody = z.object({ clientIds: z.array(z.string().uuid()).max(500) })
const taxCountryBody = z.object({ country: countryCode })
const logoBody = z.object({ fileName: z.string().trim().min(1).max(200), dataBase64: z.string().min(1) })
const listQuery = z.object({ q: z.string().trim().max(80).optional() })

// characters that have a meaning inside a PostgREST filter are removed from search text
const searchTerm = (q) => (q ?? '').replace(/[,()*%\\"'`]/g, ' ').trim()
const applySearch = (query, q) => {
  const term = searchTerm(q)
  return term ? query.or(`name.ilike.%${term}%,industry.ilike.%${term}%,owner_name.ilike.%${term}%`) : query
}

// ---------- who can see what ----------
const linkFor = (role) =>
  role === 'client' ? { table: 'company_clients', column: 'client_id' } : { table: 'company_staff', column: 'staff_id' }

// null = every company (admin), otherwise the list of company ids this person may see
async function visibleCompanyIds(user) {
  if (user.role === 'admin') return null
  const { table, column } = linkFor(user.role)
  const { data, error } = await supabaseAdmin.from(table).select('company_id').eq(column, user.id)
  if (error) throw error
  return (data ?? []).map((r) => r.company_id)
}

async function canSee(user, companyId) {
  if (user.role === 'admin') return true
  const { table, column } = linkFor(user.role)
  const { data, error } = await supabaseAdmin
    .from(table)
    .select('company_id')
    .eq('company_id', companyId)
    .eq(column, user.id)
    .maybeSingle()
  if (error) throw error
  return Boolean(data)
}

async function findCompany(id) {
  const { data, error } = await supabaseAdmin.from('companies').select(COLUMNS).eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

// ---------- logo helpers ----------
function detectImage(buf) {
  if (buf.length < 12) return null
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ext: 'png', type: 'image/png' }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' }
  if (buf.toString('ascii', 0, 4) === 'GIF8') return { ext: 'gif', type: 'image/gif' }
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { ext: 'webp', type: 'image/webp' }
  return null // SVG is refused on purpose: it can carry scripts
}

function storagePathFromUrl(url) {
  const marker = `/${LOGO_BUCKET}/`
  const at = typeof url === 'string' ? url.indexOf(marker) : -1
  if (at < 0) return null
  return decodeURIComponent(url.slice(at + marker.length).split('?')[0])
}

// ---------- reading ----------
router.get(
  '/',
  handle(async (req, res) => {
    const { q } = listQuery.parse(req.query)
    const ids = await visibleCompanyIds(req.user)
    if (ids && ids.length === 0) return res.json([])
    let query = supabaseAdmin.from('companies').select(COLUMNS).order('name').limit(500)
    if (ids) query = query.in('id', ids)
    const { data, error } = await applySearch(query, q)
    if (error) throw error
    res.json(data ?? [])
  }),
)

// must stay above '/:id'
router.get(
  '/importable',
  requireRole('accountant', 'bookkeeper'),
  handle(async (req, res) => {
    const { q } = listQuery.parse(req.query)
    const imported = await visibleCompanyIds(req.user)
    let query = supabaseAdmin
      .from('companies')
      .select('id, name, logo_url, industry, tax_country, currency')
      .order('name')
      .limit(500)
    if (imported.length) query = query.not('id', 'in', `(${imported.join(',')})`)
    const { data, error } = await applySearch(query, q)
    if (error) throw error
    res.json(data ?? [])
  }),
)

router.get(
  '/:id',
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    if (!(await canSee(req.user, id))) return notFound(res)
    const company = await findCompany(id)
    if (!company) return notFound(res)
    if (req.user.role !== 'admin') return res.json(company)

    const { data: links, error } = await supabaseAdmin.from('company_clients').select('client_id').eq('company_id', id)
    if (error) throw error
    const clientIds = (links ?? []).map((l) => l.client_id)
    let clients = []
    if (clientIds.length) {
      const { data, error: clientError } = await supabaseAdmin
        .from('profiles')
        .select('id, name, email, status')
        .in('id', clientIds)
      if (clientError) throw clientError
      clients = data ?? []
    }
    res.json({ ...company, clientIds, clients })
  }),
)

// ---------- admin: create, change, delete ----------
router.post(
  '/',
  requireRole('admin'),
  handle(async (req, res) => {
    const body = createBody.parse(req.body ?? {})
    const { data, error } = await supabaseAdmin
      .from('companies')
      .insert({ ...body, currency: body.currency ?? 'USD', created_by: req.user.id })
      .select(COLUMNS)
      .single()
    if (error) throw error
    await writeAudit(req.user.id, 'company.create', 'company', data.id, { name: data.name })
    res.status(201).json(data)
  }),
)

router.patch(
  '/:id',
  requireRole('admin'),
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    const patch = patchBody.parse(req.body ?? {})
    if (Object.keys(patch).length === 0) return res.status(400).json({ error: 'Nothing to change' })
    const before = await findCompany(id)
    if (!before) return notFound(res)

    const { data, error } = await supabaseAdmin.from('companies').update(patch).eq('id', id).select(COLUMNS).single()
    if (error) throw error
    const changed = Object.keys(patch).filter((k) => (before[k] ?? null) !== (data[k] ?? null))
    if (changed.length) {
      await writeAudit(req.user.id, 'company.update', 'company', id, {
        changes: Object.fromEntries(changed.map((k) => [k, { from: before[k] ?? null, to: data[k] ?? null }])),
      })
    }
    res.json(data)
  }),
)

router.delete(
  '/:id',
  requireRole('admin'),
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    const company = await findCompany(id)
    if (!company) return notFound(res)

    const { error } = await supabaseAdmin.from('companies').delete().eq('id', id)
    if (error) {
      console.error('delete company failed:', error.message)
      return res.status(409).json({ error: 'This company has books or other records linked to it and cannot be deleted.' })
    }
    await writeAudit(req.user.id, 'company.delete', 'company', id, { name: company.name })
    const oldPath = storagePathFromUrl(company.logo_url)
    if (oldPath) await supabaseAdmin.storage.from(LOGO_BUCKET).remove([oldPath])
    res.json({ ok: true })
  }),
)

// ---------- admin: client access, tax country, logo ----------
router.put(
  '/:id/clients',
  requireRole('admin'),
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    const { clientIds } = clientsBody.parse(req.body ?? {})
    if (!(await findCompany(id))) return notFound(res)
    const want = new Set(clientIds)

    if (want.size) {
      const { data, error } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('role', 'client')
        .in('id', [...want])
      if (error) throw error
      if ((data ?? []).length !== want.size) return res.status(400).json({ error: 'Every selected person must be a client' })
    }

    const { data: current, error: currentError } = await supabaseAdmin.from('company_clients').select('client_id').eq('company_id', id)
    if (currentError) throw currentError
    const have = new Set((current ?? []).map((r) => r.client_id))
    const toAdd = [...want].filter((c) => !have.has(c))
    const toRemove = [...have].filter((c) => !want.has(c))

    if (toRemove.length) {
      const { error } = await supabaseAdmin.from('company_clients').delete().eq('company_id', id).in('client_id', toRemove)
      if (error) throw error
    }
    if (toAdd.length) {
      const { error } = await supabaseAdmin.from('company_clients').insert(toAdd.map((client_id) => ({ company_id: id, client_id })))
      if (error) throw error
    }
    if (toAdd.length || toRemove.length) {
      await writeAudit(req.user.id, 'company.clients', 'company', id, { added: toAdd, removed: toRemove })
    }
    res.json({ ok: true, clientIds: [...want] })
  }),
)

router.put(
  '/:id/tax-country',
  requireRole('admin'),
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    const { country } = taxCountryBody.parse(req.body ?? {})
    const before = await findCompany(id)
    if (!before) return notFound(res)

    const { data, error } = await supabaseAdmin
      .from('companies')
      .update({ tax_country: country ?? null })
      .eq('id', id)
      .select(COLUMNS)
      .single()
    if (error) throw error
    if ((before.tax_country ?? null) !== (data.tax_country ?? null)) {
      await writeAudit(req.user.id, 'company.tax_country', 'company', id, { from: before.tax_country ?? null, to: data.tax_country ?? null })
    }
    res.json(data)
  }),
)

router.post(
  '/:id/logo',
  requireRole('admin'),
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    const { dataBase64 } = logoBody.parse(req.body ?? {})
    const company = await findCompany(id)
    if (!company) return notFound(res)

    const base64 = dataBase64.replace(/^data:[^;]+;base64,/, '')
    if (Math.ceil((base64.length * 3) / 4) > MAX_LOGO_BYTES + 3) return res.status(413).json({ error: 'The logo is larger than 2 MB' })
    const buffer = Buffer.from(base64, 'base64')
    if (buffer.length === 0 || buffer.length > MAX_LOGO_BYTES) return res.status(413).json({ error: 'The logo is larger than 2 MB' })
    const image = detectImage(buffer)
    if (!image) return res.status(400).json({ error: 'The logo must be a PNG, JPG, WEBP or GIF image' })

    const path = `${id}/logo-${Date.now()}.${image.ext}`
    const { error: uploadError } = await supabaseAdmin.storage
      .from(LOGO_BUCKET)
      .upload(path, buffer, { contentType: image.type, upsert: false, cacheControl: '3600' })
    if (uploadError) throw uploadError
    const { data: publicUrl } = supabaseAdmin.storage.from(LOGO_BUCKET).getPublicUrl(path)

    const { data, error } = await supabaseAdmin
      .from('companies')
      .update({ logo_url: publicUrl.publicUrl })
      .eq('id', id)
      .select(COLUMNS)
      .single()
    if (error) {
      await supabaseAdmin.storage.from(LOGO_BUCKET).remove([path])
      throw error
    }

    const oldPath = storagePathFromUrl(company.logo_url)
    if (oldPath && oldPath !== path) await supabaseAdmin.storage.from(LOGO_BUCKET).remove([oldPath])
    await writeAudit(req.user.id, 'company.logo', 'company', id, { name: company.name })
    res.json(data)
  }),
)

// ---------- staff: import into "my companies" ----------
router.post(
  '/:id/import',
  requireRole('accountant', 'bookkeeper'),
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    const company = await findCompany(id)
    if (!company) return notFound(res)
    if (await canSee(req.user, id)) return res.json({ ok: true, alreadyImported: true })

    const { error } = await supabaseAdmin.from('company_staff').insert({ company_id: id, staff_id: req.user.id })
    if (error) throw error
    await writeAudit(req.user.id, 'company.import', 'company', id, { name: company.name })
    res.status(201).json({ ok: true })
  }),
)

router.delete(
  '/:id/import',
  requireRole('accountant', 'bookkeeper'),
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    const { error } = await supabaseAdmin.from('company_staff').delete().eq('company_id', id).eq('staff_id', req.user.id)
    if (error) throw error
    await writeAudit(req.user.id, 'company.remove_import', 'company', id, {})
    res.json({ ok: true })
  }),
)
