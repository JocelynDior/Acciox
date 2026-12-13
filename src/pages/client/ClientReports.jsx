// src/pages/client/ClientReports.jsx (Phase 9, REWRITTEN once)
// The financial reports an accountant has finished and approved for the client's company. Read only.
// Data: GET /api/client/reports?companyId=  (the server only sends reports that were applied, for companies shared with this client).
import React, { useState } from 'react'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import Card from '../../components/shared/Card'
import EmptyState from '../../components/shared/EmptyState'
import Skeleton from '../../components/shared/Skeleton'
import { ui } from '../../styles/ui'

// "net_profit" -> "Net profit"
const humanize = (key) => {
  const s = String(key).replace(/[_-]+/g, ' ').trim()
  return s.charAt(0).toUpperCase() + s.slice(1)
}

// Shows whatever the report holds, read only: numbers, text, lists and nested groups
function DataView({ value, lang, depth = 0 }) {
  if (value == null) return <span>–</span>
  if (typeof value === 'number') return <span>{value.toLocaleString(lang)}</span>
  if (typeof value === 'boolean') return <span>{value ? '✓' : '–'}</span>
  if (typeof value !== 'object') return <span style={{ overflowWrap: 'anywhere' }}>{String(value)}</span>

  const entries = Array.isArray(value) ? value.map((v, i) => [i + 1, v]) : Object.entries(value)
  if (entries.length === 0) return <span>–</span>
  return (
    <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', paddingInlineStart: depth ? 'var(--sp-3)' : 0 }}>
      {entries.map(([k, v]) => {
        const simple = v == null || typeof v !== 'object'
        return (
          <div key={k} style={simple ? { display: 'flex', justifyContent: 'space-between', gap: 'var(--sp-3)', flexWrap: 'wrap' } : undefined}>
            <dt style={{ color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)', fontWeight: simple ? 400 : 700 }}>{Array.isArray(value) ? `#${k}` : humanize(k)}</dt>
            <dd style={{ margin: 0, fontWeight: simple ? 600 : 400, minWidth: 0 }}>
              <DataView value={v} lang={lang} depth={depth + 1} />
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

export default function ClientReports() {
  const { t, lang } = useI18n()
  const { companies, activeCompany, setActiveCompanyId } = useCompanies()
  const { data, loading, error } = useApiData(activeCompany ? `/api/client/reports?companyId=${activeCompany.id}` : null)
  const [openId, setOpenId] = useState(null)
  const reports = data || []
  const fmt = new Intl.DateTimeFormat(lang, { dateStyle: 'medium' })

  return (
    <PageShell title={t('client.reports_title')} backTo="/client" companyScoped>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        {companies.length > 1 && (
          <label style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' }}>
            <span style={ui.label}>{t('common.company')}</span>
            <select value={activeCompany?.id || ''} onChange={(e) => { setOpenId(null); setActiveCompanyId(e.target.value) }} style={ui.input}>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
        )}

        {error && <div role="alert" style={ui.errorText}>{error}</div>}

        {loading && !data ? (
          <Skeleton lines={4} />
        ) : reports.length === 0 && !error ? (
          <EmptyState icon="reports" title={t('client.no_reports')} text={t('client.no_reports_text')} />
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
            {reports.map((r) => {
              const open = openId === r.id
              return (
                <li key={r.id}>
                  <Card gradient style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
                      <div style={{ minWidth: 0 }}>
                        <h2 style={{ ...ui.subheading, overflowWrap: 'anywhere' }}>{r.title}</h2>
                        <div style={ui.muted}>
                          {r.period ? `${r.period} · ` : ''}
                          {fmt.format(new Date(r.created_at))}
                        </div>
                      </div>
                      <Button variant="ghost" aria-expanded={open} onClick={() => setOpenId(open ? null : r.id)}>
                        {open ? t('client.hide_details') : t('client.show_details')}
                      </Button>
                    </div>
                    {open && <DataView value={r.data} lang={lang} />}
                  </Card>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </PageShell>
  )
}
