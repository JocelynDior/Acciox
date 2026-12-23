// src/pages/chat/PrivateChat.jsx (Phase 17, REWRITE)
// /messages/private/:conversationId: one-to-one chat.
// Also exports ChatThread, the live message area that GroupChat uses.
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { useAuth } from '../../context/AuthContext'
import { useT } from '../../i18n'
import { notifyMessagesChanged } from '../../hooks/useUnreadMessages'
import { supabase } from '../../supabase/client'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import Card from '../../components/shared/Card'
import Skeleton from '../../components/shared/Skeleton'
import MessageList from '../../components/chat/MessageList'
import MessageComposer from '../../components/chat/MessageComposer'
import ChatSidebar, { useConversations } from './ChatSidebar'
import { ui } from '../../styles/ui'

const PAGE = 50 // same page size as the server
let channels = 0

const merge = (a, b) =>
  [...new Map([...a, ...b].map((m) => [m.id, m])).values()].sort((x, y) => x.created_at.localeCompare(y.created_at))

// Give it key={conversationId} so switching chats starts clean
export function ChatThread({ conversationId, group = false }) {
  const t = useT()
  const { user } = useAuth()
  const [messages, setMessages] = useState([])
  const [state, setState] = useState('loading') // loading | ready | error
  const [hasOlder, setHasOlder] = useState(false)
  const first = useRef(true)
  const path = `/api/chat/conversations/${conversationId}/messages`

  const refresh = useCallback(async () => {
    try {
      const { messages: latest } = await apiFetch(path)
      if (first.current) {
        first.current = false
        setHasOlder(latest.length === PAGE)
      }
      setMessages((old) => merge(old, latest))
      setState('ready')
      notifyMessagesChanged() // the server has marked these as read
    } catch {
      setState((s) => (s === 'ready' ? s : 'error'))
    }
  }, [path])

  useEffect(() => {
    refresh()
    // loading marks messages as read, so only load while the screen is visible
    const whenVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    const channel = supabase
      .channel(`chat-${conversationId}-${++channels}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, whenVisible)
      .subscribe()
    document.addEventListener('visibilitychange', whenVisible)
    return () => {
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', whenVisible)
    }
  }, [conversationId, refresh])

  const loadOlder = async () => {
    try {
      const { messages: older } = await apiFetch(`${path}?before=${encodeURIComponent(messages[0].created_at)}`)
      setHasOlder(older.length === PAGE)
      setMessages((old) => merge(older, old))
    } catch {
      toast.error(t('chat.load_error'))
    }
  }

  const send = async (body) => {
    try {
      const { message } = await apiFetch(path, { method: 'POST', body: { body } })
      setMessages((old) => merge(old, [message]))
      notifyMessagesChanged()
      return true
    } catch {
      toast.error(t('chat.send_error'))
      return false
    }
  }

  return (
    <Card style={ui.stack}>
      <div style={{ minHeight: '40vh', maxHeight: 'calc(var(--app-height) - 21rem)', overflowY: 'auto' }}>
        {state === 'loading' ? (
          <Skeleton lines={4} />
        ) : state === 'error' ? (
          <div role="alert" style={ui.stack}>
            <span style={ui.errorText}>{t('chat.load_error')}</span>
            <Button variant="ghost" onClick={refresh}>{t('chat.retry')}</Button>
          </div>
        ) : (
          <MessageList messages={messages} meId={user?.id} group={group} onOlder={hasOlder ? loadOlder : undefined} />
        )}
      </div>
      <MessageComposer onSend={send} disabled={state !== 'ready'} />
    </Card>
  )
}

export default function PrivateChat() {
  const t = useT()
  const { conversationId } = useParams()
  const list = useConversations()
  const current = list.conversations.find((c) => c.id === conversationId)
  return (
    <PageShell title={current?.title ?? t('chat.title')} backTo="/messages">
      <ChatSidebar list={list} activeId={conversationId}>
        <ChatThread key={conversationId} conversationId={conversationId} />
      </ChatSidebar>
    </PageShell>
  )
}
