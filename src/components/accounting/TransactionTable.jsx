// src/components/accounting/TransactionTable.jsx (Phase 14, ONCE)
// The list of a company's transactions: a table on wide screens, one card per transaction on phones.
//   <TransactionTable transactions={rows} accounts={accounts} onEdit={fn} onDelete={fn} readOnly={false} busyId={id} />
// transactions  rows as the API sends them: { id, date, description, amount, currency, account_id, category, foreign_country, status, source }
// accounts      [{ id, code, name }]   used to show the account name
// Money in and money out are told apart by a sign and a word ("+" / "-" and "Money in" / "Money out"), never by colour alone.
// A draft transaction and a transaction taxed in another country each carry a word and a mark.
import React from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'

const CSS = `
.acc-tx { width: 100%; border-collapse: collapse; }
.acc-tx th { text-align: start; padding: var(--sp-2) var(--sp-3); color: var(--fg-muted); font-size: var(--fs-sm); font-weight: 600; border-bottom: 1px solid var(--border-strong); white-space: nowrap; }
.acc-tx td { padding: var(--sp-3); border-bottom: 1px solid var(--border); vertical-align: top; overflow-wrap: anywhere; }
.acc-tx .acc-num { text-align: end; white-space: nowrap; font-variant-numeric: tabular-nums; }
.acc-tx .acc-tag { display: inline-block; margin-inline-end: var(--sp-1); padding: 0 var(--sp-2); border-radius: var(--radius-md); font-size: var(--fs-xs); border: 1px solid var(--border-strong); color: var(--fg-muted); white-space: nowrap; }
.acc-tx .acc-tag-draft { border-style: dashed; }
.acc-tx .acc-tag-foreign { border-color: var(--purple); color: var(--fg); }
.acc-tx .acc-actions { display: flex; gap: var(--sp-1); flex-wrap: wrap; justify-content: flex-end; }
@media (max-width: 48rem) {
  .acc-tx thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .acc-tx, .acc-tx tbody, .acc-tx tr, .acc-tx td { display: block; }
  .acc-tx tr { margin-bottom: var(--sp-3); padding: var(--sp-2) var(--sp-3); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); }
  .acc-tx td { display: flex; gap: var(--sp-3); justify-content: space-between; padding: var(--sp-2) 0; border-bottom: none; text-align: end; }
  .acc-tx td::before { content: attr(data-label); flex: 0 0 auto; color: var(--fg-muted); font-size: var(--fs-sm); text-align: start; }
  .acc-tx .acc-actions { justify-content: flex-end; }
}
`

// "R 1,234.50" for the person's language; a currency the browser does not know is written after the number
export function formatMoney(lang, amount, currency) {
  const n = Math.abs(Number(amount) || 0)
  try {
    return new Intl.NumberFormat(lang, { style: 'currency', currency: currency || 'USD' }).format(n)
  } catch {
    return `${new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)} ${currency ?? ''}`.trim()
  }
}

const shortDate = (lang, value) => {
  const d = value ? new Date(`${value}T00:00:00`) : null
  return d && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(d) : String(value ?? '')
}

export default function TransactionTable({ transactions = [], accounts = [], onEdit, onDelete, readOnly = false, busyId = null }) {
  const { t, lang } = useI18n()
  const byId = new Map(accounts.map((a) => [a.id, a]))

  const accountName = (id) => {
    const a = id ? byId.get(id) : null
    return a ? `${a.code ? `${a.code} ` : ''}${a.name}` : t('accounting.tx_no_account')
  }
  const sourceName = (source) => {
    const key = `accounting.tx_source_${source}`
    const known = t(key)
    return known !== key ? known : t('accounting.tx_source_other', { source: String(source ?? '') })
  }

  return (
    <div style={{ width: '100%' }}>
      <style>{CSS}</style>
      <table className="acc-tx">
        <caption style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{t('accounting.tx_title')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('accounting.tx_col_date')}</th>
            <th scope="col">{t('accounting.tx_col_description')}</th>
            <th scope="col" className="acc-num">
              {t('accounting.tx_col_amount')}
            </th>
            <th scope="col">{t('accounting.tx_col_account')}</th>
            <th scope="col">{t('accounting.tx_col_category')}</th>
            <th scope="col">{t('accounting.tx_col_source')}</th>
            {!readOnly && <th scope="col">{t('accounting.tx_col_actions')}</th>}
          </tr>
        </thead>
        <tbody>
          {transactions.map((tx) => {
            const money = Number(tx.amount) >= 0
            return (
              <tr key={tx.id}>
                <td data-label={t('accounting.tx_col_date')}>{shortDate(lang, tx.date)}</td>
                <td data-label={t('accounting.tx_col_description')}>
                  <span>{tx.description}</span>
                  {(tx.status === 'draft' || tx.foreign_country) && (
                    <div style={{ marginTop: 'var(--sp-1)' }}>
                      {tx.status === 'draft' && (
                        <span className="acc-tag acc-tag-draft">
                          <span aria-hidden="true">○ </span>
                          {t('accounting.tx_status_draft')}
                        </span>
                      )}
                      {tx.foreign_country && (
                        <span className="acc-tag acc-tag-foreign">
                          <span aria-hidden="true">◇ </span>
                          {t('accounting.tx_foreign_badge', { country: tx.foreign_country })}
                        </span>
                      )}
                    </div>
                  )}
                </td>
                <td className="acc-num" data-label={t('accounting.tx_col_amount')}>
                  <span aria-hidden="true">{money ? '+' : '−'} </span>
                  <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{money ? t('accounting.money_in') : t('accounting.money_out')} </span>
                  {formatMoney(lang, tx.amount, tx.currency)}
                </td>
                <td data-label={t('accounting.tx_col_account')} style={tx.account_id ? undefined : { color: 'var(--fg-subtle)' }}>
                  {accountName(tx.account_id)}
                </td>
                <td data-label={t('accounting.tx_col_category')} style={tx.category ? undefined : { color: 'var(--fg-subtle)' }}>
                  {tx.category || t('accounting.tx_no_category')}
                </td>
                <td data-label={t('accounting.tx_col_source')}>{sourceName(tx.source)}</td>
                {!readOnly && (
                  <td data-label={t('accounting.tx_col_actions')}>
                    <div className="acc-actions">
                      <Button variant="ghost" onClick={() => onEdit?.(tx)} disabled={busyId === tx.id} aria-label={`${t('accounting.edit')}: ${tx.description}`}>
                        {t('accounting.edit')}
                      </Button>
                      <Button variant="danger" onClick={() => onDelete?.(tx)} disabled={busyId === tx.id} loading={busyId === tx.id} aria-label={`${t('accounting.delete')}: ${tx.description}`}>
                        {t('accounting.delete')}
                      </Button>
                    </div>
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
