// src/components/accounting/InvoiceForm.jsx (Phase 14, ONCE)
// A dialog to create or edit one invoice.
//   <InvoiceForm key={invoice?.id ?? 'new'} open invoice={inv|null} suggestedNumber="INV-0007" currency="ZAR"
//                busy={saving} error={message} onSave={(payload) => ...} onClose={fn} />
// Give it a new `key` each time it opens.
// NEW: lines (description, quantity, unit price); the total is worked out from the lines. Two buttons: save as draft / save as sent.
//      payload { number, customer, issue_date, due_date, lines: [{ description, qty, unitPrice }], status }
// EDIT: invoices keep no lines, only a total, so the total is typed in. payload has only the fields that changed.
// Amounts understand "1,234.56" and "1.234,56". Nothing is sent until every problem is fixed.
import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import Modal from '../shared/Modal'
import { ui } from '../../styles/ui'
import { formatMoney } from './TransactionTable'
import { parseAmount } from './TransactionForm'

const MAX_LINES = 100
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const pad = (n) => String(n).padStart(2, '0')
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s)
const todayText = (plusDays = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + plusDays)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const emptyLine = () => ({ description: '', qty: '1', unitPrice: '' })

export const lineTotal = (l) => {
  const q = parseAmount(l.qty)
  const p = parseAmount(l.unitPrice)
  return Number.isFinite(q) && Number.isFinite(p) ? round2(q * p) : 0
}
export const linesTotal = (lines) => round2(lines.reduce((s, l) => s + lineTotal(l), 0))

// returns { number, customer, dates, lines, total } keys holding a translation key (without the "accounting." prefix)
export function validateInvoice(v, { editing }) {
  const e = {}
  if (!v.number.trim()) e.number = 'inv_err_number'
  if (!v.customer.trim()) e.customer = 'inv_err_customer'
  if (!isDate(v.issue_date) || !isDate(v.due_date) || v.due_date < v.issue_date) e.dates = 'inv_err_dates'
  if (editing) {
    const n = parseAmount(v.total)
    if (!Number.isFinite(n) || n < 0) e.total = 'inv_err_total'
  } else {
    const ok = v.lines.filter((l) => l.description.trim() || l.unitPrice.trim())
    const good = (l) => l.description.trim() && parseAmount(l.qty) > 0 && Number.isFinite(parseAmount(l.unitPrice)) && parseAmount(l.unitPrice) >= 0
    if (ok.length === 0 || !ok.every(good)) e.lines = 'inv_err_lines'
  }
  return e
}

// new: full payload (blank lines are dropped); edit: only changed fields, or null when nothing changed
export function buildInvoicePayload(v, original, status = 'draft') {
  const base = { number: v.number.trim(), customer: v.customer.trim(), issue_date: v.issue_date, due_date: v.due_date }
  if (!original) {
    const lines = v.lines
      .filter((l) => l.description.trim() || l.unitPrice.trim())
      .map((l) => ({ description: l.description.trim(), qty: parseAmount(l.qty), unitPrice: round2(parseAmount(l.unitPrice)) }))
    return { ...base, lines, status }
  }
  const next = { ...base, total: round2(parseAmount(v.total)), status: v.status }
  const diff = Object.fromEntries(Object.entries(next).filter(([k, val]) => val !== (k === 'total' ? round2(Number(original.total)) : original[k])))
  return Object.keys(diff).length ? diff : null
}

