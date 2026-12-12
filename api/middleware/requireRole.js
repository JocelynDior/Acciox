// api/middleware/requireRole.js (Phase 4, ONCE)
// Usage: router.post('/x', requireRole('admin', 'accountant'), handler)
// Runs after verifyToken. A signed-in user with the wrong role gets 403.
import { ROLES } from '../../shared/roles.js'

export function requireRole(...allowed) {
  const wanted = allowed.flat()
  const unknown = wanted.filter((r) => !ROLES.includes(r))
  if (wanted.length === 0 || unknown.length) {
    // a typo here would silently lock everyone out, so fail when the server starts
    throw new Error(`requireRole: unknown or missing role(s): ${unknown.join(', ') || '(none given)'}`)
  }
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Not signed in' })
    if (!wanted.includes(req.user.role)) return res.status(403).json({ error: 'Not allowed' })
    next()
  }
}

export default requireRole
