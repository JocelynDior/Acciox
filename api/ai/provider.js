// api/ai/provider.js (Phase 12, ONCE)
// The ONLY file that talks to an AI model. Everything else calls chat().
//   AI_PROVIDER=gemini             uses GEMINI_API_KEY (model from admin AI settings, else GEMINI_MODEL)
//   AI_PROVIDER=openai_compatible  uses AI_BASE_URL + AI_API_KEY + AI_MODEL (Ollama, vLLM, LM Studio, Together, ...)
// An admin can change provider and model on the AI Settings page (app_settings row 'ai_settings', Phase 10).
// That row wins over the environment defaults. Keys always stay in Render environment variables.
//
//   const { text, toolCalls, usage, model } = await chat({ system, messages, tools, stream, onText, signal })
//
// messages  [{ role: 'user', content }
//            { role: 'assistant', content, toolCalls?: [{ id, name, args, meta? }] }   <- exactly what chat() returned
//            { role: 'tool', toolCallId, name, content }]                              <- content is the tool's result as text
// tools     [{ name, description, parameters /* JSON schema */ }]
// stream    true + onText(chunk): text is passed to onText as it arrives; the full result is still returned at the end.
// toolCalls [{ id, name, args, meta? }]   (pass them back unchanged on the assistant message of the next call)
// usage     { tokensIn, tokensOut }       (0 when the provider does not say)
import { env } from '../lib/env.js'
import { supabaseAdmin } from '../lib/supabaseAdmin.js'

// code: 'ai_not_configured' | 'ai_rate_limited' | 'ai_error'. The message is always safe to show.
export class AiError extends Error {
  constructor(message, { code = 'ai_error', status = 502 } = {}) {
    super(message)
    this.name = 'AiError'
    this.code = code
    this.status = status
  }
}

const MAX_CONTENT_CHARS = 12000
const SETTINGS_KEY = 'ai_settings'
const SETTINGS_TTL_MS = 30_000
const REQUEST_TIMEOUT_MS = 120_000

// ---- settings: admin choice first, environment as the fallback -----------------------------------

let settingsCache = null

export function clearAiSettingsCache() {
  settingsCache = null
}

export async function getAiSettings() {
  if (settingsCache && Date.now() - settingsCache.at < SETTINGS_TTL_MS) return settingsCache.value

  let row = null
  try {
    const { data } = await supabaseAdmin.from('app_settings').select('value').eq('key', SETTINGS_KEY).maybeSingle()
    row = data?.value ?? null
  } catch {
    row = null // the database is down or the row is missing: the environment defaults still work
  }

  const provider = row?.provider ?? env.AI_PROVIDER
  const model = row?.model ?? (provider === 'gemini' ? env.GEMINI_MODEL : env.AI_MODEL)
  const value = {
    provider,
    model,
    minConfidenceForBatch: row?.minConfidenceForBatch ?? 85,
    lowConfidenceBelow: row?.lowConfidenceBelow ?? 60,
  }
  settingsCache = { at: Date.now(), value }
  return value
}

// ---- helpers -----------------------------------------------------------------------------------------

const clip = (value) => String(value ?? '').slice(0, MAX_CONTENT_CHARS)

const newCallId = () => `call_${Math.random().toString(36).slice(2, 10)}`

const notConfigured = (what) => new AiError(`The AI is not set up yet: ${what} is missing on the server`, { code: 'ai_not_configured', status: 503 })

function parseJson(text, fallback) {
  try {
    const parsed = JSON.parse(text)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

function requestSignal(signal) {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  return signal && typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, timeout]) : (signal ?? timeout)
}

const isAbort = (err) => err?.name === 'AbortError' || err?.name === 'TimeoutError'

function wrapError(err) {
  if (err instanceof AiError || isAbort(err)) return err
  const status = Number(err?.status ?? err?.code)
  console.error('[ai] provider error:', err?.message ?? err) // the message never contains our keys
  if (status === 429) return new AiError('The AI is busy right now. Please try again in a moment.', { code: 'ai_rate_limited', status: 429 })
  return new AiError('The AI service could not answer. Please try again.', { code: 'ai_error', status: 502 })
}

// ---- Gemini ---------------------------------------------------------------------------------------------

let geminiClient = null

async function getGemini() {
  if (!env.GEMINI_API_KEY) throw notConfigured('GEMINI_API_KEY')
  if (!geminiClient) {
    const { GoogleGenAI } = await import('@google/genai') // loaded only when Gemini is used
    geminiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY })
  }
  return geminiClient
}

