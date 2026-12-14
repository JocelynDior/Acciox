// src/components/admin/ClientAccessPicker.jsx (Phase 10, ONCE)
// Tick which clients may read a company, then save.
//   <ClientAccessPicker companyId={id} value={company.clientIds} onSaved={(ids) => ...} />
// value = the client ids that have access right now. The list of clients comes from GET /api/admin/users?role=client.
// Save sends PUT /api/companies/:id/clients { clientIds } and replaces the whole list.
// Clients can only read a company. They can never change anything in it.
import React, { useEffect, useId, useMemo, useState } from 'react'
import { apiFetch } from '../../api/apiClient'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import EmptyState from '../shared/EmptyState'
import Skeleton from '../shared/Skeleton'
import { ui } from '../../styles/ui'

export default function ClientAccessPicker({ companyId, value = [], onSaved, disabled = false }) {
  const { t } = useI18n()
  const searchId = useId()
  const { data, loading, error } = useApiData('/api/admin/users?role=client')
  const [selected, setSelected] = useState(() => new Set(value))
  const [search, setSearch] = useState('')
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')
  const [saved, setSaved] = useState(false)

  // follow the saved list whenever the page loads a new one
  const baselineKey = [...value].sort().join(',')
  useEffect(() => {
    setSelected(new Set(value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baselineKey])

  const clients = useMemo(() => (Array.isArray(data) ? data : data?.users ?? []), [data])
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return clients
    return clients.filter((c) => [c.name, c.email, c.username].some((v) => String(v ?? '').toLowerCase().includes(q)))
  }, [clients, search])

  const baseline = useMemo(() => new Set(value), [baselineKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const changed = selected.size !== baseline.size || [...selected].some((id) => !baseline.has(id))

  const toggle = (id) => {
    setSaved(false)
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const save = async () => {
    setSaving(true)
    setFailure('')
    setSaved(false)
    try {
      const clientIds = [...selected]
      await apiFetch(`/api/companies/${companyId}/clients`, { method: 'PUT', body: { clientIds } })
      setSaved(true)
      onSaved?.(clientIds)
    } catch (err) {
      setFailure(err.message || t('admin.action_failed'))
    } finally {
      setSaving(false)
    }
  }

  const tag = (client) => {
    if (client.status === 'pending') return t('admin.clients_pending_tag')
    if (client.status === 'suspended') return t('common.suspended')
    return ''
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
      <p style={{ ...ui.muted, margin: 0 }}>{t('admin.clients_hint')}</p>

      {loading && !data ? (
        <Skeleton lines={3} />
      ) : error ? (
        <div role="alert" style={ui.errorText}>
          {error}
        </div>
      ) : clients.length === 0 ? (
        <EmptyState title={t('admin.clients_none')} style={{ border: 'none', padding: 'var(--sp-3)' }} />
      ) : (
        <>
          <input
            id={searchId}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.clients_search')}
            aria-label={t('admin.clients_search')}
            disabled={disabled}
            style={ui.input}
          />
          {shown.length === 0 ? (
            <div style={ui.muted}>{t('common.no_results')}</div>
          ) : (
            <ul
              style={{
                listStyle: 'none',
                margin: 0,
                padding: 0,
                maxHeight: '20rem',
                overflowY: 'auto',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              {shown.map((client) => (
                <li key={client.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--sp-3)',
                      minHeight: '2.75rem',
                      padding: 'var(--sp-2) var(--sp-3)',
                      cursor: disabled ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selected.has(client.id)}
                      disabled={disabled || saving}
                      onChange={() => toggle(client.id)}
                      style={{ width: '1.2rem', height: '1.2rem', flexShrink: 0 }}
                    />
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span style={{ display: 'block', fontWeight: 600, overflowWrap: 'anywhere' }}>{client.name || client.username || client.email}</span>
                      <span style={{ ...ui.muted, display: 'block', overflowWrap: 'anywhere' }}>{client.email}</span>
                    </span>
                    {tag(client) && <span style={ui.pill}>{tag(client)}</span>}
                  </label>
                </li>
              ))}
            </ul>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
            <Button loading={saving} disabled={disabled || !changed} onClick={save}>
              {t('common.save')}
            </Button>
            <span style={ui.muted}>{t('admin.clients_selected', { n: selected.size })}</span>
            <span aria-live="polite" style={ui.muted}>
              {saved ? t('admin.clients_saved') : ''}
            </span>
          </div>
        </>
      )}

      {failure && (
        <div role="alert" style={ui.errorText}>
          {failure}
        </div>
      )}
    </div>
  )
}
