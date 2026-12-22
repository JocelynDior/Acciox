// src/pages/company/StaffExpenses.jsx (Phase 15, ONCE)
// At /company/:companyId/expenses. Claims with receipts; a person approves or rejects. The AI can check them against policy.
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
import Tabs from '../../components/shared/Tabs'
import ExpenseCard from '../../components/expenses/ExpenseCard'
import ExpenseForm, { receiptProblem } from '../../components/expenses/ExpenseForm'
import { ui } from '../../styles/ui'

const toBase64 = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1])
    r.onerror = reject
    r.readAsDataURL(file)
  })

export default function StaffExpenses() {
  const { companyId } = useParams()
  const { t } = useI18n()
  const { companies, setActiveCompanyId } = useCompanies()
  const currency = companies.find((c) => c.id === companyId)?.currency || 'ZAR'
  useEffect(() => setActiveCompanyId(companyId), [companyId]) // eslint-disable-line react-hooks/exhaustive-deps

  const base = `/api/expenses/companies/${companyId}`
  const { data, loading, error, reload } = useApiData(base)
  const [tab, setTab] = useState('submitted')
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const claims = data?.claims ?? []
  const shown = tab === 'all' ? claims : claims.filter((c) => c.status === tab)

  async function run(work, done = t('common.saved')) {
    setBusy(true)
    try {
      await work()
      toast.success(done)
    } catch (err) {
      toast.error(err.message || t('common.something_went_wrong'))
    } finally {
      setBusy(false)
      reload()
    }
  }

  const upload = async (id, file) =>
    apiFetch(`${base}/${id}/receipt`, { method: 'POST', body: { fileName: file.name, dataBase64: await toBase64(file) } })

  const submit = (values, file) =>
    run(async () => {
      const out = await apiFetch(base, { method: 'POST', body: values })
      setAdding(false) // the claim exists now: a failed upload must not create it twice
      if (file) await upload(out.claim.id, file)
    })
  const attach = (claim, file) => (receiptProblem(file) ? toast.error(t(receiptProblem(file))) : run(() => upload(claim.id, file)))
  const decide = (claim, status) => run(() => apiFetch(`${base}/${claim.id}`, { method: 'PATCH', body: { status } }))
  const askAi = () =>
    run(() => apiFetch('/api/ai/work', { method: 'POST', body: { companyId, task: 'Check the submitted expense claims against policy and propose a decision for each.' } }), t('payroll.ai_started'))

  // the receipt bucket is private: the server gives a short-lived link
  const receipt = async (claim) => {
    const tab = window.open('', '_blank')
    try {
      const { url } = await apiFetch(`${base}/${claim.id}/receipt`)
      if (!tab) return toast.error(t('payroll.popup_blocked'))
      tab.opener = null
      tab.location.href = url
    } catch (err) {
      tab?.close()
      toast.error(err.message || t('common.something_went_wrong'))
    }
  }

  return (
    <PageShell title={t('payroll.expenses_title')} backTo={`/company/${companyId}`} companyScoped>
      <div style={ui.stack}>
        <Tabs
          tabs={['submitted', 'approved', 'rejected', 'all'].map((k) => ({ key: k, label: k === 'all' ? t('common.all') : t(`payroll.expense_${k}`) }))}
          value={tab}
          onChange={setTab}
        />
        <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
          <Button onClick={() => setAdding(true)}>{t('payroll.new_claim')}</Button>
          <Button variant="ghost" disabled={busy || !claims.some((c) => c.status === 'submitted')} onClick={askAi}>{t('payroll.ai_check')}</Button>
        </div>
        {loading && !data ? (
          <Skeleton height="8rem" />
        ) : error ? (
          <EmptyState title={t('common.something_went_wrong')} text={error}>
            <Button onClick={reload}>{t('common.retry')}</Button>
          </EmptyState>
        ) : shown.length === 0 ? (
          <EmptyState icon="staff-expenses" title={t('payroll.no_claims')} />
        ) : (
          shown.map((c) => <ExpenseCard key={c.id} claim={c} currency={currency} busy={busy} onReceipt={receipt} onAttach={attach} onDecide={decide} />)
        )}
      </div>
      <ExpenseForm open={adding} busy={busy} onSubmit={submit} onClose={() => setAdding(false)} />
    </PageShell>
  )
}
