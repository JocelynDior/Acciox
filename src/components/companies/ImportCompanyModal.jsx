// src/components/companies/ImportCompanyModal.jsx (Phase 11, ONCE)
// Accountants and bookkeepers add a company to their own list here: search, then press Import.
//   <ImportCompanyModal open={open} onClose={() => setOpen(false)} onImported={(company) => ...} />
// Data:  GET /api/companies/importable?q=   (only companies you have not imported yet)
// Acts:  importCompany(id) from CompanyContext, which calls POST /api/companies/:id/import and refreshes the menu.
// The window stays open after an import so several companies can be added in one go; "Done" closes it.
import React, { useEffect, useState } from 'react'
import { useCompanies } from '../../context/CompanyContext'
import { countryName } from '../../config/countries'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import Modal from '../shared/Modal'
import Skeleton from '../shared/Skeleton'
import { ui } from '../../styles/ui'

export default function ImportCompanyModal({ open, onClose, onImported }) {
  const { t, lang } = useI18n()
  const { importCompany } = useCompanies()
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [notice, setNotice] = useState('')
  const [failure, setFailure] = useState('')

  // the list follows the search box a moment after typing stops
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300)
    return () => clearTimeout(id)
  }, [search])

  // start fresh every time the window is opened
  useEffect(() => {
    if (open) return
    setSearch('')
    setQ('')
    setNotice('')
    setFailure('')
  }, [open])

  // null while closed, so nothing is asked of the server until the window opens
  const path = open ? (q ? `/api/companies/importable?q=${encodeURIComponent(q)}` : '/api/companies/importable') : null
  const list = useApiData(path)
  const companies = Array.isArray(list.data) ? list.data : []

  const doImport = async (company) => {
    setBusyId(company.id)
    setNotice('')
    setFailure('')
    try {
      await importCompany(company.id)
      setNotice(t('companies.imported_toast', { name: company.name }))
      onImported?.(company)
      list.reload() // the company has left the "not yet imported" list
    } catch (err) {
      setFailure(err?.message || t('companies.action_failed'))
    } finally {
      setBusyId(null)
    }
  }

  const detail = (company) =>
    [company.industry, company.tax_country ? countryName(company.tax_country, lang) : null].filter(Boolean).join(' · ')

  return (
    <Modal open={open} onClose={onClose} title={t('companies.import_title')} maxWidth="40rem">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('companies.import_search')}
          aria-label={t('companies.import_search')}
          style={ui.input}
        />

        <div aria-live="polite" style={ui.muted}>
          {notice}
        </div>
        {failure && (
          <div role="alert" style={ui.errorText}>
            {failure}
          </div>
        )}

        {list.loading ? (
          <Skeleton lines={3} />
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
          <div style={{ ...ui.muted, textAlign: 'center', padding: 'var(--sp-4) 0' }}>
            {q ? (
              t('common.no_results')
            ) : (
              <>
                <strong style={{ color: 'var(--fg)', display: 'block' }}>{t('companies.nothing_to_import')}</strong>
                {t('companies.nothing_to_import_text')}
              </>
            )}
          </div>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
            {companies.map((company) => (
              <li
                key={company.id}
                style={{ ...ui.card, display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', padding: 'var(--sp-3)', flexWrap: 'wrap' }}
              >
                <span style={{ minWidth: 0, flex: '1 1 12rem' }}>
                  <span style={{ display: 'block', fontWeight: 700, overflowWrap: 'anywhere' }}>{company.name}</span>
                  {detail(company) && <span style={{ ...ui.muted, display: 'block', overflowWrap: 'anywhere' }}>{detail(company)}</span>}
                </span>
                <Button loading={busyId === company.id} disabled={busyId !== null} onClick={() => doImport(company)}>
                  {t('companies.import_button')}
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="ghost" onClick={onClose}>
            {t('companies.done')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
