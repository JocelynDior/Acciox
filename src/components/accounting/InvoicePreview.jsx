// src/components/accounting/InvoicePreview.jsx (Phase 14, ONCE)
// A dialog that shows one invoice as a document, with a Print button.
//   <InvoicePreview open invoice={inv|null} company={{ name, logo_url }} currency="ZAR" onClose={fn} />
// Invoices keep only a total (no lines), so the document shows the total and says so.
import React from 'react'
import { createPortal } from 'react-dom'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import Modal from '../shared/Modal'
import { formatMoney } from './TransactionTable'

// On paper only the invoice is printed, in black on white whatever the theme
const CSS = `
.inv-print { display: none; }
@media print {
  body { background: #fff !important; }
  body > :not(.inv-print) { display: none !important; }
  .inv-print { display: block; color: #000; background: #fff; padding: 1.5cm; }
}
`

const shortDate = (lang, value) => {
  const d = value ? new Date(`${value}T00:00:00`) : null
  return d && !Number.isNaN(d.getTime()) ? new Intl.DateTimeFormat(lang, { dateStyle: 'medium' }).format(d) : String(value ?? '')
}

function Document({ invoice, company, currency }) {
  const { t, lang } = useI18n()
  const row = { display: 'flex', justifyContent: 'space-between', gap: 'var(--sp-3)', flexWrap: 'wrap' }
  const facts = [
    [t('accounting.inv_doc_number'), invoice.number],
    [t('accounting.inv_doc_issued'), shortDate(lang, invoice.issue_date)],
    [t('accounting.inv_doc_due'), shortDate(lang, invoice.due_date)],
  ]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)', overflowWrap: 'anywhere' }}>
      <div style={{ ...row, alignItems: 'center' }}>
        <strong style={{ fontSize: 'var(--fs-lg)' }}>
          {t('accounting.inv_doc_title')}
          {invoice.status === 'draft' && ` (${t('accounting.inv_doc_draft')})`}
        </strong>
        {company?.logo_url && <img src={company.logo_url} alt="" style={{ maxHeight: '3.5rem', maxWidth: '10rem' }} />}
      </div>
      <div style={row}>
        <div>
          <div>{t('accounting.inv_doc_from')}</div>
          <strong>{company?.name}</strong>
        </div>
        <div>
          <div>{t('accounting.inv_doc_bill_to')}</div>
          <strong>{invoice.customer}</strong>
        </div>
      </div>
      <dl style={{ margin: 0 }}>
        {facts.map(([label, value]) => (
          <div key={label} style={row}>
            <dt>{label}</dt>
            <dd style={{ margin: 0 }}>{value}</dd>
          </div>
        ))}
      </dl>
      <p style={{ margin: 0 }}>{t('accounting.inv_doc_no_lines')}</p>
      <div style={{ ...row, borderTop: '2px solid currentColor', paddingTop: 'var(--sp-3)', fontSize: 'var(--fs-lg)' }}>
        <strong>{t('accounting.inv_doc_total')}</strong>
        <strong>{formatMoney(lang, invoice.total, currency)}</strong>
      </div>
    </div>
  )
}

export default function InvoicePreview({ open = true, invoice = null, company = null, currency = 'ZAR', onClose }) {
  const { t } = useI18n()
  if (!open || !invoice) return null
  return (
    <>
      <style>{CSS}</style>
      <Modal open onClose={onClose} title={t('accounting.inv_preview')} maxWidth="40rem">
        <Document invoice={invoice} company={company} currency={currency} />
        <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: 'var(--sp-4)' }}>
          <Button variant="ghost" onClick={onClose}>
            {t('accounting.close')}
          </Button>
          <Button onClick={() => window.print()}>{t('accounting.inv_doc_print')}</Button>
        </div>
      </Modal>
      {createPortal(
        <div className="inv-print">
          <Document invoice={invoice} company={company} currency={currency} />
        </div>,
        document.body,
      )}
    </>
  )
}
