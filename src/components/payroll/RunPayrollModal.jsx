// src/components/payroll/RunPayrollModal.jsx (Phase 15, ONCE)
// Choose the period, check each person's amounts, create a DRAFT run. Tax is typed in by a person; nothing is guessed.
//   <RunPayrollModal open employees={active} currency="ZAR" busy={false} onCreate={({ periodStart, periodEnd, lines }) => ...} onClose={fn} />
import React, { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import Modal from '../shared/Modal'
import { formatMoney } from '../accounting/TransactionTable'
import { parseAmount } from '../accounting/TransactionForm'
import { ui } from '../../styles/ui'

const pad = (n) => String(n).padStart(2, '0')
const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const amount = (text) => (String(text).trim() === '' ? 0 : parseAmount(text))

// null when a number is not valid or deductions are more than gross
export function buildLine(row) {
  const [gross, tax, pension, other] = [row.gross, row.tax, row.pension, row.other].map(amount)
  if (![gross, tax, pension, other].every((n) => Number.isFinite(n) && n >= 0)) return null
  const net = round2(gross - tax - pension - other)
  return net < 0 ? null : { employeeId: row.employeeId, gross: round2(gross), deductions: { tax: round2(tax), pension: round2(pension), other: round2(other) }, net }
}

export default function RunPayrollModal({ open, employees = [], currency = 'ZAR', busy = false, onCreate, onClose }) {
  const { t, lang } = useI18n()
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [rows, setRows] = useState([])

  useEffect(() => {
    if (!open) return
    const now = new Date()
    setStart(day(new Date(now.getFullYear(), now.getMonth(), 1)))
    setEnd(day(new Date(now.getFullYear(), now.getMonth() + 1, 0)))
    setRows(employees.map((e) => ({ employeeId: e.id, name: e.name, include: true, gross: e.pay_type === 'salary' ? String(e.base_pay ?? '') : '', tax: '', pension: '', other: '' })))
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (i, key, value) => setRows((list) => list.map((r, n) => (n === i ? { ...r, [key]: value } : r)))
  const chosen = rows.filter((r) => r.include)
  const lines = chosen.map(buildLine)
  const valid = start && end && start <= end && chosen.length > 0 && lines.every((l) => l && l.gross > 0)

  const submit = (e) => {
    e.preventDefault()
    if (valid && !busy) onCreate({ periodStart: start, periodEnd: end, lines })
  }

  return (
    <Modal open={open} onClose={onClose} title={t('payroll.new_run')} dismissable={!busy} maxWidth="44rem">
      <form onSubmit={submit} style={ui.stack}>
        <div style={{ display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))' }}>
          <FormField label={t('payroll.period_start')}>
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} style={ui.input} />
          </FormField>
          <FormField label={t('payroll.period_end')}>
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} style={ui.input} />
          </FormField>
        </div>
        <p style={{ ...ui.muted, margin: 0 }}>{t('payroll.tax_note')}</p>
        {rows.map((r, i) => {
          const line = r.include ? buildLine(r) : null
          return (
            <fieldset key={r.employeeId} style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 'var(--sp-3)', margin: 0 }}>
              <label style={{ ...ui.row, minHeight: '2.75rem' }}>
                <input type="checkbox" checked={r.include} onChange={(e) => set(i, 'include', e.target.checked)} />
                <strong>{r.name}</strong>
              </label>
              {r.include && (
                <>
                  <div style={{ display: 'grid', gap: 'var(--sp-2)', gridTemplateColumns: 'repeat(auto-fit, minmax(7rem, 1fr))' }}>
                    {['gross', 'tax', 'pension', 'other'].map((k) => (
                      <FormField key={k} label={t(`payroll.${k}`)}>
                        <input inputMode="decimal" value={r[k]} onChange={(e) => set(i, k, e.target.value)} style={ui.input} />
                      </FormField>
                    ))}
                  </div>
                  <div style={line && line.gross > 0 ? ui.muted : ui.errorText}>
                    {line && line.gross > 0 ? `${t('payroll.net')}: ${formatMoney(lang, line.net, currency)}` : t('payroll.check_amounts')}
                  </div>
                </>
              )}
            </fieldset>
          )
        })}
        <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
          <Button type="submit" loading={busy} disabled={!valid}>{t('payroll.create_draft')}</Button>
          <Button variant="ghost" disabled={busy} onClick={onClose}>{t('common.cancel')}</Button>
        </div>
      </form>
    </Modal>
  )
}
