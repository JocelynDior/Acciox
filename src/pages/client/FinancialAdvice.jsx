// src/pages/client/FinancialAdvice.jsx (Phase 9, REWRITTEN once)
// The advice notes an accountant has written and approved for the client's company. Read only.
// Data: GET /api/client/advice?companyId=  (only approved notes, only for companies shared with this client).
import React from 'react'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import Card from '../../components/shared/Card'
import EmptyState from '../../components/shared/EmptyState'
import Skeleton from '../../components/shared/Skeleton'
import { ui } from '../../styles/ui'

export default function FinancialAdvice() {
  const { t, lang } = useI18n()
  const { companies, activeCompany, setActiveCompanyId } = useCompanies()
  const { data, loading, error } = useApiData(activeCompany ? `/api/client/advice?companyId=${activeCompany.id}` : null)
  const notes = data || []
  const fmt = new Intl.DateTimeFormat(lang, { dateStyle: 'medium' })

  return (
    <PageShell title={t('client.advice_title')} backTo="/client" companyScoped>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        {companies.length > 1 && (
          <label style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' }}>
            <span style={ui.label}>{t('common.company')}</span>
            <select value={activeCompany?.id || ''} onChange={(e) => setActiveCompanyId(e.target.value)} style={ui.input}>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
        )}

        {error && <div role="alert" style={ui.errorText}>{error}</div>}

        {loading && !data ? (
          <Skeleton lines={4} />
        ) : notes.length === 0 && !error ? (
          <EmptyState icon="financial-advice" title={t('client.no_advice')} text={t('client.no_advice_text')} />
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
            {notes.map((n) => (
              <li key={n.id}>
                <Card gradient as="article" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
                  <h2 style={{ ...ui.subheading, overflowWrap: 'anywhere' }}>{n.title}</h2>
                  <div style={ui.muted}>{fmt.format(new Date(n.created_at))}</div>
                  <p style={{ margin: 0, lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{n.body}</p>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageShell>
  )
}
