// api/ai/tools/sheet.js (Phase 18, ONCE)
//   list_spreadsheets    (read)     the user's own sheets, or a company's
//   get_spreadsheet      (read)     the filled cells of one sheet
//   propose_sheet_edit   (propose)  saves a 'sheet_edit' proposal; nothing changes until the user approves it
import { canUseCompany, findSheet, listSheets } from '../../routes/spreadsheets.js'
import { parseRef, MAX_COLS, MAX_ROWS } from '../../../src/components/spreadsheet/formulaEngine.js'

const MAX_EDITS = 200
const me = (ctx) => ({ id: ctx.userId, role: ctx.role })

const list = {
  name: 'list_spreadsheets',
  description: "List saved spreadsheets: the user's own, or a company's when companyId is given. Read only.",
  access: 'read',
  parameters: { type: 'object', properties: { companyId: { type: 'string' } } },
  run: async (args, ctx) => {
    if (args.companyId && !(await canUseCompany(me(ctx), args.companyId))) throw new Error('You do not have access to that company')
    if (ctx.role === 'client') throw new Error('Spreadsheets are for staff')
    return { spreadsheets: await listSheets(me(ctx), args.companyId ?? null) }
  },
}

const get = {
  name: 'get_spreadsheet',
  description: 'Read the filled cells of one spreadsheet: typed values and formulas. Read only.',
  access: 'read',
  parameters: { type: 'object', properties: { spreadsheetId: { type: 'string' } }, required: ['spreadsheetId'] },
  run: async (args, ctx) => {
    const sheet = await findSheet(me(ctx), args.spreadsheetId)
    if (!sheet) throw new Error('Sheet not found')
    const cells = Object.fromEntries(
      Object.entries(sheet.data?.cells ?? {})
        .filter(([, c]) => c.f || c.v !== null)
        .map(([ref, c]) => [ref, c.f ?? c.v]),
    )
    return { id: sheet.id, title: sheet.title, rows: sheet.data?.rows, cols: sheet.data?.cols, cells }
  },
}

const propose = {
  name: 'propose_sheet_edit',
  description:
    'Suggest changes to cells of a spreadsheet. Nothing changes until the user approves. ' +
    'Give the spreadsheetId, the edits (cell such as B2, and value: text, a number, a formula starting with =, or empty to clear), ' +
    'a short explanation and your confidence from 0 to 100. Formulas support + - * /, SUM, AVERAGE, MIN, MAX, ROUND and IF.',
  access: 'propose',
  parameters: {
    type: 'object',
    properties: {
      spreadsheetId: { type: 'string' },
      edits: { type: 'array', items: { type: 'object', properties: { cell: { type: 'string' }, value: { type: 'string' } }, required: ['cell', 'value'] } },
      explanation: { type: 'string' },
      confidence: { type: 'number' },
    },
    required: ['spreadsheetId', 'edits', 'explanation', 'confidence'],
  },
  run: async (args, ctx) => {
    const sheet = await findSheet(me(ctx), args.spreadsheetId)
    if (!sheet) throw new Error('Sheet not found')
    if (!args.edits.length || args.edits.length > MAX_EDITS) throw new Error(`Give between 1 and ${MAX_EDITS} edits`)
    const edits = args.edits.map((e) => {
      const ref = e.cell.trim().toUpperCase()
      const at = parseRef(ref)
      if (!at || at.col >= MAX_COLS || at.row >= MAX_ROWS) throw new Error(`${e.cell} is not a cell on the sheet`)
      return { cell: ref, value: e.value.slice(0, 2000) }
    })
    const proposal = await ctx.propose({
      companyId: sheet.company_id,
      kind: 'sheet_edit',
      title: `Edit ${edits.length} cell(s) in ${sheet.title}`.slice(0, 200),
      explanation: args.explanation.trim().slice(0, 2000),
      payload: { spreadsheetId: sheet.id, edits },
      modelConfidence: Math.min(100, Math.max(0, Math.round(args.confidence))),
      checks: [{ name: 'payload_valid', passed: true }],
      sources: [],
    })
    return { proposed: true, proposalId: proposal?.id ?? null, note: 'The user must approve this before the sheet changes.' }
  },
}

export default [list, get, propose]
