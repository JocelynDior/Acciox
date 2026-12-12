// src/hooks/useApiData.js (Phase 5, ONCE)
//   const { data, loading, error, reload } = useApiData('/api/companies')
// Loads GET `path` from the server. Pass null to wait (for example when nothing is selected yet).
// Loads again when the path changes, and ignores an answer that arrives after the path has changed.
import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '../api/apiClient'

export function useApiData(path) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(Boolean(path))
  const [error, setError] = useState('')
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const run = ++latest.current
    if (!path) {
      setData(null)
      setError('')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const result = await apiFetch(path)
      if (run === latest.current) setData(result)
    } catch (err) {
      if (run === latest.current) setError(err.message || 'Could not load this page.')
    } finally {
      if (run === latest.current) setLoading(false)
    }
  }, [path])

  useEffect(() => {
    reload()
    return () => {
      latest.current++ // anything still on its way is ignored
    }
  }, [reload])

  return { data, loading, error, reload }
}

export default useApiData
