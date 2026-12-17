// src/pages/accountant/CompaniesList.jsx (Phase 11, ONCE)
// Accountants and bookkeepers: the companies they have imported, and the button to import more.
//   /companies
// Data:  the imported list comes from CompanyContext (GET /api/companies).  GET /api/companies/importable is used for the count.
// Acts:  Import opens ImportCompanyModal.  Remove takes a company off THIS person's list only (DELETE /api/companies/:id/import).
import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import CompanyCard from '../../components/dashboard/CompanyCard'
import ImportCompanyModal from '../../components/companies/ImportCompanyModal'
import Button from '../../components/shared/Button'
import EmptyState from '../../components/shared/EmptyState'
import Modal from '../../components/shared/Modal'
import Skeleton from '../../components/shared/Skeleton'
import { ROLE_HOME } from '../../../shared/roles'
import { ui } from '../../styles/ui'

export default function CompaniesList() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { role } = useAuth()
  const { companies, loading, setActiveCompanyId, removeCompany } = useCompanies()
  const available = useApiData('/api/companies/importable')

  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [importing, setImporting] = useState(false)
  const [removing, setRemoving] = useState(null) // company waiting for "are you sure"
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [failure, setFailure] = useState('')

  // the list follows the search box a moment after typing stops
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim().toLowerCase()), 250)
    return () => clearTimeout(id)
  }, [search])

  const shown = useMemo(
    () => (q ? companies.filter((c) => [c.name, c.industry, c.owner_name].some((v) => String(v ?? '').toLowerCase().includes(q))) : companies),
    [companies, q],
  )
  const availableCount = Array.isArray(available.data) ? available.data.length : 0

  const open = (company) => {
    setActiveCompanyId(company.id)
    navigate(`/company/${company.id}`)
  }

  const confirmRemove = async () => {
    const company = removing
    if (!company) return
    setBusy(true)
    setNotice('')
    setFailure('')
    try {
      await removeCompany(company.id)
      setNotice(t('companies.removed_toast', { name: company.name }))
      available.reload() // it can be imported again
    } catch (err) {
      setFailure(err?.message || t('companies.action_failed'))
    } finally {
      setBusy(false)
      setRemoving(null)
    }
  }

  return (
    <PageShell title={t('companies.title')} backTo={ROLE_HOME[role] ?? '/home'}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        <p style={{ ...ui.muted, margin: 0, maxWidth: '40rem' }}>{t('companies.intro')}</p>

        <div style={{ display: 'flex', gap: 'var(--sp-3)', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('companies.search_placeholder')}
            aria-label={t('companies.search_placeholder')}
            style={{ ...ui.input, flex: '1 1 16rem', width: 'auto' }}
          />
          <Button onClick={() => setImporting(true)}>{t('companies.import_company')}</Button>
        </div>
        {availableCount > 0 && <div style={ui.muted}>{t('companies.available_count', { n: availableCount })}</div>}

        <div aria-live="polite" style={ui.muted}>
          {notice}
        </div>
        {failure && (
          <div role="alert" style={ui.errorText}>
            {failure}
          </div>
        )}

        {loading && companies.length === 0 ? (
          <Skeleton lines={4} />
        ) : companies.length === 0 ? (
          <EmptyState icon="companies" title={t('companies.none_title')} text={t('companies.none_text')}>
            <Button onClick={() => setImporting(true)}>{t('companies.import_company')}</Button>
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState title={t('common.no_results')} />
        ) : (
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 18rem), 1fr))',
              gap: 'var(--sp-3)',
            }}
          >
            {shown.map((company) => (
              <li key={company.id} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)', alignItems: 'flex-start' }}>
                <CompanyCard company={company} onClick={() => open(company)} />
                <Button variant="ghost" disabled={busy} onClick={() => setRemoving(company)}>
                  {t('companies.remove')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ImportCompanyModal open={importing} onClose={() => setImporting(false)} onImported={() => available.reload()} />

      <Modal
        open={Boolean(removing)}
        onClose={() => (busy ? null : setRemoving(null))}
        dismissable={!busy}
        title={t('companies.remove_title', { name: removing?.name ?? '' })}
      >
        <p style={{ marginTop: 0 }}>{t('companies.remove_text')}</p>
        <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button variant="ghost" disabled={busy} onClick={() => setRemoving(null)}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" loading={busy} onClick={confirmRemove}>
            {t('companies.remove')}
          </Button>
        </div>
      </Modal>
    </PageShell>
  )
}
