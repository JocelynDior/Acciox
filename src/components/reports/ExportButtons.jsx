// src/components/reports/ExportButtons.jsx (Phase 15, ONCE)
// CSV, Excel and print (the print window can save a PDF).
//   <ExportButtons report={report} companyName="..." />
import React from 'react'
import { toast } from 'react-hot-toast'
import writeXlsxFile from 'write-excel-file'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import { csvCell } from '../AuditLog'

// text and numbers, one list used by all three exports
export function reportRows(t, report, companyName) {
  const data = report.data ?? {}
  return [
    [report.title],
    [companyName || ''],
    [data.currency || ''],
    [],
    ...(data.summary ?? []).map((s) => [t(`reports.${s.key}`), Number(s.value) || 0]),
    [],
    ...(data.rows ?? []).map((r) => [String(r.label), Number(r.value) || 0]),
    ...(report.summaryText ? [[], [report.summaryText]] : []),
  ]
}

const fileName = (report, ext) => `acciox-${report.type}-${report.period?.from}-${report.period?.to}.${ext}`
const escapeHtml = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

export default function ExportButtons({ report, companyName }) {
  const { t } = useI18n()
  const rows = () => reportRows(t, report, companyName)

  const csv = () => {
    // numbers stay plain so a negative amount is not treated as a formula
    const text = rows().map((r) => r.map((v) => (typeof v === 'number' ? String(v) : csvCell(v))).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = fileName(report, 'csv')
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const excel = async () => {
    try {
      const cells = rows().map((r) => r.map((v) => ({ value: v, type: typeof v === 'number' ? Number : String })))
      await writeXlsxFile(cells, { fileName: fileName(report, 'xlsx'), columns: [{ width: 40 }, { width: 18 }] })
    } catch {
      toast.error(t('common.something_went_wrong'))
    }
  }

  const print = () => {
    const w = window.open('', '_blank')
    if (!w) return toast.error(t('reports.popup_blocked'))
    const body = rows()
      .map((r) => `<tr>${(r.length ? r : ['\u00a0']).map((v) => `<td${r.length === 1 ? ' colspan="2"' : ''}>${escapeHtml(v)}</td>`).join('')}</tr>`)
      .join('')
    w.document.write(`<!doctype html><meta charset="utf-8"><title>${escapeHtml(report.title)}</title><style>body{font-family:system-ui,sans-serif;padding:2rem}table{width:100%;border-collapse:collapse}td{padding:.3rem 0;border-bottom:1px solid #ddd;white-space:pre-wrap}td+td{text-align:right}</style><table>${body}</table>`)
    w.document.close()
    w.focus()
    w.print()
  }

  return (
    <>
      <Button variant="ghost" onClick={csv}>{t('reports.csv')}</Button>
      <Button variant="ghost" onClick={excel}>{t('reports.excel')}</Button>
      <Button variant="ghost" onClick={print}>{t('reports.print')}</Button>
    </>
  )
}
