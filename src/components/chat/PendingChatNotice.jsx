// src/components/chat/PendingChatNotice.jsx (Phase 17, ONCE)
// Shows only to accounts that are waiting for approval.
import React from 'react'
import { useAuth } from '../../context/AuthContext'
import { useT } from '../../i18n'
import { ui } from '../../styles/ui'

export default function PendingChatNotice() {
  const t = useT()
  const { status } = useAuth()
  if (status !== 'pending') return null
  return <p role="note" style={{ ...ui.card, ...ui.muted, margin: 0 }}>{t('chat.pending_notice')}</p>
}
