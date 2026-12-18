// src/components/calculator/ResultTable.jsx (Phase 12, ONCE)
// The one results display every calculator uses, plus the two number helpers they share.
//
//   <ResultTable items={[{ label: 'Monthly payment', value: 4521.37, format: 'money', strong: true }]} />
//   <ResultTable caption="Payment schedule"
//                columns={[{ key: 'n', label: '#', format: 'int' }, { key: 'payment', label: 'Payment', format: 'money' }]}
//                rows={[{ n: 1, payment: 100 }, ...]} />
//   Both can be given together: the summary list first, then the table.
//
//   items    [{ label, value, format?, note?, strong? }]   a short list of answers. value null shows "-", with note under it.
//   columns  [{ key, label, format?: 'money' | 'int' | 'pct' | 'text' | (value) => string }]   numbers are right-aligned
//   rows     [{ [key]: value }]    long tables scroll inside the box and keep their header in view
//   format   'money' = 2 decimals with thousands separators   'int' = whole number   'pct' = 2 decimals + %   'text' = as is
//
// formatNumber(lang, value, kind) and parseNumber(text) are exported for the calculator forms.
import React from 'react'
import { useI18n } from '../../i18n'
import { ui } from '../../styles/ui'

export function formatNumber(lang, value, kind = 'money') {
  if (value === null || value === undefined || value === '' || (typeof value === 'number' && !Number.isFinite(value))) return '-'
  if (kind === 'text') return String(value)
  const n = Number(value)
  if (!Number.isFinite(n)) return String(value)
  const places = kind === 'int' ? 0 : 2
  const text = new Intl.NumberFormat(lang, { minimumFractionDigits: places, maximumFractionDigits: places }).format(n)
  return kind === 'pct' ? `${text}%` : text
}

// What a person typed -> a number, or null when it is empty or not a number.
//   "1,250.50" and "1 250.50" -> 1250.5     "1.250,50" -> 1250.5     "12,5" -> 12.5     "1,500" -> 1500
export function parseNumber(text) {
  if (typeof text === 'number') return Number.isFinite(text) ? text : null
  let s = String(text ?? '').replace(/[\s\u00a0\u202f]/g, '')
  if (!s || !/^[-+]?[\d.,]+$/.test(s)) return null
  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  if (lastDot !== -1 && lastComma !== -1) {
    // the separator that comes last is the decimal point
    const decimal = lastDot > lastComma ? '.' : ','
    const thousands = decimal === '.' ? ',' : '.'
    s = s.split(thousands).join('').replace(decimal, '.')
  } else if (lastComma !== -1) {
    const parts = s.split(',')
    const decimalComma = parts.length === 2 && parts[1].length > 0 && parts[1].length <= 2
    s = decimalComma ? `${parts[0]}.${parts[1]}` : parts.join('')
  } else if ((s.match(/\./g) ?? []).length > 1) {
    s = s.split('.').join('') // 1.250.000 -> thousands
  }
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

const numeric = (format) => format === 'money' || format === 'int' || format === 'pct'

export default function ResultTable({ items = [], columns = [], rows = [], caption, maxHeight = '24rem', style }) {
  const { lang } = useI18n()
  const show = (value, format) => (typeof format === 'function' ? format(value) : formatNumber(lang, value, format ?? 'money'))
  const hasItems = Array.isArray(items) && items.length > 0
  const hasTable = Array.isArray(columns) && columns.length > 0 && Array.isArray(rows) && rows.length > 0
  if (!hasItems && !hasTable) return null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', minWidth: 0, ...style }}>
      {hasItems && (
        <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))', gap: 'var(--sp-3)' }} aria-live="polite">
          {items.map((item, i) => (
            <div key={`${item.label}-${i}`} style={{ ...ui.card, padding: 'var(--sp-3)', minWidth: 0 }}>
              <dt style={{ color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)' }}>{item.label}</dt>
              <dd
                style={{
                  margin: 0,
                  fontSize: item.strong ? 'var(--fs-2xl)' : 'var(--fs-xl)',
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  overflowWrap: 'anywhere',
                  ...(item.strong ? { background: 'var(--grad)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' } : null),
                }}
              >
                {show(item.value, item.format)}
              </dd>
              {item.note && <div style={{ color: 'var(--fg-muted)', fontSize: 'var(--fs-xs)', marginTop: 'var(--sp-1)' }}>{item.note}</div>}
            </div>
          ))}
        </dl>
      )}

      {hasTable && (
        <div style={{ ...ui.card, padding: 0, overflow: 'hidden', minWidth: 0 }}>
          <div tabIndex={0} role="region" aria-label={caption} style={{ maxHeight, overflow: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--fs-sm)' }}>
              {caption && <caption style={{ textAlign: 'left', padding: 'var(--sp-3)', fontWeight: 700 }}>{caption}</caption>}
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      scope="col"
                      style={{
                        position: 'sticky',
                        top: 0,
                        background: 'var(--surface-2)',
                        textAlign: numeric(col.format) ? 'right' : 'left',
                        padding: '0.5rem var(--sp-3)',
                        borderBottom: '1px solid var(--border-strong)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={row.id ?? i}>
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        style={{
                          textAlign: numeric(col.format) ? 'right' : 'left',
                          fontVariantNumeric: 'tabular-nums',
                          padding: '0.4rem var(--sp-3)',
                          borderBottom: '1px solid var(--border)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {show(row[col.key], col.format)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
