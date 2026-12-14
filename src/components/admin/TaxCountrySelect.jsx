// src/components/admin/TaxCountrySelect.jsx (Phase 10, ONCE)
// Pick the country whose tax rules a company follows, and see which active tax report applies this year.
//   <TaxCountrySelect value="ZA" onChange={(code) => setCountry(code)} disabled={false} />
// value is a 2-letter code, or '' for none. It passes id and aria-* props on, so it works inside <FormField>.
// The tax report lookup (GET /api/tax-reports?country=&year=&status=active) arrives in Phase 16.
// Until then the call fails and the line simply says there is no report yet, which is expected.
import React, { useEffect, useState } from 'react'
import { apiFetch } from '../../api/apiClient'
import { useI18n } from '../../i18n'
import CountryInput from '../shared/CountryInput'
import { ui } from '../../styles/ui'

export default function TaxCountrySelect({ value = '', onChange, disabled = false, ...rest }) {
  const { t } = useI18n()
  const year = new Date().getFullYear()
  const [report, setReport] = useState(null) // null = no report (or not looked up yet), otherwise the active report
  const [looking, setLooking] = useState(false)

  useEffect(() => {
    if (!value) {
      setReport(null)
      setLooking(false)
      return undefined
    }
    let cancelled = false
    setLooking(true)
    apiFetch(`/api/tax-reports?country=${encodeURIComponent(value)}&year=${year}&status=active`)
      .then((data) => {
        if (cancelled) return
        const list = Array.isArray(data) ? data : data?.reports ?? []
        setReport(list[0] ?? null)
      })
      .catch(() => {
        if (!cancelled) setReport(null) // the route does not exist before Phase 16
      })
      .finally(() => {
        if (!cancelled) setLooking(false)
      })
    return () => {
      cancelled = true
    }
  }, [value, year])

  const reportYear = report?.tax_year ?? report?.taxYear ?? year
  let status = t('admin.tax_hint')
  if (value && !looking) {
    status = report ? t('admin.tax_report_applies', { title: `${report.title} (${reportYear})` }) : t('admin.tax_report_none')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
      <CountryInput {...rest} value={value || ''} onChange={onChange} disabled={disabled} placeholder={t('admin.tax_placeholder')} />
      <div aria-live="polite" style={ui.muted}>
        {status}
      </div>
    </div>
  )
}
