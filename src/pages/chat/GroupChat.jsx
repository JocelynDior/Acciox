// src/pages/chat/GroupChat.jsx (Phase 17, REWRITE)
// /company/:companyId/chat: one group chat per company. Approved accounts linked to the company only.
import React from 'react'
import { useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useCompanies } from '../../context/CompanyContext'
import { useT } from '../../i18n'
import { useApiData } from '../../hooks/useApiData'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import Skeleton from '../../components/shared/Skeleton'
import ChatSidebar, { useConversations } from './ChatSidebar'
import { ChatThread } from './PrivateChat'
import { ui } from '../../styles/ui'

export default function GroupChat() {
  const t = useT()
  const { companyId } = useParams()
  const { role } = useAuth()
  const { companies } = useCompanies()
  const list = useConversations()
  // opens the company's chat, creating it the first time
  const { data, loading, error, reload } = useApiData(`/api/chat/companies/${companyId}`)
  const name = companies.find((c) => c.id === companyId)?.name

  return (
    <PageShell title={name ?? t('chat.company_chat')} backTo={role === 'client' ? '/client/company' : `/company/${companyId}`}>
      <ChatSidebar list={list} activeId={data?.conversationId}>
        {error ? (
          <div role="alert" style={ui.stack}>
            <span style={ui.errorText}>{error}</span>
            <Button variant="ghost" onClick={reload}>{t('chat.retry')}</Button>
          </div>
        ) : loading || !data ? (
          <Skeleton height="40vh" />
        ) : (
          <ChatThread key={data.conversationId} conversationId={data.conversationId} group />
        )}
      </ChatSidebar>
    </PageShell>
  )
}