// Gemini wants upper-case type names ('OBJECT', 'STRING'); our declarations use JSON-schema names.
function toGeminiSchema(schema) {
  if (!schema || typeof schema !== 'object') return schema
  const out = {}
  for (const [key, value] of Object.entries(schema)) {
    if (key === 'type' && typeof value === 'string') out.type = value.toUpperCase()
    else if (key === 'properties' && value && typeof value === 'object') {
      out.properties = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toGeminiSchema(v)]))
    } else if (key === 'items') out.items = toGeminiSchema(value)
    else if (key === 'additionalProperties') continue // not accepted by Gemini
    else out[key] = value
  }
  return out
}

const responseObject = (content) => {
  const parsed = parseJson(String(content ?? ''), null)
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
  return { result: parsed ?? String(content ?? '') }
}

function toGeminiContents(messages) {
  const out = []
  for (const m of Array.isArray(messages) ? messages : []) {
    if (m?.role === 'user') {
      if (String(m.content ?? '').trim()) out.push({ role: 'user', parts: [{ text: clip(m.content) }] })
    } else if (m?.role === 'assistant') {
      const parts = []
      if (String(m.content ?? '').trim()) parts.push({ text: clip(m.content) })
      for (const call of m.toolCalls ?? []) {
        const part = { functionCall: { name: call.name, args: call.args ?? {} } }
        if (call.meta?.thoughtSignature) part.thoughtSignature = call.meta.thoughtSignature // Gemini asks for this back
        parts.push(part)
      }
      if (parts.length) out.push({ role: 'model', parts })
    } else if (m?.role === 'tool') {
      const part = { functionResponse: { name: m.name, response: responseObject(m.content) } }
      const last = out[out.length - 1]
      if (last?.role === 'user' && last.parts.every((p) => p.functionResponse)) last.parts.push(part) // answers to one turn go together
      else out.push({ role: 'user', parts: [part] })
    }
  }
  while (out.length && out[0].role !== 'user') out.shift()
  return out
}

function readGeminiParts(parts, text, toolCalls, onText) {
  for (const part of parts) {
    if (part.functionCall) {
      toolCalls.push({
        id: newCallId(),
        name: part.functionCall.name,
        args: part.functionCall.args ?? {},
        ...(part.thoughtSignature ? { meta: { thoughtSignature: part.thoughtSignature } } : {}),
      })
    } else if (typeof part.text === 'string' && !part.thought) {
      text.push(part.text)
      onText?.(part.text)
    }
  }
}

async function geminiChat({ model, system, messages, tools, stream, onText, signal, maxOutputTokens, temperature }) {
  const client = await getGemini()
  const request = {
    model,
    contents: toGeminiContents(messages),
    config: {
      systemInstruction: system || undefined,
      maxOutputTokens,
      temperature,
      abortSignal: requestSignal(signal),
      ...(tools?.length
        ? {
            tools: [
              {
                functionDeclarations: tools.map((t) => ({
                  name: t.name,
                  description: t.description,
                  parameters: toGeminiSchema(t.parameters || { type: 'object', properties: {} }),
                })),
              },
            ],
          }
        : {}),
    },
  }

  const text = []
  const toolCalls = []
  let usage = null
  try {
    if (stream) {
      const chunks = await client.models.generateContentStream(request)
      for await (const chunk of chunks) {
        readGeminiParts(chunk?.candidates?.[0]?.content?.parts ?? [], text, toolCalls, onText)
        if (chunk?.usageMetadata) usage = chunk.usageMetadata
      }
    } else {
      const response = await client.models.generateContent(request)
      readGeminiParts(response?.candidates?.[0]?.content?.parts ?? [], text, toolCalls, null)
      usage = response?.usageMetadata ?? null
    }
  } catch (err) {
    throw wrapError(err)
  }
  return {
    text: text.join('').trim(),
    toolCalls,
    usage: { tokensIn: usage?.promptTokenCount ?? 0, tokensOut: usage?.candidatesTokenCount ?? 0 },
  }
}

// ---- OpenAI-compatible (Ollama, vLLM, LM Studio, Together, ...) -----------------------------------------

