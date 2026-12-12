// api/middleware/verifyToken.js (Phase 4, ONCE)
// Checks the Supabase login token sent as "Authorization: Bearer <token>", loads the profile,
// and sets:
//   req.user  { id, email, role, status, name }
//   req.db    Supabase client acting AS this user, so database rules (RLS) apply to every query
// Pending accounts pass here (they may chat and use the AI). requireApproved blocks them elsewhere.
// Suspended accounts are stopped here, so they can never reach any route.
import { supabaseAdmin, createUserClient } from '../lib/supabaseAdmin.js'

const unauthorized = (res) => res.status(401).json({ error: 'Not signed in' })

export async function verifyToken(req, res, next) {
  try {
    const header = req.headers.authorization || ''
    const match = /^Bearer\s+(\S+)$/i.exec(header)
    if (!match) return unauthorized(res)
    const token = match[1]

    const { data, error } = await supabaseAdmin.auth.getUser(token)
    if (error || !data?.user) return unauthorized(res)

    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, name, email, role, status')
      .eq('id', data.user.id)
      .maybeSingle()
    if (profileError || !profile) return unauthorized(res)

    if (profile.status === 'suspended') {
      return res.status(403).json({ error: 'This account is suspended' })
    }

    req.user = {
      id: profile.id,
      email: profile.email ?? data.user.email ?? null,
      role: profile.role,
      status: profile.status,
      name: profile.name ?? null,
    }
    req.db = createUserClient(token)
    next()
  } catch (err) {
    next(err)
  }
}

export default verifyToken
