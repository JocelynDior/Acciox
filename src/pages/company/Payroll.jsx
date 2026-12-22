// src/pages/company/Payroll.jsx (Phase 15, ONCE)
// At /company/:companyId/payroll. Runs go draft -> approved -> paid. Also where employees are added.
import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { useCompanies } from '../../context/CompanyContext'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import Button from '../../components/shared/Button'
import Card from '../../components/shared/Card'
import EmptyState from '../../components/shared/EmptyState'
import FormField from '../../components/shared/FormField'
import Modal from '../../components/shared/Modal'
import Skeleton from '../../components/shared/Skeleton'
import Tabs from '../../components/shared/Tabs'
import PayrollTable from '../../components/payroll/PayrollTable'
import RunPayrollModal from '../../components/payroll/RunPayrollModal'
import PayslipPreview from '../../components/payroll/PayslipPreview'
import { formatMoney } from '../../components/accounting/TransactionTable'
import { parseAmount } from '../../components/accounting/TransactionForm'
import { ui } from '../../styles/ui'

const NEW_EMPLOYEE = { name: '', job_title: '', pay_type: 'salary', base_pay: '', active: true }

export default function Payroll() {
  const { companyId } = useParams()
  const { t, lang } = useI18n()
  const { companies, setActiveCompanyId } = useCompanies()
  const company = companies.find((c) => c.id === companyId)
  const currency = company?.currency || 'ZAR'
  useEffect(() => setActiveCompanyId(companyId), [companyId]) // eslint-disable-line react-hooks/exhaustive-deps

  const base = `/api/payroll/companies/${companyId}`
  const runs = useApiData(`${base}/runs`)
  const staff = useApiData(`${base}/employees`)
  const [tab, setTab] = useState('runs')
  const [creating, setCreating] = useState(false)
  const [openRun, setOpenRun] = useState(null)
  const [slip, setSlip] = useState(null)
  const [person, setPerson] = useState(null)
  const [busy, setBusy] = useState(false)
  const lines = useApiData(openRun ? `${base}/runs/${openRun}/lines` : null)

  const runList = runs.data?.runs ?? []
  const employees = staff.data?.employees ?? []
  const active = employees.filter((e) => e.active !== false)

  async function save(path, method, body, done) {
    setBusy(true)
    try {
      await apiFetch(path, { method, body })
      toast.success(t('common.saved'))
      done?.()
      runs.reload()
      staff.reload()
    } catch (err) {
      toast.error(err.message || t('common.something_went_wrong'))
    } finally {
      setBusy(false)
    }
  }

  const savePerson = (e) => {
    e.preventDefault()
    const pay = parseAmount(person.base_pay)
    if (!person.name.trim() || !(pay >= 0)) return toast.error(t('payroll.check_amounts'))
    const body = { name: person.name.trim(), job_title: person.job_title?.trim() ?? '', pay_type: person.pay_type, base_pay: pay, active: person.active }
    save(person.id ? `${base}/employees/${person.id}` : `${base}/employees`, person.id ? 'PATCH' : 'POST', body, () => setPerson(null))
  }
  const askAi = async () => {
    try {
      await apiFetch('/api/ai/work', { method: 'POST', body: { companyId, task: 'Prepare a draft payroll run for the current month for the active employees.' } })
      toast.success(t('payroll.ai_started'))
    } catch (err) {
      toast.error(err.message || t('common.something_went_wrong'))
    }
  }

  const source = tab === 'runs' ? runs : staff

  return (
    <PageShell title={t('payroll.title')} backTo={`/company/${companyId}`} companyScoped>
      <div style={ui.stack}>
        <Tabs tabs={[{ key: 'runs', label: t('payroll.runs') }, { key: 'staff', label: t('payroll.employees') }]} value={tab} onChange={setTab} />
        <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
          {tab === 'runs' ? (
            <>
              <Button disabled={!active.length} onClick={() => setCreating(true)}>{t('payroll.new_run')}</Button>
              <Button variant="ghost" disabled={!active.length} onClick={askAi}>{t('payroll.ask_ai')}</Button>
            </>
          ) : (
            <Button onClick={() => setPerson(NEW_EMPLOYEE)}>{t('payroll.add_employee')}</Button>
          )}
        </div>

        {source.loading && !source.data ? (
          <Skeleton height="8rem" />
        ) : source.error ? (
          <EmptyState title={t('common.something_went_wrong')} text={source.error}>
            <Button onClick={source.reload}>{t('common.retry')}</Button>
          </EmptyState>
        ) : tab === 'staff' ? (
          employees.length === 0 ? (
            <EmptyState icon="payroll" title={t('payroll.no_employees')} />
          ) : (
            employees.map((e) => (
              <Card key={e.id} padding="sm">
                <div style={{ ...ui.row, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <div>
                    <strong>{e.name}</strong>
                    <div style={ui.muted}>
                      {[e.job_title, t(`payroll.${e.pay_type}`), formatMoney(lang, e.base_pay, currency), e.active === false && t('payroll.inactive')].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <Button variant="ghost" onClick={() => setPerson({ ...e, base_pay: String(e.base_pay ?? '') })}>{t('common.edit')}</Button>
                </div>
              </Card>
            ))
          )
        ) : runList.length === 0 ? (
          <EmptyState icon="payroll" title={t('payroll.no_runs')} text={active.length ? undefined : t('payroll.add_first')} />
        ) : (
          runList.map((r) => (
            <Card key={r.id} padding="sm">
              <div style={{ ...ui.row, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <div>
                  <strong>{r.period_start} – {r.period_end}</strong>
                  <div style={ui.muted}>{t('payroll.net')}: {formatMoney(lang, r.totals?.net ?? 0, currency)}</div>
                </div>
                <span style={ui.pill}>{t(`payroll.status_${r.status}`)}</span>
              </div>
              <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', marginTop: 'var(--sp-2)' }}>
                <Button variant="ghost" aria-expanded={openRun === r.id} onClick={() => setOpenRun(openRun === r.id ? null : r.id)}>{t('common.view')}</Button>
                {r.status === 'draft' && <Button disabled={busy} onClick={() => save(`${base}/runs/${r.id}`, 'PATCH', { status: 'approved' })}>{t('common.approve')}</Button>}
                {r.status === 'approved' && <Button disabled={busy} onClick={() => save(`${base}/runs/${r.id}`, 'PATCH', { status: 'paid' })}>{t('payroll.mark_paid')}</Button>}
              </div>
              {openRun === r.id &&
                (lines.loading ? (
                  <Skeleton height="6rem" />
                ) : lines.error ? (
                  <p role="alert" style={ui.errorText}>{lines.error}</p>
                ) : (
                  <PayrollTable lines={lines.data?.lines ?? []} currency={currency} onPayslip={(l) => setSlip({ line: l, run: r })} />
                ))}
            </Card>
          ))
        )}
      </div>

      <RunPayrollModal
        open={creating}
        employees={active}
        currency={currency}
        busy={busy}
        onClose={() => setCreating(false)}
        onCreate={(body) => save(`${base}/runs`, 'POST', body, () => setCreating(false))}
      />
      <PayslipPreview line={slip?.line} run={slip?.run} companyName={company?.name} currency={currency} onClose={() => setSlip(null)} />

      <Modal open={Boolean(person)} onClose={() => setPerson(null)} title={t(person?.id ? 'payroll.edit_employee' : 'payroll.add_employee')}>
        {person && (
          <form onSubmit={savePerson} style={ui.stack}>
            <FormField label={t('common.name')}>
              <input value={person.name} maxLength={200} onChange={(e) => setPerson({ ...person, name: e.target.value })} style={ui.input} />
            </FormField>
            <FormField label={t('payroll.job_title')}>
              <input value={person.job_title ?? ''} maxLength={200} onChange={(e) => setPerson({ ...person, job_title: e.target.value })} style={ui.input} />
            </FormField>
            <FormField label={t('payroll.pay_type')}>
              <select value={person.pay_type} onChange={(e) => setPerson({ ...person, pay_type: e.target.value })} style={ui.input}>
                <option value="salary">{t('payroll.salary')}</option>
                <option value="hourly">{t('payroll.hourly')}</option>
              </select>
            </FormField>
            <FormField label={t('payroll.base_pay')}>
              <input inputMode="decimal" value={person.base_pay} onChange={(e) => setPerson({ ...person, base_pay: e.target.value })} style={ui.input} />
            </FormField>
            <label style={ui.row}>
              <input type="checkbox" checked={person.active !== false} onChange={(e) => setPerson({ ...person, active: e.target.checked })} />
              {t('common.active')}
            </label>
            <Button type="submit" loading={busy}>{t('common.save')}</Button>
          </form>
        )}
      </Modal>
    </PageShell>
  )
}