export default function InvoiceForm({ open = true, invoice = null, suggestedNumber = '', currency = 'ZAR', busy = false, error = '', onSave, onClose }) {
  const { t, lang } = useI18n()
  const editing = Boolean(invoice)
  const [v, setV] = useState(() => ({
    number: invoice?.number ?? suggestedNumber,
    customer: invoice?.customer ?? '',
    issue_date: invoice?.issue_date ?? todayText(),
    due_date: invoice?.due_date ?? todayText(30),
    total: invoice ? String(invoice.total ?? '') : '',
    status: invoice?.status ?? 'draft',
    lines: [emptyLine()],
  }))
  const [submitted, setSubmitted] = useState(false)
  const errors = validateInvoice(v, { editing })
  const hasErrors = Object.keys(errors).length > 0
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const setLine = (i, k, val) => setV((x) => ({ ...x, lines: x.lines.map((l, n) => (n === i ? { ...l, [k]: val } : l)) }))
  const err = (k) => (submitted && errors[k] ? t(`accounting.${errors[k]}`) : undefined)
  const money = (n) => formatMoney(lang, n, currency)
  const unchanged = editing && !hasErrors && buildInvoicePayload(v, invoice) === null

  const submit = (status) => (e) => {
    e?.preventDefault?.()
    setSubmitted(true)
    if (busy || hasErrors) return
    const payload = buildInvoicePayload(v, invoice, status)
    if (payload) onSave?.(payload)
  }
  const statuses = ['draft', 'sent', 'paid']
  if (invoice && !statuses.includes(invoice.status)) statuses.push(invoice.status)

  return (
    <Modal open={open} onClose={onClose} title={editing ? t('accounting.inv_edit') : t('accounting.inv_new')} dismissable={!busy} maxWidth="42rem">
      <form onSubmit={submit('draft')} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
        <div style={{ display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))' }}>
          <FormField label={t('accounting.inv_f_number')} required error={err('number')}>
            <input value={v.number} onChange={set('number')} maxLength={50} style={ui.input} />
          </FormField>
          <FormField label={t('accounting.inv_f_customer')} required error={err('customer')}>
            <input value={v.customer} onChange={set('customer')} maxLength={200} style={ui.input} />
          </FormField>
          <FormField label={t('accounting.inv_f_issue')} required error={err('dates')}>
            <input type="date" value={v.issue_date} onChange={set('issue_date')} style={ui.input} />
          </FormField>
          <FormField label={t('accounting.inv_f_due')} required>
            <input type="date" value={v.due_date} onChange={set('due_date')} style={ui.input} />
          </FormField>
        </div>

        {editing ? (
          <>
            <p style={{ margin: 0, color: 'var(--fg-muted)' }}>{t('accounting.inv_f_total_only')}</p>
            <div style={{ display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))' }}>
              <FormField label={t('accounting.inv_f_total')} required error={err('total')}>
                <input inputMode="decimal" value={v.total} onChange={set('total')} style={ui.input} />
              </FormField>
              <FormField label={t('accounting.inv_f_status')}>
                <select value={v.status} onChange={set('status')} style={ui.input}>
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {t(`accounting.inv_status_${s}`)}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          </>
        ) : (
          <fieldset style={{ border: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
            <legend style={{ fontWeight: 600, marginBottom: 'var(--sp-2)' }}>{t('accounting.inv_f_lines')}</legend>
            {v.lines.map((l, i) => (
              <div key={i} style={{ display: 'grid', gap: 'var(--sp-2)', gridTemplateColumns: 'repeat(auto-fit, minmax(7rem, 1fr))', alignItems: 'end', paddingBottom: 'var(--sp-2)', borderBottom: '1px solid var(--border)' }}>
                <div style={{ gridColumn: 'span 2' }}>
                  <FormField label={t('accounting.inv_f_line_description')}>
                    <input value={l.description} onChange={(e) => setLine(i, 'description', e.target.value)} maxLength={500} style={ui.input} />
                  </FormField>
                </div>
                <FormField label={t('accounting.inv_f_qty')}>
                  <input inputMode="decimal" value={l.qty} onChange={(e) => setLine(i, 'qty', e.target.value)} style={ui.input} />
                </FormField>
                <FormField label={t('accounting.inv_f_unit_price')}>
                  <input inputMode="decimal" value={l.unitPrice} onChange={(e) => setLine(i, 'unitPrice', e.target.value)} style={ui.input} />
                </FormField>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' }}>
                  <span style={{ fontSize: 'var(--fs-sm)', color: 'var(--fg-muted)' }}>{t('accounting.inv_f_line_total')}</span>
                  <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{money(lineTotal(l))}</strong>
                  {v.lines.length > 1 && (
                    <Button variant="ghost" onClick={() => setV((x) => ({ ...x, lines: x.lines.filter((_, n) => n !== i) }))} aria-label={`${t('accounting.inv_f_remove_line')} ${i + 1}`}>
                      {t('accounting.inv_f_remove_line')}
                    </Button>
                  )}
                </div>
              </div>
            ))}
            {err('lines') && (
              <div role="alert" style={ui.errorText}>
                {err('lines')}
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--sp-3)', flexWrap: 'wrap', alignItems: 'center' }}>
              <Button variant="ghost" onClick={() => setV((x) => ({ ...x, lines: [...x.lines, emptyLine()] }))} disabled={v.lines.length >= MAX_LINES}>
                + {t('accounting.inv_f_add_line')}
              </Button>
              <span>
                {t('accounting.inv_f_total')}: <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{money(linesTotal(v.lines))}</strong>
              </span>
            </div>
          </fieldset>
        )}

        {error && (
          <div role="alert" style={{ padding: 'var(--sp-3)', border: '1.5px dashed var(--pink)', borderRadius: 'var(--radius-md)' }}>
            <span aria-hidden="true">! </span>
            {error}
          </div>
        )}
        <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t('accounting.cancel')}
          </Button>
          {editing ? (
            <Button type="submit" loading={busy} disabled={unchanged}>
              {busy ? t('accounting.saving') : t('accounting.save')}
            </Button>
          ) : (
            <>
              <Button variant="ghost" type="submit" disabled={busy}>
                {t('accounting.inv_f_create_draft')}
              </Button>
              <Button onClick={submit('sent')} loading={busy}>
                {t('accounting.inv_f_create_sent')}
              </Button>
            </>
          )}
        </div>
      </form>
    </Modal>
  )
}
