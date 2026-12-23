// src/pages/chat/ChatHub.jsx (Phase 17, REWRITE)
// /messages: conversation list, new chat and the AI assistant. Open to every signed-in account.
import React from 'react'
import { useT } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import EmptyState from '../../components/shared/EmptyState'
import ChatSidebar, { useConversations } from './ChatSidebar'

export default function ChatHub() {
  const t = useT()
  const list = useConversations()
  return (
    <PageShell title={t('chat.title')} backTo="/home">
      <ChatSidebar list={list} hub>
        <EmptyState icon="messages" title={t('chat.pick_chat')} />
      </ChatSidebar>
    </PageShell>
  )
}
