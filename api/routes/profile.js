// api/routes/profile.js (Phase 18)
//   PATCH /api/profile  { name?, username?, preferred_language?, preferred_theme?, avatar? }
//   avatar = { dataBase64 } uploads a new photo, null removes it. PNG, JPEG or WebP, max 2 MB.
// Pending accounts may use it. Only the caller's own row is ever touched; role and status cannot be sent.
import { Router } from 'express'
import { z } from 'zod'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { USERNAME_RE } from '../lib/authService.js'

export const mount = '/api/profile'
export const router = Router()
export const allowPending = true

const BUCKET = 'avatars'
const MAX_BYTES = 2 * 1024 * 1024
const COLUMNS = 'id, name, username, email, role, status, avatar_key, avatar_url, preferred_language, preferred_theme'

const body = z
  .object({
    name: z.string().trim().min(1).max(120),
    username: z.union([z.literal(''), z.string().trim().regex(USERNAME_RE)]).nullable(),
    preferred_language: z.enum(['en', 'es']),
    preferred_theme: z.enum(['system', 'light', 'dark']),
    avatar: z.object({ dataBase64: z.string().min(1) }).nullable(),
  })
  .partial()
  .strict()

function detectImage(buf) {
  if (buf.length < 12) return null
  if (buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG') return { ext: 'png', type: 'image/png' }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' }
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { ext: 'webp', type: 'image/webp' }
  return null
}

router.patch('/', async (req, res, next) => {
  try {
    const { avatar, ...changes } = body.parse(req.body ?? {})
    if (changes.username !== undefined) changes.username = changes.username ? changes.username.toLowerCase() : null

    let oldKey = null
    let newKey = null
    if (avatar !== undefined) {
      const { data: current, error } = await supabaseAdmin.from('profiles').select('avatar_key').eq('id', req.user.id).single()
      if (error) throw error
      oldKey = current.avatar_key
      changes.avatar_key = null
      changes.avatar_url = null

      if (avatar) {
        const buf = Buffer.from(avatar.dataBase64.replace(/^data:[^,]*,/, ''), 'base64')
        const image = detectImage(buf)
        if (!image || buf.length > MAX_BYTES) return res.status(400).json({ error: 'Use a PNG, JPEG or WebP picture up to 2 MB' })
        newKey = `${req.user.id}/avatar-${Date.now()}.${image.ext}`
        const { error: uploadError } = await supabaseAdmin.storage.from(BUCKET).upload(newKey, buf, { contentType: image.type })
        if (uploadError) throw uploadError
        changes.avatar_key = newKey
        changes.avatar_url = supabaseAdmin.storage.from(BUCKET).getPublicUrl(newKey).data.publicUrl
      }
    }

    if (Object.keys(changes).length === 0) return res.status(400).json({ error: 'Nothing to change' })

    const { data, error } = await supabaseAdmin.from('profiles').update(changes).eq('id', req.user.id).select(COLUMNS).single()
    if (error) {
      if (newKey) await supabaseAdmin.storage.from(BUCKET).remove([newKey])
      if (error.code === '23505') return res.status(409).json({ error: 'That username is taken' })
      throw error
    }
    if (oldKey) await supabaseAdmin.storage.from(BUCKET).remove([oldKey])
    res.json(data)
  } catch (err) {
    next(err)
  }
})
