// src/components/expenses/ExpenseForm.jsx (Phase 15, ONCE)
// Submit a claim, with an optional receipt (png, jpeg, webp or pdf, up to 10 MB).
//   <ExpenseForm open busy={false} onSubmit={({ staffName, amount, category }, file) => ...} onClose={fn} />
import React, { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import Modal from '../shared/Modal'
import { parseAmount } from '../accounting/TransactionForm'
import { ui } from '../../styles/ui'

export const RECEIPT_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
export const MAX_RECEIPT = 10 * 1024 * 1024
export const receiptProblem = (file) => (!file ? null : !RECEIPT_TYPES.includes(file.type) || file.size > MAX_RECEIPT ? 'payroll.receipt_rules' : null)

export default function ExpenseForm({ open, busy = false, onSubmit, onClose }) {
  const { t } = useI18n()
  const [v, setV] = useState({ staffName: '', amount: '', category: '' })
  const [file, setFile] = useState(null)
  useEffect(() => {
    if (open) {
      setV({ staffName: '', amount: '', category: '' })
      setFile(null)
    }
  }, [open])

  const amount = parseAmount(v.amount)
  const problem = receiptProblem(file)
  const valid = v.staffName.trim() && v.category.trim() && amount > 0 && !problem
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value })
  const submit = (e) => {
    e.preventDefault()
    if (valid && !busy) onSubmit({ staffName: v.staffName.trim(), category: v.category.trim(), amount }, file)
  }

  return (
    <Modal open={open} onClose={onClose} title={t('payroll.new_claim')} dismissable={!busy}>
      <form onSubmit={submit} style={ui.stack}>
        <FormField label={t('payroll.staff_name')}>
          <input value={v.staffName} maxLength={200} onChange={set('staffName')} style={ui.input} />
        </FormField>
        <FormField label={t('common.amount')}>
          <input inputMode="decimal" value={v.amount} onChange={set('amount')} style={ui.input} />
        </FormField>
        <FormField label={t('common.category')}>
          <input value={v.category} maxLength={100} onChange={set('category')} style={ui.input} />
        </FormField>
        <FormField label={t('payroll.receipt')} hint={t('payroll.receipt_rules')} error={problem ? t(problem) : undefined}>
          <input type="file" accept={RECEIPT_TYPES.join(',')} onChange={(e) => setFile(e.target.files[0] ?? null)} style={ui.input} />
        </FormField>
        <Button type="submit" loading={busy} disabled={!valid}>{t('payroll.submit_claim')}</Button>
      </form>
    </Modal>
  )
}
