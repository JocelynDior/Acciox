// src/context/CompanyContext.jsx (Phase 5, ONCE)
//   const { companies, activeCompany, setActiveCompanyId, importCompany, removeCompany, loading, reload } = useCompanies()
// companies: client = the companies the admin shared with them (read only)
//            staff  = the companies THEY imported         admin = all companies
// activeCompany = { id, name, logo_url, tax_country, currency, ... } | null   (the top bar shows its name)
// A client with exactly one company has it active automatically; everyone else picks one.
// The list comes from GET /api/companies (Phase 10). Until then it is simply empty.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../api/apiClient'
import { useApiData } from '../hooks/useApiData'
import { useAuth } from './AuthContext'

const CompanyContext = createContext(null)

const storageKey = (userId) => `acciox_active_company:${userId}`
const readSaved = (userId) => {
  try {
    return userId ? localStorage.getItem(storageKey(userId)) : null
  } catch {
    return null
  }
}

export function CompanyProvider({ children }) {
  const { user, role, isApproved } = useAuth()
  const userId = user?.id ?? null
  // Pending accounts cannot see companies, so nothing is asked until an admin approves them
  const { data, loading, reload } = useApiData(isApproved ? '/api/companies' : null)
  const [savedId, setSavedId] = useState(() => readSaved(userId))

  useEffect(() => {
    setSavedId(readSaved(userId))
  }, [userId])

  const companies = useMemo(() => {
    if (Array.isArray(data)) return data
    return Array.isArray(data?.companies) ? data.companies : []
  }, [data])

  const setActiveCompanyId = useCallback(
    (id) => {
      setSavedId(id ?? null)
      if (!userId) return
      try {
        if (id) localStorage.setItem(storageKey(userId), id)
        else localStorage.removeItem(storageKey(userId))
      } catch {
        /* private mode: the choice lasts until the page closes */
      }
    },
    [userId],
  )

  const activeCompany = useMemo(() => {
    const chosen = companies.find((c) => c.id === savedId)
    if (chosen) return chosen
    return role === 'client' && companies.length === 1 ? companies[0] : null
  }, [companies, savedId, role])

  // Staff add a company to their own Companies list, or take it off again (Phase 11 screens call these)
  const importCompany = useCallback(
    async (id) => {
      await apiFetch(`/api/companies/${id}/import`, { method: 'POST' })
      await reload()
    },
    [reload],
  )

  const removeCompany = useCallback(
    async (id) => {
      await apiFetch(`/api/companies/${id}/import`, { method: 'DELETE' })
      if (id === savedId) setActiveCompanyId(null)
      await reload()
    },
    [reload, savedId, setActiveCompanyId],
  )

  const value = useMemo(
    () => ({ companies, activeCompany, setActiveCompanyId, importCompany, removeCompany, loading, reload }),
    [companies, activeCompany, setActiveCompanyId, importCompany, removeCompany, loading, reload],
  )

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>
}

export function useCompanies() {
  const ctx = useContext(CompanyContext)
  if (!ctx) throw new Error('useCompanies must be used inside <CompanyProvider>')
  return ctx
}

export default CompanyContext
