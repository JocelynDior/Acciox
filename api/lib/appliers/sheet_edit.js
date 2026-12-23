// api/lib/appliers/sheet_edit.js (Phase 18, ONCE)
// Writes an approved 'sheet_edit' proposal, only for the person who asked.
// Payload: { spreadsheetId, edits: [{ cell, value }] }
import { z } from 'zod'
import { writeAudit } from '../audit.js'
import { findSheet, sheetData, updateSheet } from '../../routes/spreadsheets.js'
import { parseRef, toCell } from '../../../src/components/spreadsheet/formulaEngine.js'

export const kind = 'sheet_edit'

const schema = z
  .object({
    spreadsheetId: z.string().uuid(),
    edits: z.array(z.object({ cell: z.string().refine((r) => Boolean(parseRef(r))), value: z.string().max(2000) })).min(1).max(200),
  })
  .strict()

export const apply = async (proposal, { adminDb, reviewerId, requesterId }) => {
  const parsed = schema.safeParse(proposal.payload ?? {})
  if (!parsed.success) throw new Error('The edit is not valid')
  if (!requesterId || requesterId !== reviewerId) throw new Error('Only the person who asked can apply this edit')
  const { data: user, error } = await adminDb.from('profiles').select('id, role, status').eq('id', requesterId).maybeSingle()
  if (error || !user || user.status !== 'active') throw new Error('This account cannot edit sheets')
  const sheet = await findSheet(user, parsed.data.spreadsheetId)
  if (!sheet) throw new Error('You can no longer edit this sheet')

  const data = { rows: 100, cols: 26, ...sheet.data, cells: { ...sheet.data?.cells } }
  for (const { cell, value } of parsed.data.edits) {
    const { row, col } = parseRef(cell)
    data.cells[cell] = toCell(value, data.cells[cell])
    data.rows = Math.max(data.rows, row + 1)
    data.cols = Math.max(data.cols, col + 1)
  }
  const checked = sheetData.safeParse(data)
  if (!checked.success) throw new Error('The sheet would be too large')
  await updateSheet(sheet.id, { data: checked.data })
  await writeAudit(reviewerId, 'sheet.edit_via_ai', 'spreadsheet', sheet.id, { viaProposal: proposal.id ?? null })
  return { ok: true, result: { spreadsheetId: sheet.id, cells: parsed.data.edits.length } }
}
