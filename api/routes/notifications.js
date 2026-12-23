// api/routes/notifications.js (Phase 18)
//   GET  /api/notifications?unread=1          the caller's 100 newest
//   POST /api/notifications/read  { ids }     marks the caller's own rows as read
// Pending accounts may use it, so they can see news about their approval.
import { Router } from 'express'
import { z } from 'zod'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'

export const mount = '/api/notifications'
export const router = Router()
export const allowPending = true

const readBody = z.object({ ids: z.array(z.string().uuid()).min(1).max(100) })

router.get('/', async (req, res, next) => {
  try {
    let query = supabaseAdmin
      .from('notifications')
      .select('id, kind, title, body, link, read, created_at')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(100)
    if (req.query.unread === '1') query = query.eq('read', false)
    const { data, error } = await query
    if (error) throw error
    res.json(data)
  } catch (err) {
    next(err)
  }
})

router.post('/read', async (req, res, next) => {
  try {
    const { ids } = readBody.parse(req.body ?? {})
    const { error } = await supabaseAdmin.from('notifications').update({ read: true }).eq('user_id', req.user.id).in('id', ids)
    if (error) throw error
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})
