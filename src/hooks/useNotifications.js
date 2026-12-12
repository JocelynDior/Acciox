// src/hooks/useNotifications.js (Phase 5, ONCE)
//   const { items, unread, loading, reload } = useNotifications()
// The signed-in person's 50 newest notifications, kept live with Supabase Realtime.
// Read straight from the notifications table: the database rules let everyone see only their own.
// Marking notifications as read is done by the Notifications screen (Phase 18) through the server;
// the change arrives here by itself.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase/client'
import { useAuth } from '../context/AuthContext'

let channelCounter = 0

export function useNotifications() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(Boolean(userId))

  const reload = useCallback(async () => {
    if (!userId) return
    const { data, error } = await supabase
      .from('notifications')
      .select('id, user_id, kind, title, body, link, read, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50)
    if (!error) setItems(data ?? [])
    setLoading(false)
  }, [userId])

  useEffect(() => {
    if (!userId) {
      setItems([])
      setLoading(false)
      return undefined
    }
    setLoading(true)
    reload()
    const channel = supabase
      .channel(`notifications-${userId}-${++channelCounter}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, reload)
      .subscribe()
    // Realtime can drop while a device sleeps, so also catch up when the tab is shown again
    const onVisible = () => {
      if (document.visibilityState === 'visible') reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [userId, reload])

  const unread = items.filter((n) => !n.read).length
  return { items, unread, loading, reload }
}

export default useNotifications
