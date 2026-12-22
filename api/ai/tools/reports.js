// api/ai/tools/reports.js (Phase 15, ONCE)
//   draft_report  (propose)  -> 'report_draft'. The figures are calculated from the books, not by the model.
//   draft_advice  (propose)  -> 'advice_draft'
// A client sees either one only after an accountant or bookkeeper approves it.
import { computeReport, reportPayload, REPORT_TYPES } from '../../routes/reports.js'
import { companyFor, confidence, passed, realDate, waiting, words } from './payroll.js'

const BOOKS = ['accountant', 'bookkeeper']
const NAMES = { profit_loss: 'Profit and loss', balance: 'Balance overview', cashflow: 'Cash flow', vat: 'Sales and purchases' }

const draftReport = {
  name: 'draft_report',
  description:
    'Suggest a report for the client. The figures are calculated for you and returned. Write summaryText in plain language without quoting any number you were not given. ' +
    'Nothing is published until an accountant or bookkeeper approves it.',
  access: 'propose',
  parameters: {
    type: 'object',
    properties: {
      companyId: { type: 'string' },
      type: { type: 'string', enum: REPORT_TYPES },
      from: { type: 'string', description: 'YYYY-MM-DD' },
      to: { type: 'string', description: 'YYYY-MM-DD' },
      summaryText: { type: 'string' },
      confidence: { type: 'number', description: '0 to 100' },
    },
    required: ['companyId', 'type', 'from', 'to', 'summaryText', 'confidence'],
  },
  run: async (args, ctx) => {
    const companyId = companyFor(args, ctx, BOOKS)
    const from = realDate(args.from, 'from')
    const to = realDate(args.to, 'to')
    const { data: company, error } = await ctx.db.from('companies').select('id, currency').eq('id', companyId).maybeSingle()
    if (error || !company) throw new Error('Company not found')
    const data = await computeReport(company, { type: args.type, from, to }, ctx.db)
    const summaryText = words(args.summaryText, 'summaryText', 4000)
    const title = `${NAMES[args.type]} ${from} to ${to}`
    const proposal = await ctx.propose({
      companyId,
      kind: 'report_draft',
      title,
      explanation: `${summaryText.slice(0, 1500)}\n\nThe figures were calculated from the books. Please check the wording of the summary against them.`,
      payload: reportPayload({ type: args.type, from, to, title, data, summaryText }),
      modelConfidence: confidence(args.confidence),
      checks: passed('company_access', 'values_valid'),
      sources: [],
    })
    return { ...waiting(proposal), figures: data.summary }
  },
}

const draftAdvice = {
  name: 'draft_advice',
  description: 'Suggest a short financial advice note for a client. Base it only on figures you have read. It is published only after an accountant or bookkeeper approves it.',
  access: 'propose',
  parameters: {
    type: 'object',
    properties: {
      companyId: { type: 'string' },
      title: { type: 'string' },
      body: { type: 'string', description: 'The note as the client will read it' },
      reason: { type: 'string', description: 'What the note is based on' },
      confidence: { type: 'number', description: '0 to 100' },
    },
    required: ['companyId', 'title', 'body', 'reason', 'confidence'],
  },
  run: async (args, ctx) => {
    const companyId = companyFor(args, ctx, BOOKS)
    const title = words(args.title, 'title', 200)
    const body = words(args.body, 'body', 4000)
    return waiting(
      await ctx.propose({
        companyId,
        kind: 'advice_draft',
        title,
        explanation: `${words(args.reason, 'reason', 1000)}\n\nNote for the client:\n${body.slice(0, 900)}`,
        payload: { companyId, title, body },
        modelConfidence: confidence(args.confidence),
        checks: passed('company_access', 'payload_valid'),
        sources: [],
      }),
    )
  },
}

export default [draftReport, draftAdvice]
