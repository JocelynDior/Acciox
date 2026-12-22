// src/components/payroll/PayslipPreview.jsx (Phase 15, ONCE)
// One person's payslip, printable (the print window can also save it as a PDF).
//   <PayslipPreview line={line|null} run={run} companyName="..." currency="ZAR" onClose={fn} />
import React, { useRef } from 'react'
import { toast } from 'react-hot-toast'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import Modal from '../shared/Modal'
import { formatMoney } from '../accounting/TransactionTable'
import { deductionTotal } from './PayrollTable'
import { ui } from '../../styles/ui'

export default function PayslipPreview({ line, run, companyName = '', currency = 'ZAR', onClose }) {
  const { t, lang } = useI18n()
  const sheet = useRef(null)
  if (!line) return null
  const money = (n) => formatMoney(lang, n, currency)
  const rows = [
    [t('payroll.gross'), line.gross],
    ...Object.entries(line.deductions ?? {}).map(([k, v]) => [t(`payroll.${k}`), v]),
    [t('payroll.deductions'), deductionTotal(line.deductions)],
    [t('payroll.net'), line.net],
  ]

  const print = () => {
    const w = window.open('', '_blank')
    if (!w) return toast.error(t('payroll.popup_blocked'))
    // innerHTML of rendered React text is already escaped
    w.document.write(`<!doctype html><meta charset="utf-8"><title>Payslip</title><style>body{font-family:system-ui,sans-serif;padding:2rem}table{width:100%;border-collapse:collapse}td{padding:.4rem 0;border-bottom:1px solid #ccc}td+td{text-align:right}</style>${sheet.current.innerHTML}`)
    w.document.close()
    w.focus()
    w.print()
  }

  return (
    <Modal open onClose={onClose} title={t('payroll.payslip')}>
      <div ref={sheet}>
        <h3 style={{ marginTop: 0 }}>{companyName}</h3>
        <p>
          <strong>{line.name}</strong>
          {line.job_title ? `, ${line.job_title}` : ''}
          <br />
          {run?.period_start} – {run?.period_end}
        </p>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            {rows.map(([label, value], i) => (
              <tr key={label} style={{ borderBottom: '1px solid var(--border)', fontWeight: i === rows.length - 1 ? 700 : 400 }}>
                <td>{label}</td>
                <td style={{ textAlign: 'end' }}>{money(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ ...ui.row, marginTop: 'var(--sp-4)' }}>
        <Button onClick={print}>{t('payroll.print')}</Button>
        <Button variant="ghost" onClick={onClose}>{t('common.close')}</Button>
      </div>
    </Modal>
  )
}
