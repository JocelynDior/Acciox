// src/components/accounting/ImportCsvModal.jsx (Phase 14, ONCE)
// Import a CSV file in three steps: choose the file, match its columns, import. Used for transactions and for bank statement lines.
//   <ImportCsvModal key={openCount} open target="transactions" chooseTarget={false}
//                   onImport={(rows, target) => apiFetch(...)}   must return { imported, skipped } (or throw)
//                   onImported={(result) => reload()} onClose={fn} />
// The file is read in the browser and checked row by row BEFORE anything is sent: if any row is wrong, nothing is imported and the
// problem rows are listed. The server skips rows that are already in the books, so importing the same file twice is safe.
// rows sent: { date: 'YYYY-MM-DD', description, amount, currency?, category?, foreign_country? }   (bank lines: first three only)
// Amounts: positive = money in, negative = money out.
import React, { useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import FormField from '../shared/FormField'
import Modal from '../shared/Modal'
import { ui } from '../../styles/ui'

export const MAX_ROWS = 1000
const MAX_BYTES = 2 * 1024 * 1024
const PREVIEW_ROWS = 5
const SHOWN_PROBLEMS = 5

// ---------- reading the file ----------
// Splits CSV text into rows of cells: quotes, doubled quotes, line breaks inside quotes, and a , ; or tab separator.
export function parseCsv(input) {
  const text = String(input ?? '').replace(/^\uFEFF/, '')
  const first = text.split(/\r?\n/, 1)[0] ?? ''
  const count = (ch) => (first.match(new RegExp(ch === '\t' ? '\\t' : `\\${ch}`, 'g')) ?? []).length
  const delimiter = [',', ';', '\t'].sort((a, b) => count(b) - count(a))[0]
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += c
    } else if (c === '"' && cell === '') quoted = true
    else if (c === delimiter) {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.map((r) => r.map((x) => x.trim()))
}

const FIELDS = ['date', 'description', 'amount', 'in', 'out', 'currency', 'category', 'country']
const GUESSES = {
  date: /date|fecha|datum/i,
  description: /desc|narrat|memo|detail|reference|payee|particulars|concepto|descripci|omschrijving/i,
  amount: /^(amount|value|importe|monto|bedrag)$/i,
  in: /credit|money in|deposit|received|paid in|entrada|abono|haber/i,
  out: /debit|money out|withdraw|paid out|salida|cargo|debe/i,
  currency: /currenc|moneda|ccy/i,
  category: /categor|categor[ií]a/i,
  country: /country|pa[ií]s|taxed/i,
}

// which column holds what, guessed from the header names: { date: 0, description: 2, ... } (a missing field is -1)
export function guessMapping(header) {
  const map = Object.fromEntries(FIELDS.map((f) => [f, -1]))
  const taken = new Set()
  for (const f of ['date', 'amount', 'in', 'out', 'currency', 'category', 'country', 'description']) {
    const i = header.findIndex((h, n) => !taken.has(n) && GUESSES[f].test(h))
    if (i >= 0) {
      map[f] = i
      taken.add(i)
    }
  }
  return map
}

// iso, dmy or mdy from the dates in the file
export function guessDateFormat(values) {
  const parts = values.map((v) => String(v).trim().split(/[/.\-\s]/)).filter((p) => p.length >= 3)
  if (parts.some((p) => /^\d{4}$/.test(p[0]))) return 'iso'
  if (parts.some((p) => Number(p[0]) > 12)) return 'dmy'
  if (parts.some((p) => Number(p[1]) > 12)) return 'mdy'
  return 'dmy'
}

export function parseDate(text, format) {
  const s = String(text ?? '').trim()
  if (!s) return null
  let y
  let m
  let d
  const iso = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/)
  if (format === 'iso') {
    if (!iso) return null
    ;[, y, m, d] = iso
  } else {
    const p = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[T\s].*)?$/)
    if (!p) return null
    if (format === 'mdy') [, m, d, y] = p
    else [, d, m, y] = p
  }
  const out = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  return !Number.isNaN(Date.parse(`${out}T00:00:00Z`)) && new Date(`${out}T00:00:00Z`).toISOString().startsWith(out) ? out : null
}

