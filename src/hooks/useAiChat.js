// src/hooks/useAiChat.js (Phase 12, ONCE)
// The chat logic shared by the full AI page (AIChat) and the small "Ask Acciox" panel (AiLauncher), so both behave the same.
//   const chat = useAiChat({ route, companyId, enabled: true })
//   chat.messages      [{ id, from: 'me'|'ai', text, tools, proposals, streaming, error, stopped, question }]
//   chat.loadingHistory  true while the saved conversation is being fetched (do not send yet)
//   chat.busy          an answer is arriving
//   chat.send(text)    ask a question
//   chat.stop()        cancel the answer in progress (what already arrived is kept)
//   chat.retry(id)     ask the question of a failed answer again
// enabled=false waits (the panel only loads its history once it is opened).
// The conversation is the person's one ongoing AI conversation on the server, so the page and the panel share it.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { sendChat, loadConversation, errorText } from '../services/aiClient'
import { mergeToolEvent } from '../components/ai/ToolActivity'

let counter = 0
const localId = () => `local-${Date.now()}-${++counter}`

export default function useAiChat({ route, companyId, enabled = true } = {}) {
  const { t, lang } = useI18n()
  const [messages, setMessages] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [busy, setBusy] = useState(false)
  const conversationId = useRef(null)
  const controller = useRef(null)
  const alive = useRef(true)
  const loaded = useRef(false)
  const busyRef = useRef(false)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      controller.current?.abort()
    }
  }, [])

  // the saved conversation, loaded once
  useEffect(() => {
    if (!enabled || loaded.current) return
    loaded.current = true
    setLoadingHistory(true)
    loadConversation()
      .then((data) => {
        if (!alive.current) return
        conversationId.current = data.conversationId ?? null
        const old = (data.messages ?? []).map((m) => ({ id: m.id, from: m.from, text: m.body, tools: [], proposals: [] }))
        // anything typed while this loaded stays below the old messages
        setMessages((now) => [...old, ...now])
      })
      .catch(() => {
        /* no history is fine: the chat starts empty */
      })
      .finally(() => {
        if (alive.current) setLoadingHistory(false)
      })
  }, [enabled])

  const patch = useCallback((id, change) => {
    if (!alive.current) return
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...(typeof change === 'function' ? change(m) : change) } : m)))
  }, [])

  const send = useCallback(
    async (text) => {
      const question = String(text ?? '').trim()
      if (!question || busyRef.current) return
      busyRef.current = true
      setBusy(true)

      const mine = { id: localId(), from: 'me', text: question, tools: [], proposals: [] }
      const reply = { id: localId(), from: 'ai', text: '', tools: [], proposals: [], streaming: true, error: null, stopped: false, question }
      setMessages((list) => [...list, mine, reply])

      const ctl = new AbortController()
      controller.current = ctl
      try {
        const result = await sendChat({
          message: question,
          conversationId: conversationId.current ?? undefined,
          context: { route, companyId },
          language: lang === 'es' ? 'es' : 'en',
          signal: ctl.signal,
          onMeta: ({ conversationId: id }) => {
            if (id) conversationId.current = id
          },
          onText: (piece) => patch(reply.id, (m) => ({ text: m.text + piece })),
          onTool: (event) => patch(reply.id, (m) => ({ tools: mergeToolEvent(m.tools, event) })),
        })
        patch(reply.id, { streaming: false, proposals: result.proposals, text: result.text || '' })
      } catch (err) {
        if (err?.name === 'AbortError') patch(reply.id, { streaming: false, stopped: true })
        else patch(reply.id, { streaming: false, error: errorText(t, err) })
      } finally {
        controller.current = null
        busyRef.current = false
        if (alive.current) setBusy(false)
      }
    },
    [route, companyId, lang, t, patch],
  )

  const stop = useCallback(() => controller.current?.abort(), [])

  // Asks again. The failed answer and the question above it are replaced by the new pair.
  const retry = useCallback(
    (id) => {
      if (busyRef.current) return
      const at = messages.findIndex((m) => m.id === id)
      const question = messages[at]?.question
      if (at < 1 || !question) return
      setMessages((list) => list.filter((_, i) => i !== at && i !== at - 1))
      send(question)
    },
    [messages, send],
  )

  return { messages, loadingHistory, busy, send, stop, retry }
}
