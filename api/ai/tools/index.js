// api/ai/tools/index.js (Phase 12, ONCE)
// Finds every tool file in this folder by itself, so a later phase adds ONE file here and nothing else changes.
//
// A tool file default-exports one tool or a LIST of tools:
//   export default {
//     name: 'get_transactions',                       lower-case words joined by _
//     description: 'List transactions ... Read only.',
//     access: 'read',                                 'read' | 'propose'   (a client only ever gets 'read' tools)
//     parameters: { type: 'object', properties: {...}, required: [...] },   JSON schema
//     run: async (args, ctx) => result,               ctx = { userId, role, companyIds, db, propose, calculate, ... }
//   }
// Tools run AS the signed-in person (ctx.db is a client for that user, so the database rules decide what they can see).
// The only write path is ctx.propose(...), which creates a proposal a human must approve.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const dir = path.dirname(fileURLToPath(import.meta.url))
const NAME = /^[a-z][a-z0-9_]{0,63}$/
const ACCESS = ['read', 'propose']

let loading = null

function checkTool(tool, file) {
  const where = `api/ai/tools/${file}`
  if (!tool || typeof tool !== 'object') throw new Error(`${where} must export a tool or a list of tools`)
  if (typeof tool.name !== 'string' || !NAME.test(tool.name)) throw new Error(`${where}: tool name "${tool.name}" must be lower-case words joined by _`)
  if (typeof tool.description !== 'string' || !tool.description.trim()) throw new Error(`${where}: tool "${tool.name}" needs a description`)
  if (!ACCESS.includes(tool.access)) throw new Error(`${where}: tool "${tool.name}" needs access 'read' or 'propose'`)
  if (!tool.parameters || tool.parameters.type !== 'object') throw new Error(`${where}: tool "${tool.name}" needs parameters of type object`)
  if (typeof tool.run !== 'function') throw new Error(`${where}: tool "${tool.name}" needs a run function`)
}

// Loads once. Importing this at the top of a route makes a broken tool file stop the server when it starts.
export function loadTools() {
  loading ??= (async () => {
    const tools = new Map()
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'index.js').sort()
    for (const file of files) {
      const mod = await import(pathToFileURL(path.join(dir, file)).href)
      for (const tool of [mod.default].flat()) {
        checkTool(tool, file)
        if (tools.has(tool.name)) throw new Error(`api/ai/tools/${file}: a tool named "${tool.name}" already exists`)
        tools.set(tool.name, tool)
      }
    }
    return tools
  })()
  return loading
}

// The tools this person's AI may use right now.
//   ctx.toolsOff = true   (a pending account): no tools at all, the AI only answers questions about using Acciox
//   role 'client'         read tools only
export async function toolsFor(ctx) {
  if (ctx?.toolsOff) return []
  const all = [...(await loadTools()).values()]
  return ctx?.role === 'client' ? all.filter((t) => t.access === 'read') : all
}

// What the model is shown: name, description and parameters, nothing else.
export const declarations = (tools) => tools.map(({ name, description, parameters }) => ({ name, description, parameters }))

// ---- checking what the model sends ---------------------------------------------------------------

const NUMERIC_TEXT = /^-?\d+(\.\d+)?$/

function coerce(schema, value, label) {
  if (!schema || !schema.type) return value
  switch (schema.type) {
    case 'number':
    case 'integer': {
      const n = typeof value === 'string' && NUMERIC_TEXT.test(value.trim()) ? Number(value) : value
      if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error(`${label} must be a number`)
      if (schema.type === 'integer' && !Number.isInteger(n)) throw new Error(`${label} must be a whole number`)
      return n
    }
    case 'string': {
      const s = typeof value === 'number' ? String(value) : value
      if (typeof s !== 'string') throw new Error(`${label} must be text`)
      if (schema.enum && !schema.enum.includes(s)) throw new Error(`${label} must be one of: ${schema.enum.join(', ')}`)
      return s
    }
    case 'boolean': {
      if (value === 'true') return true
      if (value === 'false') return false
      if (typeof value !== 'boolean') throw new Error(`${label} must be true or false`)
      return value
    }
    case 'array': {
      if (!Array.isArray(value)) throw new Error(`${label} must be a list`)
      return value.map((item, i) => coerce(schema.items, item, `${label}[${i}]`))
    }
    case 'object': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label} must be an object`)
      if (!schema.properties) return value
      const out = { ...value }
      for (const [key, sub] of Object.entries(schema.properties)) {
        if (value[key] !== undefined && value[key] !== null) out[key] = coerce(sub, value[key], `${label}.${key}`)
      }
      for (const key of schema.required ?? []) {
        if (out[key] === undefined || out[key] === null) throw new Error(`${label}.${key} is required`)
      }
      return out
    }
    default:
      return value
  }
}

// Fixes harmless slips (numbers sent as text) and rejects the rest with a message the model can act on.
export function checkArgs(tool, rawArgs) {
  const args = rawArgs === undefined || rawArgs === null ? {} : rawArgs
  try {
    return coerce(tool.parameters, args, 'arguments')
  } catch (err) {
    throw new Error(`Bad arguments for ${tool.name}: ${err.message.replace(/^arguments\./, '')}`)
  }
}

// Runs one tool call. Returns the tool's result, or throws an Error whose message is safe to hand back to the model.
export async function runTool(tool, rawArgs, ctx) {
  return tool.run(checkArgs(tool, rawArgs), ctx)
}

// The result as text for the model, cut down if it is very long.
export function serializeResult(result, maxChars = 8000) {
  const text = JSON.stringify(result ?? null)
  if (text.length <= maxChars) return text
  return JSON.stringify({ truncated: true, note: 'The result was too long and was cut. Ask for fewer rows or narrow the filter.', preview: text.slice(0, maxChars) })
}
