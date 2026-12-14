// api/routes/admin-users.js (Phase 10, ONCE)
// Admin-only account management. Role and status can only be changed here (service role), never from the website.
//   GET    /api/admin/users?status=pending|active|suspended&role=&q=   -> [profile]
//   POST   /api/admin/users/:id/approve   { role? }   pending -> active, writes audit + sends a notification
//   POST   /api/admin/users/:id/reject               deletes a PENDING account (login + profile)
//   POST   /api/admin/users/:id/suspend               active -> suspended
//   POST   /api/admin/users/:id/unsuspend             suspended -> active
//   PATCH  /api/admin/users/:id           { role }
//   DELETE /api/admin/users/:id                       deletes login + profile (audited)
// An admin cannot suspend, delete or change the role of their own account, so there is always one admin left.
import { Router } from 'express'
import { z } from 'zod'
import { requireRole } from '../middleware/requireRole.js'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { writeAudit } from '../lib/audit.js'
import { ROLES, STATUS } from '../../shared/roles.js'

export const mount = '/api/admin/users'
export const router = Router()
router.use(requireRole('admin'))

const COLUMNS = 'id, name, username, email, role, status, avatar_url, created_at, approved_by, approved_at'

const idParams = z.object({ id: z.string().uuid() })
const roleBody = z.object({ role: z.enum(ROLES) })
const approveBody = z.object({ role: z.enum(ROLES).optional() })
const listQuery = z.object({
  status: z.enum(STATUS).optional(),
  role: z.enum(ROLES).optional(),
  q: z.string().trim().max(80).optional(),
})

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    next(err)
  }
}

const notFound = (res) => res.status(404).json({ error: 'User not found' })
const ownAccount = (res) => res.status(409).json({ error: 'You cannot do this to your own account' })
const cannotDelete = (res) =>
  res.status(409).json({ error: 'This account has records linked to it and cannot be deleted. Suspend it instead.' })

async function findProfile(id) {
  const { data, error } = await supabaseAdmin.from('profiles').select(COLUMNS).eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

async function updateProfile(id, changes) {
  const { data, error } = await supabaseAdmin.from('profiles').update(changes).eq('id', id).select(COLUMNS).single()
  if (error) throw error
  return data
}

// Removes the login first (so nobody can sign in any more), then the profile row if it is still there.
// Returns false when the account has records linked to it that block the delete.
async function removeAccount(id) {
  const { error } = await supabaseAdmin.auth.admin.deleteUser(id)
  if (error && error.status !== 404) {
    console.error('delete user failed:', error.message)
    return false
  }
  const { error: profileError } = await supabaseAdmin.from('profiles').delete().eq('id', id)
  if (profileError) console.error('delete profile failed:', profileError.message)
  return true
}

router.get(
  '/',
  handle(async (req, res) => {
    const { status, role, q } = listQuery.parse(req.query)
    let query = req.db.from('profiles').select(COLUMNS).order('created_at', { ascending: false }).limit(500)
    if (status) query = query.eq('status', status)
    if (role) query = query.eq('role', role)
    // characters that have a meaning inside a PostgREST filter are removed from the search text
    const term = (q ?? '').replace(/[,()*%\\"'`]/g, ' ').trim()
    if (term) query = query.or(`name.ilike.%${term}%,email.ilike.%${term}%,username.ilike.%${term}%`)
    const { data, error } = await query
    if (error) throw error
    res.json(data ?? [])
  }),
)

router.post(
  '/:id/approve',
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    const { role } = approveBody.parse(req.body ?? {})
    const target = await findProfile(id)
    if (!target) return notFound(res)
    if (target.status !== 'pending') return res.status(409).json({ error: 'Only pending accounts can be approved' })

    const profile = await updateProfile(id, {
      status: 'active',
      role: role ?? target.role,
      approved_by: req.user.id,
      approved_at: new Date().toISOString(),
    })
    await writeAudit(req.user.id, 'user.approve', 'profile', id, {
      email: target.email,
      requestedRole: target.role,
      role: profile.role,
    })

    const { error } = await supabaseAdmin.from('notifications').insert({
      user_id: id,
      kind: 'account_approved',
      title: 'Account approved',
      body: 'Your account has been approved. All features are now available.',
      link: '/home',
    })
    if (error) console.error('approval notification failed:', error.message)

    res.json({ ok: true, profile })
  }),
)

router.post(
  '/:id/reject',
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    if (id === req.user.id) return ownAccount(res)
    const target = await findProfile(id)
    if (!target) return notFound(res)
    if (target.status !== 'pending') return res.status(409).json({ error: 'Only pending accounts can be rejected' })

    await writeAudit(req.user.id, 'user.reject', 'profile', id, { email: target.email, role: target.role })
    if (!(await removeAccount(id))) return cannotDelete(res)
    res.json({ ok: true })
  }),
)

router.post(
  '/:id/suspend',
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    if (id === req.user.id) return ownAccount(res)
    const target = await findProfile(id)
    if (!target) return notFound(res)
    if (target.status !== 'active') return res.status(409).json({ error: 'Only active accounts can be suspended' })

    const profile = await updateProfile(id, { status: 'suspended' })
    await writeAudit(req.user.id, 'user.suspend', 'profile', id, { email: target.email, role: target.role })
    res.json({ ok: true, profile })
  }),
)

router.post(
  '/:id/unsuspend',
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    const target = await findProfile(id)
    if (!target) return notFound(res)
    if (target.status !== 'suspended') return res.status(409).json({ error: 'Only suspended accounts can be reactivated' })

    const profile = await updateProfile(id, { status: 'active' })
    await writeAudit(req.user.id, 'user.unsuspend', 'profile', id, { email: target.email, role: target.role })
    res.json({ ok: true, profile })
  }),
)

router.patch(
  '/:id',
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    const { role } = roleBody.parse(req.body ?? {})
    if (id === req.user.id) return ownAccount(res)
    const target = await findProfile(id)
    if (!target) return notFound(res)
    if (target.role === role) return res.json({ ok: true, profile: target })

    const profile = await updateProfile(id, { role })
    await writeAudit(req.user.id, 'user.role_change', 'profile', id, { email: target.email, from: target.role, to: role })
    res.json({ ok: true, profile })
  }),
)

router.delete(
  '/:id',
  handle(async (req, res) => {
    const { id } = idParams.parse(req.params)
    if (id === req.user.id) return ownAccount(res)
    const target = await findProfile(id)
    if (!target) return notFound(res)

    await writeAudit(req.user.id, 'user.delete', 'profile', id, {
      email: target.email,
      role: target.role,
      status: target.status,
    })
    if (!(await removeAccount(id))) return cannotDelete(res)
    res.json({ ok: true })
  }),
)