function toOpenAiMessages(system, messages) {
  const out = system ? [{ role: 'system', content: system }] : []
  for (const m of Array.isArray(messages) ? messages : []) {
    if (m?.role === 'user') {
      if (String(m.content ?? '').trim()) out.push({ role: 'user', content: clip(m.content) })
    } else if (m?.role === 'assistant') {
      const calls = (m.toolCalls ?? []).map((c) => ({
        id: c.id,
        type: 'function',
        function: { name: c.name, arguments: JSON.stringify(c.args ?? {}) },
      }))
      if (String(m.content ?? '').trim() || calls.length) {
        out.push({ role: 'assistant', content: clip(m.content) || null, ...(calls.length ? { tool_calls: calls } : {}) })
      }
    } else if (m?.role === 'tool') {
      out.push({ role: 'tool', tool_call_id: m.toolCallId, content: clip(m.content) })
    }
  }
  return out
}

async function* sseData(response) {
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    let newline
    while ((newline = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, newline).trim()
      buffer = buffer.slice(newline + 1)
      if (line.startsWith('data:')) yield line.slice(5).trim()
    }
  }
}

async function openAiChat({ model, system, messages, tools, stream, onText, signal, maxOutputTokens, temperature }) {
  if (!env.AI_BASE_URL) throw notConfigured('AI_BASE_URL')
  if (!model) throw notConfigured('AI_MODEL')

  const body = {
    model,
    messages: toOpenAiMessages(system, messages),
    temperature,
    max_tokens: maxOutputTokens,
    stream: Boolean(stream),
    ...(stream ? { stream_options: { include_usage: true } } : {}),
    ...(tools?.length
      ? {
          tools: tools.map((t) => ({
            type: 'function',
            function: { name: t.name, description: t.description, parameters: t.parameters || { type: 'object', properties: {} } },
          })),
        }
      : {}),
  }

  let response
  try {
    response = await fetch(`${env.AI_BASE_URL.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(env.AI_API_KEY ? { Authorization: `Bearer ${env.AI_API_KEY}` } : {}) },
      body: JSON.stringify(body),
      signal: requestSignal(signal),
    })
  } catch (err) {
    throw wrapError(err)
  }
  if (!response.ok) {
    console.error(`[ai] openai_compatible answered ${response.status}`)
    if (response.status === 429) throw new AiError('The AI is busy right now. Please try again in a moment.', { code: 'ai_rate_limited', status: 429 })
    throw new AiError('The AI service could not answer. Please try again.', { code: 'ai_error', status: 502 })
  }

  const text = []
  const calls = new Map() // index -> { id, name, args (text) }
  let usage = null
  const addCall = (c, fallbackIndex) => {
    const i = c.index ?? fallbackIndex
    const entry = calls.get(i) ?? { id: null, name: '', args: '' }
    if (c.id) entry.id = c.id
    if (c.function?.name) entry.name += c.function.name
    if (c.function?.arguments) entry.args += c.function.arguments
    calls.set(i, entry)
  }

  try {
    if (stream) {
      for await (const data of sseData(response)) {
        if (data === '[DONE]') break
        const json = parseJson(data, null)
        if (!json) continue
        if (json.usage) usage = json.usage
        const delta = json.choices?.[0]?.delta
        if (typeof delta?.content === 'string' && delta.content) {
          text.push(delta.content)
          onText?.(delta.content)
        }
        for (const c of delta?.tool_calls ?? []) addCall(c, 0)
      }
    } else {
      const json = await response.json()
      const message = json.choices?.[0]?.message
      if (typeof message?.content === 'string') text.push(message.content)
      ;(message?.tool_calls ?? []).forEach((c, i) => addCall(c, i))
      usage = json.usage ?? null
    }
  } catch (err) {
    throw wrapError(err)
  }

  return {
    text: text.join('').trim(),
    toolCalls: [...calls.values()]
      .filter((c) => c.name)
      .map((c) => ({ id: c.id || newCallId(), name: c.name, args: parseJson(c.args || '{}', {}) })),
    usage: { tokensIn: usage?.prompt_tokens ?? 0, tokensOut: usage?.completion_tokens ?? 0 },
  }
}

// ---- the one function everything else uses -------------------------------------------------------------------

export async function chat({ system, messages, tools = [], stream = false, onText, signal, maxOutputTokens = 1500, temperature = 0.3 }) {
  const settings = await getAiSettings()
  const run = settings.provider === 'openai_compatible' ? openAiChat : geminiChat
  const result = await run({ model: settings.model, system, messages, tools, stream, onText, signal, maxOutputTokens, temperature })
  return { ...result, model: settings.model, provider: settings.provider }
}
