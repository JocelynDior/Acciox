// src/pages/chat/ChatSidebar.jsx (Phase 17, REWRITE)
// Wide screens: the conversation list sits beside the open chat. Phones: the list (hub) or the chat, one at a time.
//   const list = useConversations()
//   <ChatSidebar list={list} activeId={id} hub={false}>...the open chat...</ChatSidebar>
// Not a route of its own: ChatHub, PrivateChat and GroupChat use it.
import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useT } from '../../i18n'
import { useApiData } from '../../hooks/useApiData'
import { supabase } from '../../supabase/client'
import Button from '../../components/shared/Button'
import EmptyState from '../../components/shared/EmptyState'
import Skeleton from '../../components/shared/Skeleton'
import ConversationItem from '../../components/chat/ConversationItem'
import NewChatModal from '../../components/chat/NewChatModal'
import PendingChatNotice from '../../components/chat/PendingChatNotice'
import { ui } from '../../styles/ui'

const WIDE = '(min-width: 52rem)'
let channels = 0

function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches)
  useEffect(() => {
    const query = window.matchMedia(WIDE)
    const update = () => setWide(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return wide
}

// The conversation list, reloaded when a message arrives or a chat is read
export function useConversations() {
  const { user } = useAuth()
  const { data, loading, error, reload } = useApiData('/api/chat/conversations')

  useEffect(() => {
    let timer
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(reload, 500)
    }
    const channel = supabase
      .channel(`chat-list-${user?.id}-${++channels}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, soon)
      .subscribe()
    window.addEventListener('acciox:messages-changed', soon)
    return () => {
      clearTimeout(timer)
      supabase.removeChannel(channel)
      window.removeEventListener('acciox:messages-changed', soon)
    }
  }, [user?.id, reload])

  // loading is only true for the first load, so live refreshes do not flash
  return { conversations: data?.conversations ?? [], loading: loading && !data, error, reload }
}

export default function ChatSidebar({ list, activeId, hub = false, children }) {
  const t = useT()
  const navigate = useNavigate()
  const wide = useWide()
  const [adding, setAdding] = useState(false)
  const { conversations, loading, error, reload } = list

  const open = (c) => navigate(c.kind === 'company' ? `/company/${c.companyId}/chat` : `/messages/private/${c.id}`)

  const sidebar = (
    <nav aria-label={t('chat.title')} style={{ ...ui.stack, minWidth: 0 }}>
      <PendingChatNotice />
      <Button onClick={() => setAdding(true)}>{t('chat.new_chat')}</Button>
      <button type="button" onClick={() => navigate('/ai')} style={{ ...ui.cardGrad, textAlign: 'start', cursor: 'pointer', fontWeight: 600 }}>
        {t('chat.ai_assistant')}
      </button>
      {loading ? (
        <Skeleton height="4rem" />
      ) : error ? (
        <div role="alert" style={ui.stack}>
          <span style={ui.errorText}>{error}</span>
          <Button variant="ghost" onClick={reload}>{t('chat.retry')}</Button>
        </div>
      ) : conversations.length === 0 ? (
        <EmptyState icon="messages" title={t('chat.empty_title')} text={t('chat.empty_text')} />
      ) : (
        conversations.map((c) => <ConversationItem key={c.id} conversation={c} active={c.id === activeId} onOpen={open} />)
      )}
    </nav>
  )

  return (
    <>
      {wide ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(16rem, 20rem) minmax(0, 1fr)', gap: 'var(--sp-4)', alignItems: 'start' }}>
          {sidebar}
          {children}
        </div>
      ) : hub ? (
        sidebar
      ) : (
        children
      )}
      <NewChatModal
        open={adding}
        onClose={() => setAdding(false)}
        onStarted={(id) => {
          setAdding(false)
          reload()
          navigate(`/messages/private/${id}`)
        }}
      />
    </>
  )
}
