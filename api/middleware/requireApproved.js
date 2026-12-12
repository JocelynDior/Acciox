// api/middleware/requireApproved.js (Phase 4, ONCE)
// Runs after verifyToken. Only accounts an admin has approved (status 'active') get through.
// Pending accounts get 403 with code 'pending_approval'; the website sends them to /pending-approval.
export function requireApproved(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Not signed in' })
  if (req.user.status !== 'active') {
    return res.status(403).json({
      error: 'Your account is waiting for admin approval',
      code: 'pending_approval',
    })
  }
  next()
}

export default requireApproved
