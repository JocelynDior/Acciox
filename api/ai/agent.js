// api/ai/agent.js (Phase 12, ONCE)
// The loop: the model asks for a tool, the tool runs AS THE PERSON (ctx.db), the result goes back to the model,
// and this repeats until the model answers in plain text. At most MAX_STEPS model calls per question.
//
//   const out = await runAgent({ system, messages, ctx, stream, onText, onEvent, signal })
//   out -> { text, usage: { tokensIn, tokensOut }, model, provider, steps, toolsUsed: [name], limitReached }
//
// messages  the conversation so far, same shape provider.js uses (user / assistant / tool)
// ctx       { userId, role, companyIds, db, propose, calculate, toolsOff }   see tools/index.js
// onText    called with each piece of the answer while it streams
// onEvent   called with { type: 'tool', name, status: 'running' | 'done' | 'error' } around every tool call
//
// Rules this file keeps:
//   - the model only ever sees tool names that toolsFor(ctx) allows, and a call to any other name is refused
//   - a tool that fails does not stop the loop: the model gets { error } and can try again or explain
//   - tool errors are cut short before the model sees them, and never carry stack traces
//   - on the last step the tools are taken away so the model has to answer in words
import { chat } from './provider.js'
import { toolsFor, declarations, runTool, serializeResult } from './tools/index.js'

export const MAX_STEPS = 8
const MAX_ERROR_CHARS = 300

const safeMessage = (err) => String(err?.message ?? 'The tool failed').replace(/\s+/g, ' ').slice(0, MAX_ERROR_CHARS)

export async function runAgent({ system, messages, ctx, stream = false, onText, onEvent, signal, maxSteps = MAX_STEPS, maxOutputTokens }) {
  const tools = await toolsFor(ctx)
  const byName = new Map(tools.map((t) => [t.name, t]))
  const shown = declarations(tools)

  const history = [...messages]
  const usage = { tokensIn: 0, tokensOut: 0 }
  const toolsUsed = []
  let model = null
  let provider = null
  let text = ''
  let limitReached = false

  const emit = (event) => {
    try {
      onEvent?.(event)
    } catch {
      /* a broken listener must never stop the agent */
    }
  }

  for (let step = 1; step <= maxSteps; step++) {
    if (signal?.aborted) throw Object.assign(new Error('Stopped'), { name: 'AbortError' })
    const lastStep = step === maxSteps
    const reply = await chat({
      system,
      messages: history,
      tools: lastStep ? [] : shown,
      stream,
      onText,
      signal,
      ...(maxOutputTokens ? { maxOutputTokens } : {}),
    })

    usage.tokensIn += reply.usage?.tokensIn ?? 0
    usage.tokensOut += reply.usage?.tokensOut ?? 0
    model = reply.model ?? model
    provider = reply.provider ?? provider
    text = reply.text ?? ''

    const calls = reply.toolCalls ?? []
    if (calls.length === 0) {
      return { text, usage, model, provider, steps: step, toolsUsed, limitReached }
    }
    if (lastStep) {
      // tools were not offered, so a call here is the model ignoring that; stop with whatever words it gave
      limitReached = true
      return { text, usage, model, provider, steps: step, toolsUsed, limitReached }
    }

    history.push({ role: 'assistant', content: reply.text ?? '', toolCalls: calls })

    for (const call of calls) {
      const tool = byName.get(call.name)
      let content
      if (!tool) {
        content = JSON.stringify({ error: `There is no tool called ${call.name}` })
        emit({ type: 'tool', name: String(call.name).slice(0, 64), status: 'error' })
      } else {
        emit({ type: 'tool', name: tool.name, status: 'running' })
        try {
          const result = await runTool(tool, call.args, ctx)
          content = serializeResult(result)
          toolsUsed.push(tool.name)
          emit({ type: 'tool', name: tool.name, status: 'done' })
        } catch (err) {
          if (err?.name === 'AbortError') throw err
          content = JSON.stringify({ error: safeMessage(err) })
          emit({ type: 'tool', name: tool.name, status: 'error' })
        }
      }
      history.push({ role: 'tool', toolCallId: call.id, name: call.name, content })
    }
  }

  // not reachable: the last step returns above
  return { text, usage, model, provider, steps: maxSteps, toolsUsed, limitReached: true }
}

export default runAgent
