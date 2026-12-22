// src/components/chat/NewChatModal.jsx (Phase 17, ONCE)
// Search for a person (admins included) and open a private chat.
//   <NewChatModal open={open} onClose={fn} onStarted={(conversationId) => ...} />
import React, { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { useApiData } from '../../hooks/useApiData'
import { useT } from '../../i18n'
import Button from '../shared/Button'
import Modal from '../shared/Modal'
import Skeleton from '../shared/Skeleton'
import { ui } from '../../styles/ui'

export default function NewChatModal({ open, onClose, onStarted }) {
  const t = useT()
  const [text, setText] = useState('')
  const [term, setTerm] = useState('')
  const [busy, setBusy] = useState(false)
  // search after a short pause, not on every key
  useEffect(() => {
    const timer = setTimeout(() => setTerm(text.trim()), 300)
    return () => clearTimeout(timer)
  }, [text])
  const { data, loading, error } = useApiData(open ? `/api/chat/users?q=${encodeURIComponent(term)}` : null)
  const users = data?.users ?? []

  const start = async (userId) => {
    setBusy(true)
    try {
      const { conversationId } = await apiFetch('/api/chat/conversations/private', { method: 'POST', body: { userId } })
      setText('')
      onStarted?.(conversationId)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('chat.new_chat')}>
      <div style={ui.stack}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('chat.search_people')} aria-label={t('chat.search_people')} style={ui.input} />
        {loading ? (
          <Skeleton height="6rem" />
        ) : error ? (
          <p role="alert" style={ui.errorText}>{error}</p>
        ) : users.length === 0 ? (
          <p style={ui.muted}>{t('chat.no_people')}</p>
        ) : (
          users.map((u) => (
            <Button key={u.id} variant="ghost" disabled={busy} onClick={() => start(u.id)}>
              {u.name} <span style={ui.pill}>{t(u.role === 'client' ? 'dashboard.role_client' : `auth.role_${u.role}`)}</span>
            </Button>
          ))
        )}
      </div>
    </Modal>
  )
}