// "R 1,234.50", "(250.00)", "250.00-", "1.234,50" (decimal = ',') -> number, or NaN
export function parseCsvAmount(text, decimal = '.') {
  let s = String(text ?? '').trim()
  if (!s) return NaN
  let negative = /^\(.*\)$/.test(s) || /-\s*$/.test(s) || /^-/.test(s.replace(/^[^\d.,()+-]+/, ''))
  s = s.replace(/[^\d.,]/g, '')
  if (!s) return NaN
  s = decimal === ',' ? s.split('.').join('').replace(',', '.') : s.split(',').join('')
  if (!/^\d*\.?\d*$/.test(s) || s === '.') return NaN
  const n = Number(s)
  return negative ? -n : n
}

// turns the file's rows into API rows; returns { rows: [{ row, value }], problems: [{ row, field }] }
// `row` is the line number as a spreadsheet shows it (the header is row 1)
export function buildRows(data, map, opts) {
  const { dateFormat, decimal, amountStyle, target } = opts
  const good = []
  const problems = []
  const cell = (r, f) => (map[f] >= 0 ? String(r[map[f]] ?? '').trim() : '')
  data.forEach((r, n) => {
    if (r.every((c) => c === '')) return
    const row = n + 2
    const date = parseDate(cell(r, 'date'), dateFormat)
    if (!date) return problems.push({ row, field: 'date' })
    const description = cell(r, 'description')
    if (!description) return problems.push({ row, field: 'description' })
    let amount
    if (amountStyle === 'two') {
      const inn = cell(r, 'in') ? Math.abs(parseCsvAmount(cell(r, 'in'), decimal)) : 0
      const out = cell(r, 'out') ? Math.abs(parseCsvAmount(cell(r, 'out'), decimal)) : 0
      amount = Number.isNaN(inn) || Number.isNaN(out) ? NaN : Math.round((inn - out) * 100) / 100
    } else amount = parseCsvAmount(cell(r, 'amount'), decimal)
    if (!Number.isFinite(amount) || amount === 0) return problems.push({ row, field: 'amount' })
    const value = { date, description: description.slice(0, 500), amount: Math.round(amount * 100) / 100 }
    if (target === 'transactions') {
      const currency = cell(r, 'currency')
      const category = cell(r, 'category')
      const country = cell(r, 'country')
      if (currency) {
        if (!/^[A-Za-z]{3}$/.test(currency)) return problems.push({ row, field: 'other' })
        value.currency = currency.toUpperCase()
      }
      if (category) value.category = category.slice(0, 120)
      if (country) {
        if (!/^[A-Za-z]{2}$/.test(country)) return problems.push({ row, field: 'other' })
        value.foreign_country = country.toUpperCase()
      }
    }
    good.push({ row, value })
  })
  return { rows: good, problems }
}

const money = (lang, n) => new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(n)

