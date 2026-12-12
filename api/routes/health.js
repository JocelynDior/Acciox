// api/routes/health.js (Phase 4, ONCE)
// GET /api/health -> { ok: true }. Open to everyone, so Render can check the server is alive.
import { Router } from 'express'

export const mount = '/api/health'
export const open = true
export const router = Router()

router.get('/', (req, res) => {
  res.json({ ok: true })
})
