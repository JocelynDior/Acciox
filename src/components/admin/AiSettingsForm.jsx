// src/components/admin/AiSettingsForm.jsx (Phase 10, ONCE)
// The AI settings an admin can change: provider, model name and the two confidence limits.
//   <AiSettingsForm />        (no props: it loads and saves by itself)
// GET and PUT /api/admin/ai-settings -> { provider, model, minConfidenceForBatch, lowConfidenceBelow }
// API keys are never shown or stored here. They stay in the Render settings.
import React, { useEffect, useState } from 'react'
import { apiFetch } from '../../api/apiClient'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import Skeleton from '../shared/Skeleton'
import { ui } from '../../styles/ui'

const PROVIDERS = [
  { value: 'gemini', label: 'admin.ai_provider_gemini' },
  { value: 'openai_compatible', label: 'admin.ai_provider_openai' },
]

const toForm = (s) => ({
  provider: s?.provider ?? 'gemini',
  model: s?.model ?? '',
  minConfidenceForBatch: String(s?.minConfidenceForBatch ?? ''),
  lowConfidenceBelow: String(s?.lowConfidenceBelow ?? ''),
})

const isPercent = (text) => /^\d{1,3}$/.test(text.trim()) && Number(text) >= 0 && Number(text) <= 100

export default function AiSettingsForm() {
  const { t } = useI18n()
  const { data, loading, error, reload } = useApiData('/api/admin/ai-settings')
  const [baseline, setBaseline] = useState(null) // the last saved copy, as form text
  const [form, setForm] = useState(toForm(null))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState('')
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!data) return
    const next = toForm(data)
    setBaseline(next)
    setForm(next)
  }, [data])

  const dirty = baseline !== null && JSON.stringify(form) !== JSON.stringify(baseline)
  const set = (field) => (e) => {
    setSaved(false)
    setForm((f) => ({ ...f, [field]: e.target.value }))
  }

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!form.model.trim()) next.model = t('admin.ai_model_required')
    if (!isPercent(form.minConfidenceForBatch)) next.minConfidenceForBatch = t('admin.ai_range_error')
    if (!isPercent(form.lowConfidenceBelow)) next.lowConfidenceBelow = t('admin.ai_range_error')
    if (!next.minConfidenceForBatch && !next.lowConfidenceBelow && Number(form.lowConfidenceBelow) > Number(form.minConfidenceForBatch)) {
      next.lowConfidenceBelow = t('admin.ai_order_error')
    }
    setErrors(next)
    if (Object.keys(next).length) return

    setSaving(true)
    setFailure('')
    setSaved(false)
    try {
      const result = await apiFetch('/api/admin/ai-settings', {
        method: 'PUT',
        body: {
          provider: form.provider,
          model: form.model.trim(),
          minConfidenceForBatch: Number(form.minConfidenceForBatch),
          lowConfidenceBelow: Number(form.lowConfidenceBelow),
        },
      })
      const next2 = toForm(result)
      setBaseline(next2)
      setForm(next2)
      setSaved(true)
    } catch (err) {
      setFailure(err.message || t('admin.action_failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading && !data) return <Skeleton lines={4} />
  if (error && !data) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', alignItems: 'flex-start' }}>
        <div role="alert" style={ui.errorText}>
          {error}
        </div>
        <Button variant="ghost" onClick={reload}>
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
      <FormField label={t('admin.ai_provider')}>
        <select value={form.provider} onChange={set('provider')} disabled={saving} style={ui.input}>
          {PROVIDERS.map((p) => (
            <option key={p.value} value={p.value}>
              {t(p.label)}
            </option>
          ))}
        </select>
      </FormField>

      <FormField label={t('admin.ai_model')} required hint={t('admin.ai_model_hint')} error={errors.model}>
        <input type="text" value={form.model} onChange={set('model')} maxLength={100} autoComplete="off" disabled={saving} style={ui.input} />
      </FormField>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(16rem, 1fr))', gap: 'var(--sp-4)' }}>
        <FormField label={t('admin.ai_min_batch')} required hint={t('admin.ai_min_batch_hint')} error={errors.minConfidenceForBatch}>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            step={1}
            value={form.minConfidenceForBatch}
            onChange={set('minConfidenceForBatch')}
            disabled={saving}
            style={ui.input}
          />
        </FormField>
        <FormField label={t('admin.ai_low')} required hint={t('admin.ai_low_hint')} error={errors.lowConfidenceBelow}>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            step={1}
            value={form.lowConfidenceBelow}
            onChange={set('lowConfidenceBelow')}
            disabled={saving}
            style={ui.input}
          />
        </FormField>
      </div>

      <p style={{ ...ui.muted, margin: 0 }}>{t('admin.ai_keys_note')}</p>

      {failure && (
        <div role="alert" style={ui.errorText}>
          {failure}
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
        <Button type="submit" loading={saving} disabled={!dirty}>
          {t('common.save')}
        </Button>
        <span aria-live="polite" style={ui.muted}>
          {saved ? t('admin.ai_saved') : ''}
        </span>
      </div>
    </form>
  )
}
