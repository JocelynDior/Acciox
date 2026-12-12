// src/hooks/useUnreadMessages.js (Phase 5, ONCE)
//   const { unread, refresh } = useUnreadMessages()
// Unread message count for the bottom bar badge: the total of GET /api/chat/conversations (Phase 17).
// Until that exists the count simply stays 0. Realtime only says "something changed"; the number
// itself always comes from the server.
// A chat screen that marks messages as read calls notifyMessagesChanged() so the badge updates at once.
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../supabase/client'
import { apiFetch } from '../api/apiClient'
import { useAuth } from '../context/AuthContext'

const EVENT = 'acciox:messages-changed'
let channelCounter = 0

export const notifyMessagesChanged = () => window.dispatchEvent(new Event(EVENT))

export function useUnreadMessages() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [unread, setUnread] = useState(0)
  const timer = useRef(null)

  const refresh = useCallback(async () => {
    if (!userId) return
    try {
      const list = await apiFetch('/api/chat/conversations')
      const rows = Array.isArray(list) ? list : (list?.conversations ?? [])
      setUnread(rows.reduce((sum, c) => sum + (Number(c.unread) || 0), 0))
    } catch {
      // The badge is optional: stay quiet if the server is asleep or the screen is not built yet
    }
  }, [userId])

  useEffect(() => {
    if (!userId) {
      setUnread(0)
      return undefined
    }
    // Several messages in a row cause one refresh, not many
    const soon = () => {
      clearTimeout(timer.current)
      timer.current = setTimeout(refresh, 500)
    }
    refresh()
    const channel = supabase
      .channel(`unread-${userId}-${++channelCounter}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, soon)
      .subscribe()
    const onVisible = () => {
      if (document.visibilityState === 'visible') soon()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener(EVENT, soon)
    return () => {
      clearTimeout(timer.current)
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener(EVENT, soon)
    }
  }, [userId, refresh])

  return { unread, refresh }
}

export default useUnreadMessages
