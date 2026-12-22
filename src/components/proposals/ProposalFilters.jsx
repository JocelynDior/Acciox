// src/components/proposals/ProposalFilters.jsx (Phase 13, ONCE)
// Company, type, status and confidence range.
//   <ProposalFilters value={filters} onChange={setFilters} companies={companies} />
import React from 'react'
import { useI18n } from '../../i18n'
import { PROPOSAL_KINDS } from '../../../shared/proposalKinds'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import { kindLabel, statusLabel } from './ProposalCard'
import { ui } from '../../styles/ui'

export const DEFAULT_FILTERS = { status: 'pending', companyId: '', kind: '', minConfidence: '', maxConfidence: '' }
const STATUSES = ['pending', 'applied', 'rejected', 'failed', 'all']

// the query string for GET /api/proposals
export function toQuery(filters, page = 0) {
  const q = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) if (value !== '') q.set(key, value)
  if (page > 0) q.set('page', String(page))
  return q.toString()
}

// whole numbers from 0 to 100, or empty
const percent = (value) => (value === '' ? '' : String(Math.min(100, Math.max(0, Math.round(Number(value) || 0)))))

export default function ProposalFilters({ value, onChange, companies = [] }) {
  const { t } = useI18n()
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value })
  const setPercent = (key) => (e) => onChange({ ...value, [key]: percent(e.target.value) })
  const changed = Object.keys(DEFAULT_FILTERS).some((k) => value[k] !== DEFAULT_FILTERS[k])

  return (
    <div style={{ display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(10rem, 1fr))', alignItems: 'end' }}>
      <FormField label={t('proposals.filter_company')}>
        <select value={value.companyId} onChange={set('companyId')} style={ui.input}>
          <option value="">{t('proposals.filter_all_companies')}</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </FormField>
      <FormField label={t('proposals.filter_kind')}>
        <select value={value.kind} onChange={set('kind')} style={ui.input}>
          <option value="">{t('proposals.filter_all_kinds')}</option>
          {Object.keys(PROPOSAL_KINDS).map((k) => (
            <option key={k} value={k}>{kindLabel(t, k)}</option>
          ))}
        </select>
      </FormField>
      <FormField label={t('proposals.filter_status')}>
        <select value={value.status} onChange={set('status')} style={ui.input}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s === 'all' ? t('common.all') : statusLabel(t, s)}</option>
          ))}
        </select>
      </FormField>
      <FormField label={t('proposals.filter_min')}>
        <input type="number" inputMode="numeric" min="0" max="100" value={value.minConfidence} onChange={setPercent('minConfidence')} style={ui.input} />
      </FormField>
      <FormField label={t('proposals.filter_max')}>
        <input type="number" inputMode="numeric" min="0" max="100" value={value.maxConfidence} onChange={setPercent('maxConfidence')} style={ui.input} />
      </FormField>
      {changed && (
        <div>
          <Button variant="ghost" onClick={() => onChange(DEFAULT_FILTERS)}>{t('proposals.filter_clear')}</Button>
        </div>
      )}
    </div>
  )
}