export default function ImportCsvModal({ open = true, target: fixedTarget = 'transactions', chooseTarget = false, maxRows = MAX_ROWS, onImport, onImported, onClose }) {
  const { t, lang } = useI18n()
  const [step, setStep] = useState('choose') // choose | map | done
  const [target, setTarget] = useState(fixedTarget)
  const [fileError, setFileError] = useState('')
  const [header, setHeader] = useState([])
  const [data, setData] = useState([])
  const [map, setMap] = useState(() => guessMapping([]))
  const [dateFormat, setDateFormat] = useState('iso')
  const [decimal, setDecimal] = useState('.')
  const [amountStyle, setAmountStyle] = useState('one')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  const reset = () => {
    setStep('choose')
    setFileError('')
    setHeader([])
    setData([])
    setError('')
    setResult(null)
  }

  const chooseFile = async (file) => {
    setFileError('')
    if (!file) return
    if (!/\.csv$/i.test(file.name ?? '') && !/csv|text\/plain/i.test(file.type ?? '')) return setFileError(t('accounting.imp_err_type'))
    if (file.size > MAX_BYTES) return setFileError(t('accounting.imp_err_size'))
    let text
    try {
      text = await file.text()
    } catch {
      return setFileError(t('accounting.imp_err_read'))
    }
    const rows = parseCsv(text).filter((r) => r.some((c) => c !== ''))
    if (rows.length < 2) return setFileError(t('accounting.imp_err_empty'))
    if (rows.length - 1 > maxRows) return setFileError(t('accounting.imp_err_max', { max: maxRows }))
    const [head, ...body] = rows
    const guess = guessMapping(head)
    setHeader(head)
    setData(body)
    setMap(guess)
    setAmountStyle(guess.amount < 0 && (guess.in >= 0 || guess.out >= 0) ? 'two' : 'one')
    setDateFormat(guessDateFormat(guess.date >= 0 ? body.map((r) => r[guess.date] ?? '') : []))
    setDecimal(body.some((r) => guess.amount >= 0 && /\d,\d{1,2}$/.test(r[guess.amount] ?? '')) && !body.some((r) => guess.amount >= 0 && /\d\.\d{1,2}$/.test(r[guess.amount] ?? '')) ? ',' : '.')
    setStep('map')
  }

  const needed = amountStyle === 'two' ? ['date', 'description'] : ['date', 'description', 'amount']
  const mappedOk = needed.every((f) => map[f] >= 0) && (amountStyle === 'one' || map.in >= 0 || map.out >= 0)
  const built = useMemo(() => (step === 'map' && mappedOk ? buildRows(data, map, { dateFormat, decimal, amountStyle, target }) : null), [step, mappedOk, data, map, dateFormat, decimal, amountStyle, target])
  const canImport = Boolean(built) && built.problems.length === 0 && built.rows.length > 0 && !busy

  const run = async () => {
    if (!canImport) return
    setBusy(true)
    setError('')
    try {
      const out = await onImport(built.rows.map((r) => r.value), target)
      setResult(out)
      setStep('done')
      onImported?.(out)
    } catch (err) {
      setError(err?.message || t('accounting.error_generic'))
    } finally {
      setBusy(false)
    }
  }

  const setField = (f) => (e) => setMap((m) => ({ ...m, [f]: Number(e.target.value) }))
  const columnOptions = (
    <>
      <option value={-1}>{t('accounting.imp_col_choose')}</option>
      {header.map((h, i) => (
        <option key={i} value={i}>
          {h || `#${i + 1}`}
        </option>
      ))}
    </>
  )
  const optionalOptions = (
    <>
      <option value={-1}>{t('accounting.imp_col_skip')}</option>
      {header.map((h, i) => (
        <option key={i} value={i}>
          {h || `#${i + 1}`}
        </option>
      ))}
    </>
  )
  const problemText = (p) => t('accounting.imp_row_error', { row: p.row, message: t(`accounting.imp_err_row_${['date', 'description', 'amount'].includes(p.field) ? p.field : 'other'}`) })

  return (
    <Modal open={open} onClose={onClose} title={t('accounting.imp_title')} dismissable={!busy} maxWidth="44rem">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
        {step === 'choose' && (
          <>
            {chooseTarget && (
              <FormField label={t('accounting.imp_target')}>
                <select value={target} onChange={(e) => setTarget(e.target.value)} style={ui.input}>
                  <option value="transactions">{t('accounting.imp_target_transactions')}</option>
                  <option value="bank_lines">{t('accounting.imp_target_bank_lines')}</option>
                </select>
              </FormField>
            )}
            <FormField label={t('accounting.imp_choose')} hint={t('accounting.imp_hint', { max: maxRows })} error={fileError || undefined}>
              <input type="file" accept=".csv,text/csv" onChange={(e) => chooseFile(e.target.files?.[0])} style={ui.input} />
            </FormField>
          </>
        )}

        {step === 'map' && (
          <>
            <p style={{ margin: 0, color: 'var(--fg-muted)' }}>{t('accounting.imp_map_hint')}</p>
            <div style={{ display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))' }}>
              <FormField label={t('accounting.imp_col_date')} required>
                <select value={map.date} onChange={setField('date')} style={ui.input}>
                  {columnOptions}
                </select>
              </FormField>
              <FormField label={t('accounting.imp_col_description')} required>
                <select value={map.description} onChange={setField('description')} style={ui.input}>
                  {columnOptions}
                </select>
              </FormField>
              {amountStyle === 'one' ? (
                <FormField label={t('accounting.imp_col_amount')} required>
                  <select value={map.amount} onChange={setField('amount')} style={ui.input}>
                    {columnOptions}
                  </select>
                </FormField>
              ) : (
                <>
                  <FormField label={t('accounting.imp_col_in')}>
                    <select value={map.in} onChange={setField('in')} style={ui.input}>
                      {optionalOptions}
                    </select>
                  </FormField>
                  <FormField label={t('accounting.imp_col_out')}>
                    <select value={map.out} onChange={setField('out')} style={ui.input}>
                      {optionalOptions}
                    </select>
                  </FormField>
                </>
              )}
              {target === 'transactions' && (
                <>
                  <FormField label={t('accounting.imp_col_currency')}>
                    <select value={map.currency} onChange={setField('currency')} style={ui.input}>
                      {optionalOptions}
                    </select>
                  </FormField>
                  <FormField label={t('accounting.imp_col_category')}>
                    <select value={map.category} onChange={setField('category')} style={ui.input}>
                      {optionalOptions}
                    </select>
                  </FormField>
                  <FormField label={t('accounting.imp_col_country')}>
                    <select value={map.country} onChange={setField('country')} style={ui.input}>
                      {optionalOptions}
                    </select>
                  </FormField>
                </>
              )}
            </div>
            <div style={{ display: 'grid', gap: 'var(--sp-3)', gridTemplateColumns: 'repeat(auto-fit, minmax(13rem, 1fr))' }}>
              <FormField label={t('accounting.imp_amount_style')}>
                <select value={amountStyle} onChange={(e) => setAmountStyle(e.target.value)} style={ui.input}>
                  <option value="one">{t('accounting.imp_amount_one')}</option>
                  <option value="two">{t('accounting.imp_amount_two')}</option>
                </select>
              </FormField>
              <FormField label={t('accounting.imp_date_format')}>
                <select value={dateFormat} onChange={(e) => setDateFormat(e.target.value)} style={ui.input}>
                  <option value="iso">{t('accounting.imp_date_iso')}</option>
                  <option value="dmy">{t('accounting.imp_date_dmy')}</option>
                  <option value="mdy">{t('accounting.imp_date_mdy')}</option>
                </select>
              </FormField>
              <FormField label={t('accounting.imp_decimal')}>
                <select value={decimal} onChange={(e) => setDecimal(e.target.value)} style={ui.input}>
                  <option value=".">{t('accounting.imp_decimal_dot')}</option>
                  <option value=",">{t('accounting.imp_decimal_comma')}</option>
                </select>
              </FormField>
            </div>

            {!mappedOk && <p style={{ margin: 0, color: 'var(--fg-muted)' }}>{t('accounting.imp_need_columns')}</p>}
            {built && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
                <strong>{t('accounting.imp_preview_title')}</strong>
                <div style={{ color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)' }}>{t('accounting.imp_rows_found', { count: data.length })}</div>
                {built.rows.length > 0 && (
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)', fontSize: 'var(--fs-sm)' }}>
                    {built.rows.slice(0, PREVIEW_ROWS).map(({ row, value }) => (
                      <li key={row} style={{ display: 'flex', gap: 'var(--sp-3)', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', padding: 'var(--sp-1) 0' }}>
                        <span>
                          {value.date} · {value.description}
                        </span>
                        <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{money(lang, value.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {built.rows.length > 0 && <div>{t('accounting.imp_rows_ok', { count: built.rows.length })}</div>}
                {built.problems.length > 0 && (
                  <div role="alert" style={{ padding: 'var(--sp-3)', border: '1.5px dashed var(--pink)', borderRadius: 'var(--radius-md)' }}>
                    <div>
                      <span aria-hidden="true">! </span>
                      {t('accounting.imp_rows_bad', { count: built.problems.length })}
                    </div>
                    <ul style={{ margin: 'var(--sp-1) 0 0', paddingInlineStart: 'var(--sp-4)' }}>
                      {built.problems.slice(0, SHOWN_PROBLEMS).map((p) => (
                        <li key={`${p.row}-${p.field}`}>{problemText(p)}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {step === 'done' && result && (
          <div role="status" style={{ padding: 'var(--sp-3)', border: '1px solid var(--purple)', borderRadius: 'var(--radius-md)' }}>
            <span aria-hidden="true">✓ </span>
            {result.imported > 0 ? t('accounting.imp_done', { imported: result.imported, skipped: result.skipped ?? 0 }) : t('accounting.imp_nothing_imported')}
          </div>
        )}

        {error && (
          <div role="alert" style={{ padding: 'var(--sp-3)', border: '1.5px dashed var(--pink)', borderRadius: 'var(--radius-md)' }}>
            <span aria-hidden="true">! </span>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          {step === 'done' ? (
            <>
              <Button variant="ghost" onClick={reset}>
                {t('accounting.imp_another')}
              </Button>
              <Button onClick={onClose}>{t('accounting.done')}</Button>
            </>
          ) : (
            <>
              {step === 'map' && (
                <Button variant="ghost" onClick={reset} disabled={busy}>
                  {t('accounting.back')}
                </Button>
              )}
              <Button variant="ghost" onClick={onClose} disabled={busy}>
                {t('accounting.cancel')}
              </Button>
              {step === 'map' && (
                <Button onClick={run} loading={busy} disabled={!canImport}>
                  {busy ? t('accounting.imp_importing') : t('accounting.imp_button', { count: built?.rows.length ?? 0 })}
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
