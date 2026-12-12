// api/middleware/rateLimits.js (Phase 4, ONCE)
//   loginLimiter     10 tries / 15 min per IP   (login and sign-up routes)
//   adminKeyLimiter  10 tries / 15 min per IP   (admin key check)
//   aiLimiter        20 requests / 1 min per user
// Render sits behind a proxy, so server.js must call app.set('trust proxy', 1) for req.ip to be the real visitor.
import rateLimit from 'express-rate-limit'

const tooMany = { error: 'Too many attempts, please try again later' }

const base = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: tooMany,
}

export const loginLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 10,
})

export const adminKeyLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 10,
})

export const aiLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 20,
  // runs after verifyToken, so every signed-in person gets their own allowance
  keyGenerator: (req) => req.user?.id ?? req.ip,
})
