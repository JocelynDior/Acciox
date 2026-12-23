// src/components/spreadsheet/SheetToolbar.jsx (Phase 18, ONCE)
// Bold and number format act on the selected cell. Rows and columns are added at the end.
import React from 'react'
import { useT } from '../../i18n'
import Button from '../shared/Button'
import { MAX_COLS, MAX_ROWS } from './formulaEngine'
import { ui } from '../../styles/ui'

export default function SheetToolbar({ cell, rows, cols, onStyle, onAddRow, onAddColumn }) {
  const t = useT()
  return (
    <div style={{ ...ui.row, flexWrap: 'wrap' }}>
      <Button variant="ghost" aria-pressed={Boolean(cell?.b)} onClick={() => onStyle({ b: !cell?.b })} style={{ fontWeight: 800, borderColor: cell?.b ? 'var(--purple)' : 'var(--border)' }}>
        {t('spreadsheet.bold')}
      </Button>
      <select value={cell?.fmt ?? ''} onChange={(e) => onStyle({ fmt: e.target.value || null })} aria-label={t('spreadsheet.format')} style={{ ...ui.input, width: 'auto' }}>
        <option value="">{t('spreadsheet.fmt_auto')}</option>
        {['number', 'money', 'percent'].map((f) => (
          <option key={f} value={f}>{t(`spreadsheet.fmt_${f}`)}</option>
        ))}
      </select>
      <Button variant="ghost" onClick={onAddRow} disabled={rows >= MAX_ROWS}>{t('spreadsheet.add_row')}</Button>
      <Button variant="ghost" onClick={onAddColumn} disabled={cols >= MAX_COLS}>{t('spreadsheet.add_col')}</Button>
    </div>
  )
}
