// src/components/spreadsheet/ImportExportBar.jsx (Phase 18, ONCE)
// CSV and Excel in and out. Exports carry the results of formulas. Import replaces the cells of the open sheet.
import React, { useRef } from 'react'
import { toast } from 'react-hot-toast'
import Papa from 'papaparse'
import readXlsxFile from 'read-excel-file'
import writeXlsxFile from 'write-excel-file'
import { useT } from '../../i18n'
import Button from '../shared/Button'
import { csvCell } from '../AuditLog'
import { MAX_COLS, MAX_ROWS, cellName, parseRef, toCell } from './formulaEngine'
import { ui } from '../../styles/ui'

// the used part of the sheet, as rows of cell names
function usedRefs(cells) {
  const used = Object.keys(cells).filter((ref) => cells[ref].v !== null || cells[ref].f).map(parseRef)
  const rows = Math.max(0, ...used.map((p) => p.row + 1))
  const cols = Math.max(0, ...used.map((p) => p.col + 1))
  return Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => cellName(c, r)))
}

const safeName = (title) => title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'sheet'

export default function ImportExportBar({ title, data, values, onImport }) {
  const t = useT()
  const file = useRef(null)

  const csv = () => {
    const text = usedRefs(data.cells)
      .map((row) => row.map((ref) => (typeof values[ref] === 'number' ? String(values[ref]) : csvCell(values[ref] ?? ''))).join(','))
      .join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${safeName(title)}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const excel = async () => {
    const formats = { number: '#,##0.##', money: '#,##0.00', percent: '0.00%' }
    const rows = usedRefs(data.cells).map((row) =>
      row.map((ref) => {
        const value = values[ref]
        if (value === null || value === undefined || value === '') return null
        const type = typeof value === 'number' ? Number : typeof value === 'boolean' ? Boolean : String
        const fmt = data.cells[ref]?.fmt
        return { value, type, ...(type === Number && formats[fmt] ? { format: formats[fmt] } : null), ...(data.cells[ref]?.b ? { fontWeight: 'bold' } : null) }
      }),
    )
    try {
      await writeXlsxFile(rows, { fileName: `${safeName(title)}.xlsx` })
    } catch {
      toast.error(t('common.something_went_wrong'))
    }
  }

  const read = async (picked) => {
    try {
      let rows
      if (/\.xlsx$/i.test(picked.name)) rows = await readXlsxFile(picked)
      else {
        const parsed = Papa.parse((await picked.text()).replace(/^\uFEFF/, ''), { skipEmptyLines: false })
        rows = parsed.data
      }
      const cells = {}
      rows.slice(0, MAX_ROWS).forEach((row, r) =>
        row.slice(0, MAX_COLS).forEach((value, c) => {
          if (value === null || value === '') return
          const text = value instanceof Date ? value.toISOString().slice(0, 10) : String(value)
          cells[cellName(c, r)] = toCell(text)
        }),
      )
      if (rows.length > MAX_ROWS || rows.some((row) => row.length > MAX_COLS)) toast(t('spreadsheet.truncated'))
      onImport({
        cells,
        rows: Math.min(MAX_ROWS, Math.max(data.rows, rows.length)),
        cols: Math.min(MAX_COLS, rows.reduce((n, row) => Math.max(n, row.length), data.cols)),
      })
    } catch {
      toast.error(t('spreadsheet.import_failed'))
    }
  }

  return (
    <div style={{ ...ui.row, flexWrap: 'wrap' }}>
      <input
        ref={file}
        type="file"
        accept=".csv,.xlsx"
        hidden
        onChange={(e) => {
          const picked = e.target.files?.[0]
          e.target.value = ''
          if (picked) read(picked)
        }}
      />
      <Button variant="ghost" onClick={() => file.current.click()}>{t('spreadsheet.import')}</Button>
      <Button variant="ghost" onClick={csv}>{t('spreadsheet.export_csv')}</Button>
      <Button variant="ghost" onClick={excel}>{t('spreadsheet.export_excel')}</Button>
    </div>
  )
}
