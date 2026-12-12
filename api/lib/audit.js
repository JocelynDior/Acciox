// api/lib/audit.js (Phase 4, ONCE)
// Writes one row to audit_logs: who did what, to which record, and when.
// Uses the service role because only admins can read audit_logs and nobody writes it from the website.
// A failed audit write is logged on the server but never breaks the request that caused it.
import { supabaseAdmin } from './supabaseAdmin.js'

export const writeAudit = async (actorId, action, entity, entityId = null, detail = {}) => {
  try {
    const { error } = await supabaseAdmin.from('audit_logs').insert({
      actor_id: actorId ?? null,
      action,
      entity,
      entity_id: entityId ? String(entityId) : null,
      detail: detail ?? {},
    })
    if (error) console.error('audit write failed:', error.message)
  } catch (err) {
    console.error('audit write failed:', err.message)
  }
}
