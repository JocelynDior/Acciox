// api/routes/admin-settings.js (Phase 10, ONCE)
// Admin-only AI settings, stored as ONE row in app_settings: key = 'ai_settings', value = the object below.
// Later phases read that row (Phase 12 for provider and model, Phase 13 for minConfidenceForBatch).
//   GET /api/admin/ai-settings   -> { provider, model, minConfidenceForBatch, lowConfidenceBelow }
//   PUT /api/admin/ai-settings   any of those fields -> the full saved object
// No API keys are stored here. Keys stay in Render environment variables.
import { Router } from 'express'
import { z } from 'zod'
import { requireRole } from '../middleware/requireRole.js'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'
import { writeAudit } from '../lib/audit.js'

export const mount = '/api/admin/ai-settings'
export const router = Router()
router.use(requireRole('admin'))

const KEY = 'ai_settings'

const DEFAULTS = {
  provider: 'gemini', // 'gemini' | 'openai_compatible'
  model: 'gemini-2.5-flash',
  minConfidenceForBatch: 85, // batch approval only allowed when every item is at or above this
  lowConfidenceBelow: 60, // proposals under this are shown as low confidence
}

const patchSchema = z
  .object({
    provider: z.enum(['gemini', 'openai_compatible']),
    model: z.string().trim().min(1).max(100),
    minConfidenceForBatch: z.number().int().min(0).max(100),
    lowConfidenceBelow: z.number().int().min(0).max(100),
  })
  .partial()
  .strict()

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res)
  } catch (err) {
    next(err)
  }
}

async function readSettings() {
  const { data, error } = await supabaseAdmin.from('app_settings').select('value').eq('key', KEY).maybeSingle()
  if (error) throw error
  return { ...DEFAULTS, ...(data?.value ?? {}) }
}

router.get(
  '/',
  handle(async (req, res) => {
    res.json(await readSettings())
  }),
)

router.put(
  '/',
  handle(async (req, res) => {
    const patch = patchSchema.parse(req.body ?? {})
    const before = await readSettings()
    const after = { ...before, ...patch }

    if (after.lowConfidenceBelow > after.minConfidenceForBatch) {
      return res.status(400).json({ error: 'The low-confidence limit cannot be higher than the batch approval minimum' })
    }

    const { error } = await supabaseAdmin.from('app_settings').upsert({ key: KEY, value: after }, { onConflict: 'key' })
    if (error) throw error

    const changed = Object.keys(patch).filter((k) => before[k] !== after[k])
    if (changed.length) {
      await writeAudit(req.user.id, 'settings.ai_update', 'app_settings', KEY, {
        changes: Object.fromEntries(changed.map((k) => [k, { from: before[k], to: after[k] }])),
      })
    }
    res.json(after)
  }),
)
