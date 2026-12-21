// src/components/accounting/TransactionForm.jsx (Phase 14, ONCE)
// A dialog to add or edit one transaction.
//   <TransactionForm key={tx?.id ?? 'new'} open transaction={tx|null} accounts={accounts} defaultCurrency="ZAR"
//                    busy={saving} error={message} onSave={(payload) => ...} onClose={fn} />
// Give it a new `key` each time it opens, so the fields start fresh.
// onSave gets what the API wants: a NEW transaction sends every field; an EDIT sends only the fields that changed.
// Pressing Save with a problem shows what to fix and sends nothing. When editing, Save stays off until something changed.
// Amount: money in is positive, money out is negative. The "taxed in another country" field is only for the odd transaction
// that is taxed abroad: leave it empty for everything else.
import React, { useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import Modal from '../shared/Modal'
import { ui } from '../../styles/ui'

const today = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// "1,234.56", "1.234,56", "1 234,56", "-250", "250-" and "(250)" are all understood; anything else is NaN.
// A single comma followed by one or two digits is a decimal mark ("12,5"); with three digits it is a thousands mark ("1,234").
export function parseAmount(text) {
  let s = String(text ?? '').trim().replace(/\s/g, '')
  if (!s) return NaN
  let negative = false
  if (/^\(.*\)$/.test(s)) {
    negative = true
    s = s.slice(1, -1)
  }
  if (s.endsWith('-')) {
    negative = true
    s = s.slice(0, -1)
  }
  if (s.startsWith('-')) {
    negative = !negative
    s = s.slice(1)
  } else if (s.startsWith('+')) s = s.slice(1)
  if (!/^[\d.,]+$/.test(s)) return NaN
  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  if (lastDot >= 0 && lastComma >= 0) {
    const decimal = lastDot > lastComma ? '.' : ','
    const thousands = decimal === '.' ? ',' : '.'
    const [whole, fraction = ''] = s.split(decimal)
    if (s.split(decimal).length > 2 || !new RegExp(`^\\d{1,3}(?:\\${thousands}\\d{3})+$`).test(whole)) return NaN
    s = `${whole.split(thousands).join('')}.${fraction}`
  } else if (lastComma >= 0) {
    // one comma followed by 1-2 digits is a decimal mark; otherwise a thousands mark
    s = /,\d{1,2}$/.test(s) && s.indexOf(',') === lastComma ? s.replace(',', '.') : s.split(',').join('')
  }
  if (s.split('.').length > 2) s = s.split('.').join('') // 1.234.567
  if (!/^\d*\.?\d*$/.test(s) || s === '' || s === '.') return NaN
  const n = Number(s)
  return negative ? -n : n
}

const realDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v)

const initialValues = (tx) => ({
  date: tx?.date ?? today(),
  description: tx?.description ?? '',
  amount: tx ? String(tx.amount) : '',
  currency: tx?.currency ?? '',
  accountId: tx?.account_id ?? '',
  category: tx?.category ?? '',
  foreign_country: tx?.foreign_country ?? '',
  status: tx?.status ?? 'posted',
})

// the problems with the values, as keys for the words (none = valid)
export function validate(values) {
  const errors = {}
  if (!realDate(values.date)) errors.date = 'tx_err_date'
  if (!values.description.trim()) errors.description = 'tx_err_description'
  const amount = parseAmount(values.amount)
  if (!Number.isFinite(amount) || amount === 0) errors.amount = 'tx_err_amount'
  if (values.currency.trim() && !/^[A-Za-z]{3}$/.test(values.currency.trim())) errors.currency = 'tx_err_currency'
  if (values.foreign_country.trim() && !/^[A-Za-z]{2}$/.test(values.foreign_country.trim())) errors.foreign_country = 'tx_err_country'
  return errors
}

