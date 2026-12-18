// src/services/aiClient.js (Phase 12, ONCE)
// The website's one way to talk to the AI endpoints. Replaces aiOrchestrator.js.
//
//   const result = await sendChat({ message, conversationId, context: { route, companyId }, language, signal,
//                                   onText: (piece) => ..., onTool: ({ name, status }) => ..., onMeta: ({ conversationId, runId }) => ... })
//     -> { conversationId, runId, text, proposals: [{ id, kind, title, confidence }] }
//     Throws ApiError (message is safe to show; .code is 'ai_not_configured', 'ai_rate_limited', 'ai_error',
//     'ai_failed', 'pending_approval' ...). A stopped request (signal aborted) throws an AbortError: ignore it.
//   const { conversationId, messages } = await loadConversation()    messages: [{ id, from: 'me'|'ai', body, created_at }]
//   const { runId } = await startWork({ companyId, task, language })  staff only; results arrive as proposals + a notification
//   toolLabel(t, 'get_company_summary') -> words for a tool name, with a fallback for tools added in later phases
//
// The server streams one JSON object per "data:" line (see api/routes/ai.js). createEventParser() turns the raw
// pieces of that stream back into whole events, however the network cut them up.
import { apiFetch, apiStream, ApiError } from '../api/apiClient'

export const MAX_MESSAGE_CHARS = 4000

export function createEventParser(onEvent) {
  let buffer = ''
  const flushBlock = (block) => {
    for (const line of block.split('\n')) {
      if (!line.startsWith('data:')) continue
      const json = line.slice(5).trim()
      if (!json) continue
      try {
        onEvent(JSON.parse(json))
      } catch (err) {
        if (err instanceof SyntaxError) continue // a damaged line is skipped, the rest still works
        throw err
      }
    }
  }
  return {
    push(chunk) {
      buffer += chunk.replace(/\r\n/g, '\n')
      let cut
      while ((cut = buffer.indexOf('\n\n')) !== -1) {
        flushBlock(buffer.slice(0, cut))
        buffer = buffer.slice(cut + 2)
      }
    },
    end() {
      if (buffer.trim()) flushBlock(buffer)
      buffer = ''
    },
  }
}

export async function sendChat({ message, conversationId, context, language, signal, onText, onTool, onMeta } = {}) {
  const body = { message }
  if (conversationId) body.conversationId = conversationId
  if (language) body.language = language
  if (context) {
    body.context = {}
    if (context.route) body.context.route = String(context.route).slice(0, 200)
    if (context.companyId) body.context.companyId = context.companyId
  }

  const result = { conversationId: conversationId ?? null, runId: null, text: '', proposals: [] }
  let failure = null
  let finished = false

  const parser = createEventParser((event) => {
    switch (event?.type) {
      case 'meta':
        result.conversationId = event.conversationId ?? result.conversationId
        result.runId = event.runId ?? null
        onMeta?.({ conversationId: result.conversationId, runId: result.runId })
        break
      case 'text':
        result.text += event.text ?? ''
        onText?.(event.text ?? '')
        break
      case 'tool':
        onTool?.({ name: event.name, status: event.status })
        break
      case 'done':
        finished = true
        result.proposals = Array.isArray(event.proposals) ? event.proposals : []
        break
      case 'error':
        failure = new ApiError(event.error || 'The assistant ran into a problem. Please try again.', 0, event.code ?? 'ai_failed')
        break
      default:
        break // an event type from a newer server is ignored
    }
  })

  await apiStream('/api/ai/chat', { body, signal, onChunk: (chunk) => parser.push(chunk) })
  parser.end()
  if (failure) throw failure
  if (!finished) throw new ApiError('The answer was cut short. Please try again.', 0, 'ai_cut_short')
  return result
}

export const loadConversation = () => apiFetch('/api/ai/conversation')

export const startWork = ({ companyId, task, language }) =>
  apiFetch('/api/ai/work', { method: 'POST', body: { companyId, task, ...(language ? { language } : {}) } })

// "Looking at the company" for a known tool; a tidy "Using get transactions" for one added later.
export function toolLabel(t, name) {
  const key = `ai.tool_${name}`
  const known = t(key)
  if (known !== key) return known
  return t('ai.tool_other', { name: String(name ?? '').replace(/_/g, ' ') })
}

// Words for an error from the AI endpoints (ApiError.code). Falls back to the safe message the server sent.
export function errorText(t, err) {
  const key = { ai_not_configured: 'ai.error_not_configured', ai_rate_limited: 'ai.error_rate', ai_cut_short: 'ai.error_cut_short', network: 'ai.error_network' }[err?.code]
  if (key) return t(key)
  if (err?.status === 429) return t('ai.error_rate')
  return err?.message || t('ai.error_generic')
}
