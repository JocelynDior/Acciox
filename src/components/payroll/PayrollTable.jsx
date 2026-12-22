// src/components/payroll/PayrollTable.jsx (Phase 15, ONCE)
// Lines of one payroll run: gross, deductions, net, with totals. Scrolls sideways on phones.
//   <PayrollTable lines={[{ id, name, job_title, gross, deductions: { tax, pension, other }, net }]} currency="ZAR" onPayslip={fn} />
import React from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import { formatMoney } from '../accounting/TransactionTable'
import { ui } from '../../styles/ui'

export const deductionTotal = (d) => Object.values(d ?? {}).reduce((s, v) => s + (Number(v) || 0), 0)
export const sumLines = (lines) =>
  lines.reduce(
    (t, l) => ({ gross: t.gross + (Number(l.gross) || 0), deductions: t.deductions + deductionTotal(l.deductions), net: t.net + (Number(l.net) || 0) }),
    { gross: 0, deductions: 0, net: 0 },
  )

export default function PayrollTable({ lines = [], currency = 'ZAR', onPayslip }) {
  const { t, lang } = useI18n()
  const money = (n) => formatMoney(lang, n, currency)
  const totals = sumLines(lines)
  const cell = { padding: 'var(--sp-2)', borderBottom: '1px solid var(--border)', textAlign: 'end', whiteSpace: 'nowrap' }
  const first = { ...cell, textAlign: 'start', whiteSpace: 'normal', minWidth: '8rem' }

  if (!lines.length) return <p style={ui.muted}>{t('payroll.no_lines')}</p>
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--fs-sm)' }}>
        <thead>
          <tr>
            <th style={first}>{t('payroll.employee')}</th>
            <th style={cell}>{t('payroll.gross')}</th>
            <th style={cell}>{t('payroll.deductions')}</th>
            <th style={cell}>{t('payroll.net')}</th>
            {onPayslip && <th style={cell} />}
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.id ?? l.employee_id}>
              <td style={first}>
                {l.name}
                {l.job_title && <div style={ui.muted}>{l.job_title}</div>}
              </td>
              <td style={cell}>{money(l.gross)}</td>
              <td style={cell}>{money(deductionTotal(l.deductions))}</td>
              <td style={cell}>{money(l.net)}</td>
              {onPayslip && (
                <td style={cell}>
                  <Button variant="ghost" onClick={() => onPayslip(l)}>{t('payroll.payslip')}</Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr style={{ fontWeight: 700 }}>
            <td style={first}>{t('common.total')}</td>
            <td style={cell}>{money(totals.gross)}</td>
            <td style={cell}>{money(totals.deductions)}</td>
            <td style={cell}>{money(totals.net)}</td>
            {onPayslip && <td style={cell} />}
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
