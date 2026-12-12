// src/components/layout/CompanyMenuList.jsx (Phase 7, ONCE)
// The "Companies" section of the slide-out menu: a heading that opens the full companies page, then the person's companies.
// Tapping one makes it the active company (its name appears in the top bar) and opens it.
//   <CompanyMenuList onNavigate={(route) => ...} />      SideDrawer passes the function that closes the menu and goes there
// Who sees what comes from CompanyContext: a client sees the companies shared with them, staff the ones they imported,
// an admin all of them.
import React from 'react'
import { useAuth } from '../../context/AuthContext'
import { useCompanies } from '../../context/CompanyContext'
import { useT } from '../../i18n'
import Icon from '../shared/Icon'
import Skeleton from '../shared/Skeleton'

const LIST_PAGE = { client: '/client/company', admin: '/admin/companies', accountant: '/companies', bookkeeper: '/companies' }
const MAX_SHOWN = 8

const row = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.85rem',
  width: '100%',
  minHeight: '2.9rem',
  padding: '0.45rem 1.1rem',
  background: 'none',
  border: 'none',
  borderRadius: 0,
  cursor: 'pointer',
  color: 'var(--fg)',
  textAlign: 'start',
  fontSize: 'var(--fs-md)',
  minWidth: 0,
}

export default function CompanyMenuList({ onNavigate }) {
  const t = useT()
  const { role } = useAuth()
  const { companies, activeCompany, setActiveCompanyId, loading } = useCompanies()
  const shown = companies.slice(0, MAX_SHOWN)

  const open = (company) => {
    setActiveCompanyId(company.id)
    onNavigate(role === 'client' ? `/client/company/${company.id}` : `/company/${company.id}`)
  }

  return (
    <section aria-label={t('shell.menu_companies')}>
      <button type="button" onClick={() => onNavigate(LIST_PAGE[role] || '/home')} style={{ ...row, fontWeight: 700 }}>
        <span style={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>{t('shell.menu_companies')}</span>
        <Icon name="chevron-right" size="1.1rem" />
      </button>

      {loading ? (
        <div style={{ padding: '0.25rem 1.1rem 0.5rem' }}>
          <Skeleton lines={2} />
        </div>
      ) : shown.length === 0 ? (
        <p style={{ margin: 0, padding: '0.25rem 1.1rem 0.5rem', color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)' }}>
          {t('shell.menu_no_companies')}
        </p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {shown.map((c) => {
            const active = activeCompany?.id === c.id
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => open(c)}
                  aria-current={active ? 'true' : undefined}
                  style={{ ...row, paddingInlineStart: '1.9rem', fontWeight: active ? 700 : 400 }}
                >
                  <span style={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere', lineHeight: 1.25 }}>{c.name}</span>
                  {active && <Icon name="check" size="1.1rem" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
