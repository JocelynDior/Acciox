// src/components/admin/CompanyForm.jsx (Phase 10, ONCE)
// The details of one company: name, industry, description, owner, currency and tax country.
//   <CompanyForm company={company} onSubmit={async (values) => { await save(values) }} submitLabel="Save" onCancel={fn} />
// Leave company out to make a new one. onSubmit gets
//   { name, industry, description, owner_name, currency, tax_country }
// (the same field names the server uses) and may throw: the message is shown under the form.
// For an existing company the Save button stays off until something changes. The logo and client access are
// separate boxes on the company page (LogoUpload, ClientAccessPicker) because they need the company to exist first.
import React, { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import TaxCountrySelect from './TaxCountrySelect'
import { ui } from '../../styles/ui'

const toValues = (company) => ({
  name: company?.name ?? '',
  industry: company?.industry ?? '',
  description: company?.description ?? '',
  owner_name: company?.owner_name ?? '',
  currency: company?.currency ?? '',
  tax_country: company?.tax_country ?? '',
})

const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(14rem, 1fr))', gap: 'var(--sp-4)' }

export default function CompanyForm({ company = null, onSubmit, submitLabel, onCancel }) {
  const { t } = useI18n()
  const startKey = JSON.stringify(toValues(company))
  const [values, setValues] = useState(() => toValues(company))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')

  // when the page loads a newer copy of the company (after a save), the form follows it
  useEffect(() => {
    setValues(toValues(company))
    setErrors({})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startKey])

  const dirty = JSON.stringify(values) !== startKey
  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!values.name.trim()) next.name = t('admin.name_required')
    if (!/^[A-Za-z]{3}$/.test(values.currency.trim())) next.currency = t('admin.currency_invalid')
    setErrors(next)
    if (Object.keys(next).length) return

    setSaving(true)
    setFailure('')
    try {
      await onSubmit?.({
        name: values.name.trim(),
        industry: values.industry.trim(),
        description: values.description.trim(),
        owner_name: values.owner_name.trim(),
        currency: values.currency.trim().toUpperCase(),
        tax_country: values.tax_country || '',
      })
    } catch (err) {
      setFailure(err.message || t('admin.action_failed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
      <FormField label={t('admin.field_name')} required error={errors.name}>
        <input type="text" value={values.name} onChange={set('name')} maxLength={120} autoComplete="organization" disabled={saving} style={ui.input} />
      </FormField>

      <div style={grid}>
        <FormField label={t('admin.field_industry')}>
          <input type="text" value={values.industry} onChange={set('industry')} maxLength={120} disabled={saving} style={ui.input} />
        </FormField>
        <FormField label={t('admin.field_owner')}>
          <input type="text" value={values.owner_name} onChange={set('owner_name')} maxLength={120} autoComplete="off" disabled={saving} style={ui.input} />
        </FormField>
      </div>

      <FormField label={t('admin.field_description')}>
        <textarea
          value={values.description}
          onChange={set('description')}
          maxLength={2000}
          rows={4}
          disabled={saving}
          style={{ ...ui.input, minHeight: '6rem', resize: 'vertical' }}
        />
      </FormField>

      <div style={grid}>
        <FormField label={t('admin.field_currency')} required hint={t('admin.currency_hint')} error={errors.currency}>
          <input
            type="text"
            value={values.currency}
            onChange={(e) => setValues((v) => ({ ...v, currency: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') }))}
            maxLength={3}
            autoCapitalize="characters"
            autoComplete="off"
            disabled={saving}
            style={ui.input}
          />
        </FormField>
        <FormField label={t('admin.field_tax_country')}>
          <TaxCountrySelect value={values.tax_country} onChange={(code) => setValues((v) => ({ ...v, tax_country: code }))} disabled={saving} />
        </FormField>
      </div>

      {failure && (
        <div role="alert" style={ui.errorText}>
          {failure}
        </div>
      )}

      <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
        <Button type="submit" loading={saving} disabled={Boolean(company) && !dirty}>
          {submitLabel || t('common.save')}
        </Button>
        {onCancel && (
          <Button variant="ghost" disabled={saving} onClick={onCancel}>
            {t('common.cancel')}
          </Button>
        )}
      </div>
    </form>
  )
}