// what the API wants. For an edit (original given) only the changed fields; null when nothing changed.
export function buildPayload(values, original = null) {
  const full = {
    date: values.date,
    description: values.description.trim(),
    amount: parseAmount(values.amount),
    accountId: values.accountId || null,
    category: values.category.trim() || null,
    foreign_country: values.foreign_country.trim().toUpperCase() || null,
    status: values.status,
  }
  const currency = values.currency.trim().toUpperCase()
  if (!original) return { ...full, ...(currency ? { currency } : {}) }

  const before = {
    date: original.date,
    description: original.description,
    amount: Number(original.amount),
    accountId: original.account_id ?? null,
    category: original.category ?? null,
    foreign_country: original.foreign_country ?? null,
    status: original.status,
    currency: original.currency ?? '',
  }
  const after = { ...full, currency: currency || before.currency }
  const changes = {}
  for (const key of Object.keys(after)) if (after[key] !== before[key]) changes[key] = after[key]
  return Object.keys(changes).length ? changes : null
}

export default function TransactionForm({ open = true, transaction = null, accounts = [], defaultCurrency = '', busy = false, error = null, onSave, onClose }) {
  const { t } = useI18n()
  const [values, setValues] = useState(() => initialValues(transaction))
  const [touched, setTouched] = useState(false)
  const editing = Boolean(transaction)

  const errors = useMemo(() => validate(values), [values])
  const payload = useMemo(() => (Object.keys(errors).length ? null : buildPayload(values, transaction)), [errors, values, transaction])
  const unchanged = editing && Object.keys(errors).length === 0 && payload === null
  const canSave = payload !== null && !busy
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }))
  const sortedAccounts = useMemo(() => [...accounts].sort((a, b) => String(a.code ?? '').localeCompare(String(b.code ?? ''), undefined, { numeric: true })), [accounts])
  const shown = (key) => (touched && errors[key] ? t(`accounting.${errors[key]}`) : undefined)

  const submit = (e) => {
    e.preventDefault()
    setTouched(true)
    if (canSave) onSave?.(payload)
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? t('accounting.tx_form_edit') : t('accounting.tx_form_add')} dismissable={!busy}>
      <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
        <FormField label={t('accounting.tx_f_date')} error={shown('date')} required>
          <input type="date" value={values.date} onChange={set('date')} style={ui.input} />
        </FormField>
        <FormField label={t('accounting.tx_f_description')} error={shown('description')} required>
          <input type="text" value={values.description} onChange={set('description')} maxLength={500} style={ui.input} />
        </FormField>
        <FormField label={t('accounting.tx_f_amount')} error={shown('amount')} hint={t('accounting.tx_f_amount_hint')} required>
          <input type="text" inputMode="decimal" value={values.amount} onChange={set('amount')} style={ui.input} />
        </FormField>
        <FormField label={t('accounting.tx_f_currency')} error={shown('currency')} hint={t('accounting.tx_f_currency_hint')}>
          <input type="text" value={values.currency} onChange={set('currency')} maxLength={3} placeholder={defaultCurrency} autoCapitalize="characters" style={ui.input} />
        </FormField>
        <FormField label={t('accounting.tx_f_account')}>
          <select value={values.accountId} onChange={set('accountId')} style={ui.input}>
            <option value="">{t('accounting.tx_f_account_none')}</option>
            {sortedAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.code ? `${a.code} ` : ''}
                {a.name}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label={t('accounting.tx_f_category')} hint={t('accounting.tx_f_category_hint')}>
          <input type="text" value={values.category} onChange={set('category')} maxLength={120} style={ui.input} />
        </FormField>
        <FormField label={t('accounting.tx_f_foreign')} error={shown('foreign_country')} hint={t('accounting.tx_f_foreign_hint')}>
          <input type="text" value={values.foreign_country} onChange={set('foreign_country')} maxLength={2} autoCapitalize="characters" style={ui.input} />
        </FormField>
        <FormField label={t('accounting.tx_f_status')}>
          <select value={values.status} onChange={set('status')} style={ui.input}>
            <option value="posted">{t('accounting.tx_status_posted')}</option>
            <option value="draft">{t('accounting.tx_status_draft')}</option>
          </select>
        </FormField>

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
          <Button type="submit" loading={busy} disabled={unchanged}>
            {busy ? t('accounting.saving') : t('accounting.save')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
