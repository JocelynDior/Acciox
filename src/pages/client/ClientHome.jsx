// src/pages/client/ClientHome.jsx (Phase 9, REWRITTEN once)
// The client's home: the home circles for the client role (from config/roleFeatures.js) and "Your companies" under them.
import React from 'react'
import { useApiData } from '../../hooks/useApiData'
import DashboardShell from '../../components/layout/DashboardShell'
import ClientCompaniesPanel from '../../components/dashboard/ClientCompaniesPanel'

export default function ClientHome() {
  const { data, loading, error } = useApiData('/api/dashboard/client')
  return (
    <DashboardShell>
      <ClientCompaniesPanel companies={data?.companies} loading={loading} error={error} />
    </DashboardShell>
  )
}
