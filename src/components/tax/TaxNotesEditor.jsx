// src/components/tax/TaxNotesEditor.jsx (Phase 16, ONCE)
// The notes of one report: a large text box, or plain text for people who may only read.
//   <TaxNotesEditor value={notes} onChange={(text) => ...} readOnly={false} />
import React from 'react'
import { useI18n } from '../../i18n'
import FormField from '../shared/FormField'
import { ui } from '../../styles/ui'

export const MAX_NOTES = 50000 // the server's limit

export default function TaxNotesEditor({ value = '', onChange, readOnly = false }) {
  const { t } = useI18n()

  if (readOnly)
    return (
      <section style={ui.card}>
        <h2 style={{ ...ui.subheading, marginBottom: 'var(--sp-2)' }}>{t('tax.notes')}</h2>
        <p style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{value || t('tax.notes_empty')}</p>
      </section>
    )

  return (
    <div>
      <FormField label={t('tax.notes')} hint={t('tax.notes_hint')}>
        <textarea value={value} onChange={(e) => onChange?.(e.target.value)} rows={16} maxLength={MAX_NOTES} style={{ ...ui.input, resize: 'vertical', lineHeight: 1.6 }} />
      </FormField>
      <div style={{ ...ui.muted, textAlign: 'end' }}>{t('tax.notes_count', { count: value.length, max: MAX_NOTES })}</div>
    </div>
  )
}
