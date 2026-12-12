// src/hooks/useProposalCount.js (Phase 5, ONCE)
//   const { count } = useProposalCount()
// Number of proposals waiting for review, for the badge beside the bell. Only approved staff and admins
// have the proposals icon, so everyone else gets 0 without asking. The database rules decide which
// proposals each person can count. Kept live with Supabase Realtime.
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../supabase/client'
import { useAuth } from '../context/AuthContext'

let channelCounter = 0

export function useProposalCount() {
  const { user, isStaff, isApproved } = useAuth()
  const userId = user?.id ?? null
  const enabled = Boolean(userId && isStaff && isApproved)
  const [count, setCount] = useState(0)
  const timer = useRef(null)

  const reload = useCallback(async () => {
    if (!enabled) return
    const { count: total, error } = await supabase
      .from('proposals')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending')
    if (!error) setCount(total ?? 0)
  }, [enabled])

  useEffect(() => {
    if (!enabled) {
      setCount(0)
      return undefined
    }
    const soon = () => {
      clearTimeout(timer.current)
      timer.current = setTimeout(reload, 500)
    }
    reload()
    const channel = supabase
      .channel(`proposal-count-${userId}-${++channelCounter}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'proposals' }, soon)
      .subscribe()
    const onVisible = () => {
      if (document.visibilityState === 'visible') soon()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(timer.current)
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled, userId, reload])

  return { count }
}

export default useProposalCount
