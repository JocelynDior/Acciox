// src/pages/accountant/SyncManager.jsx (Phase 11, REWRITTEN once)
// Accountants and bookkeepers: the status of every connected company they work on, with a "Sync now" button.
//   /sync
// Connecting and disconnecting is for admins (/admin/connectors); this page only reads data in.
// Data:  GET /api/connectors  (existing connections of the companies you imported)   Acts: POST /api/connectors/:provider/sync
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { apiFetch } from '../../api/apiClient'
import { useAuth } from '../../context/AuthContext'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import ConnectorCard from '../../components/connectors/ConnectorCard'
import Button from '../../components/shared/Button'
import EmptyState from '../../components/shared/EmptyState'
import Skeleton from '../../components/shared/Skeleton'
import { ROLE_HOME } from '../../../shared/roles'
import { ui } from '../../styles/ui'

// This list has no labels from the server, so the two known apps are named here; anything new falls back to its id.
const NAMES = { xero: 'Xero', quickbooks: 'QuickBooks' }

export default function SyncManager() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { role } = useAuth()
  const { companies, loading: companiesLoading } = useCompanies()
  const list = useApiData('/api/connectors')

  const [busyKey, setBusyKey] = useState(null) // `${companyId}:${provider}` while a sync runs
  const [notice, setNotice] = useState('')
  const [failure, setFailure] = useState('')

  const rows = Array.isArray(list.data) ? list.data : []
  const groups = companies
    .map((company) => ({ company, connections: rows.filter((r) => r.company_id === company.id) }))
    .filter((g) => g.connections.length > 0)

  const errorText = (err) => {
    const key = `connectors.err_${err?.code}`
    const words = err?.code ? t(key) : key
    return words !== key ? words : err?.message || t('connectors.action_failed')
  }

  const sync = async (company, connector) => {
    setNotice('')
    setFailure('')
    setBusyKey(`${company.id}:${connector.provider}`)
    try {
      const result = await apiFetch(`/api/connectors/${connector.provider}/sync`, { method: 'POST', body: { companyId: company.id } })
      setNotice(`${company.name}: ${t('connectors.sync_done', { added: result.added ?? 0, updated: result.updated ?? 0 })}`)
    } catch (err) {
      setFailure(`${company.name}: ${errorText(err)}`)
    } finally {
      setBusyKey(null)
      list.reload() // also shows "needs attention" when the server flagged a connection
    }
  }

  const toCompanies = () => navigate('/companies')

  return (
    <PageShell title={t('connectors.sync_title')} backTo={ROLE_HOME[role] ?? '/home'}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        <p style={{ ...ui.muted, margin: 0, maxWidth: '40rem' }}>{t('connectors.sync_intro')}</p>

        <div aria-live="polite" style={ui.muted}>
          {notice}
        </div>
        {failure && (
          <div role="alert" style={ui.errorText}>
            {failure}
          </div>
        )}

        {(list.loading && !list.data) || (companiesLoading && companies.length === 0) ? (
          <Skeleton lines={4} />
        ) : list.error ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', alignItems: 'flex-start' }}>
            <div role="alert" style={ui.errorText}>
              {list.error}
            </div>
            <Button variant="ghost" onClick={list.reload}>
              {t('common.retry')}
            </Button>
          </div>
        ) : companies.length === 0 ? (
          <EmptyState icon="connectors" title={t('connectors.no_imported')} text={t('connectors.no_imported_text')}>
            <Button onClick={toCompanies}>{t('connectors.go_to_companies')}</Button>
          </EmptyState>
        ) : groups.length === 0 ? (
          <EmptyState icon="connectors" title={t('connectors.no_connections')} text={t('connectors.no_connections_text')} />
        ) : (
          groups.map(({ company, connections }) => (
            <section key={company.id} aria-label={company.name} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
              <h2 style={{ ...ui.subheading, overflowWrap: 'anywhere' }}>{company.name}</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 20rem), 1fr))', gap: 'var(--sp-3)' }}>
                {connections.map((c) => {
                  const key = `${company.id}:${c.provider}`
                  return (
                    <ConnectorCard
                      key={key}
                      connector={{
                        provider: c.provider,
                        label: NAMES[c.provider] ?? c.provider,
                        configured: true,
                        status: c.status,
                        last_sync_at: c.last_sync_at,
                        last_result: null,
                        last_message: null,
                      }}
                      canSync
                      syncing={busyKey === key}
                      disabled={busyKey !== null}
                      onSync={(connector) => sync(company, connector)}
                    />
                  )
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </PageShell>
  )
}
