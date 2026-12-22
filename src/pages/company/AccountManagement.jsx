// src/pages/company/AccountManagement.jsx (Phase 14, ONCE)
// At /company/:companyId/accounts. The chart of accounts.
import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import EmptyState from '../../components/shared/EmptyState'
import Skeleton from '../../components/shared/Skeleton'
import AccountTree, { AccountForm } from '../../components/accounting/AccountTree'
import { ui } from '../../styles/ui'

const ERRORS = { code_taken: 'acc_error_code_taken', bad_parent: 'acc_error_bad_parent', not_allowed: 'error_not_allowed', not_found: 'error_not_found', invalid: 'error_invalid' }

export default function AccountManagement() {
  const { companyId } = useParams()
  const { t } = useI18n()
  const { companies, setActiveCompanyId } = useCompanies()
  const company = companies.find((c) => c.id === companyId)
  useEffect(() => setActiveCompanyId(companyId), [companyId]) // eslint-disable-line react-hooks/exhaustive-deps

  const base = `/api/accounting/companies/${companyId}/accounts`
  const { data, loading, error, reload } = useApiData(base)
  const accounts = data?.accounts ?? []

  const [form, setForm] = useState(null) // null = closed, { account } = edit, { parent } = new
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const open = (next) => {
    setFormError('')
    setForm(next)
  }

  const save = async (payload) => {
    setBusy(true)
    setFormError('')
    try {
      if (form.account) await apiFetch(`${base}/${form.account.id}`, { method: 'PATCH', body: payload })
      else await apiFetch(base, { method: 'POST', body: payload })
      setForm(null)
      toast.success(t('accounting.saved'))
      reload()
    } catch (err) {
      setFormError(ERRORS[err.code] ? t(`accounting.${ERRORS[err.code]}`) : err.message || t('accounting.error_generic'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell title={t('accounting.acc_title')} backTo={`/company/${companyId}`} companyScoped>
      <div style={ui.stack}>
        <p style={{ ...ui.muted, margin: 0 }}>{t('accounting.acc_subtitle', { company: company?.name ?? '' })}</p>
        {accounts.length > 0 && (
          <div>
            <Button onClick={() => open({})}>{t('accounting.acc_add')}</Button>
          </div>
        )}
        {loading && !data ? (
          <Skeleton height="12rem" />
        ) : error ? (
          <EmptyState title={t('accounting.load_error')} text={error}>
            <Button onClick={reload}>{t('accounting.retry')}</Button>
          </EmptyState>
        ) : (
          <AccountTree key={companyId} accounts={accounts} onAdd={(parent) => open({ parent })} onEdit={(account) => open({ account })} />
        )}
      </div>
      {form && (
        <AccountForm
          key={form.account?.id ?? form.parent?.id ?? 'new'}
          open
          account={form.account ?? null}
          parent={form.parent ?? null}
          accounts={accounts}
          busy={busy}
          error={formError}
          onSave={save}
          onClose={() => setForm(null)}
        />
      )}
    </PageShell>
  )
}
