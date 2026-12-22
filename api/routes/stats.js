// api/routes/stats.js (Phase 13, ONCE)
//   GET /api/stats/ai-work?from=YYYY-MM-DD&to=YYYY-MM-DD   admin only, at most 366 days (UTC days)
// -> { total, pending, approvedUnedited, edited, rejected, avgReviewSeconds, medianReviewSeconds,
//      byKind: [...], runs: { total, failed, tokensIn, tokensOut }, truncated }
// Counts the suggestions CREATED in those dates. Numbers only, no personal details.
import { Router } from 'express'
import { z } from 'zod'
import { requireRole } from '../middleware/requireRole.js'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'

export const mount = '/api/stats'
export const router = Router()

const DAY = 86_400_000
const PAGE = 1000 // Supabase returns at most this many rows at a time
const MAX_ROWS = 20_000

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Not a real date')

const query = z
  .object({ from: day, to: day })
  .refine((q) => q.from <= q.to && (Date.parse(q.to) - Date.parse(q.from)) / DAY < 366, 'Choose up to 366 days')

async function readAll(build) {
  const rows = []
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await build().range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if ((data ?? []).length < PAGE) return { rows, truncated: false }
  }
  return { rows, truncated: true }
}

const average = (list) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null)

function median(list) {
  if (!list.length) return null
  const s = [...list].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return Math.round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2)
}

const empty = () => ({ total: 0, pending: 0, approvedUnedited: 0, edited: 0, rejected: 0, seconds: [] })

// editedIds: an edited suggestion ends as 'applied' or 'failed', so the audit log remembers it was edited
export function summarise(proposals, editedIds) {
  const all = empty()
  const kinds = new Map()
  for (const p of proposals) {
    if (!kinds.has(p.kind)) kinds.set(p.kind, empty())
    const outcome =
      p.status === 'pending' ? 'pending' : p.status === 'rejected' ? 'rejected' : p.status === 'edited' || editedIds.has(String(p.id)) ? 'edited' : 'approvedUnedited'
    const seconds = p.reviewed_at ? (Date.parse(p.reviewed_at) - Date.parse(p.created_at)) / 1000 : NaN
    for (const bucket of [all, kinds.get(p.kind)]) {
      bucket.total += 1
      bucket[outcome] += 1
      if (Number.isFinite(seconds) && seconds >= 0) bucket.seconds.push(seconds)
    }
  }
  const close = ({ seconds, ...counts }) => ({ ...counts, avgReviewSeconds: average(seconds) })
  return {
    ...close(all),
    medianReviewSeconds: median(all.seconds),
    byKind: [...kinds].map(([kind, b]) => ({ kind, ...close(b) })).sort((a, b) => b.total - a.total),
  }
}

router.get('/ai-work', requireRole('admin'), async (req, res, next) => {
  try {
    const q = query.parse(req.query)
    const start = `${q.from}T00:00:00.000Z`
    const end = `${q.to}T23:59:59.999Z`
    const between = (table, columns) => () =>
      supabaseAdmin.from(table).select(columns).gte('created_at', start).lte('created_at', end).order('created_at').order('id')

    const [proposals, runs, edits] = await Promise.all([
      readAll(between('proposals', 'id, kind, status, created_at, reviewed_at')),
      readAll(between('ai_runs', 'status, tokens_in, tokens_out')),
      // a review can happen after the chosen dates, so there is no end date here
      readAll(() => supabaseAdmin.from('audit_logs').select('entity_id').eq('action', 'proposal.edit').gte('created_at', start).order('created_at').order('id')),
    ])

    res.json({
      ...summarise(proposals.rows, new Set(edits.rows.map((r) => String(r.entity_id)))),
      runs: {
        total: runs.rows.length,
        failed: runs.rows.filter((r) => r.status === 'failed').length,
        tokensIn: runs.rows.reduce((a, r) => a + (r.tokens_in ?? 0), 0),
        tokensOut: runs.rows.reduce((a, r) => a + (r.tokens_out ?? 0), 0),
      },
      truncated: proposals.truncated || runs.truncated || edits.truncated,
    })
  } catch (err) {
    next(err)
  }
})
