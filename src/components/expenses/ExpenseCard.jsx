// src/components/expenses/ExpenseCard.jsx (Phase 15, ONCE)
// One claim with its receipt and the review buttons.
//   <ExpenseCard claim={c} currency="ZAR" busy={false} onReceipt={fn} onAttach={(claim, file) => ...} onDecide={(claim, status) => ...} />
import React from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import Card from '../shared/Card'
import { formatMoney } from '../accounting/TransactionTable'
import { RECEIPT_TYPES } from './ExpenseForm'
import { ui } from '../../styles/ui'

export default function ExpenseCard({ claim, currency = 'ZAR', busy = false, onReceipt, onAttach, onDecide }) {
  const { t, lang } = useI18n()
  const open = claim.status === 'submitted'
  return (
    <Card as="article" padding="sm">
      <div style={{ ...ui.row, justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <strong>{claim.staff_name}</strong>
          <div style={ui.muted}>{claim.category}</div>
        </div>
        <div style={{ textAlign: 'end' }}>
          <strong>{formatMoney(lang, claim.amount, currency)}</strong>
          <div><span style={ui.pill}>{t(`payroll.expense_${claim.status}`)}</span></div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap', alignItems: 'center', marginTop: 'var(--sp-2)' }}>
        {claim.receipt_url ? (
          <Button variant="ghost" onClick={() => onReceipt(claim)}>{t('payroll.view_receipt')}</Button>
        ) : open ? (
          <label style={{ ...ui.muted, minWidth: 0 }}>
            {t('payroll.attach_receipt')}
            <input type="file" accept={RECEIPT_TYPES.join(',')} disabled={busy} onChange={(e) => e.target.files[0] && onAttach(claim, e.target.files[0])} style={{ display: 'block', maxWidth: '100%' }} />
          </label>
        ) : (
          <span style={ui.muted}>{t('payroll.no_receipt')}</span>
        )}
        {open && (
          <>
            <Button disabled={busy} onClick={() => onDecide(claim, 'approved')}>{t('common.approve')}</Button>
            <Button variant="danger" disabled={busy} onClick={() => onDecide(claim, 'rejected')}>{t('common.reject')}</Button>
          </>
        )}
      </div>
    </Card>
  )
}
