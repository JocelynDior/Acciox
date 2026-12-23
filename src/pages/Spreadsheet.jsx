// src/pages/Spreadsheet.jsx (Phase 18, ONCE)
// /spreadsheet (own sheets) and /spreadsheet?companyId= (a company's sheets). Staff only.
// Server (api/routes/spreadsheets.js):
//   GET /api/spreadsheets?companyId= -> { spreadsheets: [{ id, title, updated_at }] }
//   GET /api/spreadsheets/:id -> { spreadsheet: { id, title, data } }
//   POST { title, data, companyId? } and PATCH /:id { title, data } -> { spreadsheet }     DELETE /:id
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'react-hot-toast'
import { apiFetch } from '../api/apiClient'
import { useApiData } from '../hooks/useApiData'
import { useT } from '../i18n'
import PageShell from '../components/layout/PageShell'
import Button from '../components/shared/Button'
import Modal from '../components/shared/Modal'
import SheetGrid from '../components/spreadsheet/SheetGrid'
import SheetToolbar from '../components/spreadsheet/SheetToolbar'
import ImportExportBar from '../components/spreadsheet/ImportExportBar'
import { evaluate, toCell } from '../components/spreadsheet/formulaEngine'
import { ui } from '../styles/ui'

const blank = () => ({ id: null, title: '', data: { rows: 100, cols: 26, cells: {} } })

function Editor({ companyId }) {
  const t = useT()
  const query = companyId ? `?companyId=${encodeURIComponent(companyId)}` : ''
  const list = useApiData(`/api/spreadsheets${query}`)
  const [sheet, setSheet] = useState(blank)
  const [selected, setSelected] = useState('A1')
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const latest = useRef(sheet.data)
  latest.current = sheet.data
  const values = useMemo(() => evaluate(sheet.data.cells), [sheet.data.cells])

  useEffect(() => {
    if (!dirty) return undefined
    const warn = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const change = (patch) => {
    setSheet((s) => ({ ...s, data: { ...s.data, ...(typeof patch === 'function' ? patch(s.data) : patch) } }))
    setDirty(true)
  }
  const setCell = (ref, text) => {
    const old = sheet.data.cells[ref]
    if (text === (old?.f ?? String(old?.v ?? ''))) return
    change((d) => ({ cells: { ...d.cells, [ref]: toCell(text, d.cells[ref]) } }))
  }
  const setStyle = (style) => change((d) => ({ cells: { ...d.cells, [selected]: { v: null, f: null, fmt: null, ...d.cells[selected], ...style } } }))

  const show = (next) => {
    setSheet(next)
    setSelected('A1')
    setDirty(false)
  }
  const canLeave = () => !dirty || window.confirm(t('spreadsheet.discard'))

  const openSheet = async (id) => {
    if (!canLeave()) return
    if (!id) return show(blank())
    setBusy(true)
    try {
      const { spreadsheet } = await apiFetch(`/api/spreadsheets/${id}`)
      show({ ...spreadsheet, data: { ...blank().data, ...spreadsheet.data } })
    } catch {
      toast.error(t('spreadsheet.load_error'))
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    setBusy(true)
    const title = sheet.title.trim() || t('spreadsheet.untitled')
    const sent = sheet.data
    try {
      const { spreadsheet } = sheet.id
        ? await apiFetch(`/api/spreadsheets/${sheet.id}`, { method: 'PATCH', body: { title, data: sent } })
        : await apiFetch('/api/spreadsheets', { method: 'POST', body: { title, data: sent, ...(companyId ? { companyId } : null) } })
      setSheet((s) => ({ ...s, id: spreadsheet.id, title }))
      // edits made while saving are still unsaved
      setDirty(latest.current !== sent)
      toast.success(t('spreadsheet.saved'))
      list.reload()
    } catch {
      toast.error(t('spreadsheet.save_error'))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await apiFetch(`/api/spreadsheets/${sheet.id}`, { method: 'DELETE' })
      show(blank())
      setConfirming(false)
      list.reload()
    } catch {
      toast.error(t('common.something_went_wrong'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ ...ui.stack, minWidth: 0 }}>
      <div style={{ ...ui.row, flexWrap: 'wrap' }}>
        <select value={sheet.id ?? ''} onChange={(e) => openSheet(e.target.value)} disabled={busy} aria-label={t('spreadsheet.open')} style={{ ...ui.input, width: 'auto', maxWidth: '100%' }}>
          <option value="">{t('spreadsheet.new')}</option>
          {(list.data?.spreadsheets ?? []).map((s) => (
            <option key={s.id} value={s.id}>{s.title}</option>
          ))}
        </select>
        <input
          value={sheet.title}
          onChange={(e) => {
            setSheet((s) => ({ ...s, title: e.target.value }))
            setDirty(true)
          }}
          placeholder={t('spreadsheet.untitled')}
          aria-label={t('spreadsheet.sheet_name')}
          maxLength={120}
          style={{ ...ui.input, flex: '1 1 12rem', width: 'auto' }}
        />
        <Button onClick={save} loading={busy} disabled={!dirty && Boolean(sheet.id)}>{t('spreadsheet.save')}</Button>
        {sheet.id && <Button variant="danger" onClick={() => setConfirming(true)} disabled={busy}>{t('spreadsheet.delete')}</Button>}
      </div>
      {list.error && <p role="alert" style={ui.errorText}>{list.error}</p>}

      <SheetToolbar
        cell={sheet.data.cells[selected]}
        rows={sheet.data.rows}
        cols={sheet.data.cols}
        onStyle={setStyle}
        onAddRow={() => change((d) => ({ rows: d.rows + 1 }))}
        onAddColumn={() => change((d) => ({ cols: d.cols + 1 }))}
      />
      <SheetGrid data={sheet.data} values={values} selected={selected} onSelect={setSelected} onChange={setCell} />
      <ImportExportBar
        title={sheet.title || t('spreadsheet.untitled')}
        data={sheet.data}
        values={values}
        onImport={(next) => {
          if (!Object.keys(sheet.data.cells).length || window.confirm(t('spreadsheet.discard'))) change(next)
        }}
      />

      <Modal open={confirming} onClose={() => setConfirming(false)} title={t('spreadsheet.delete')}>
        <div style={ui.stack}>
          <p style={{ margin: 0 }}>{t('spreadsheet.delete_confirm')}</p>
          <Button variant="danger" onClick={remove} loading={busy}>{t('spreadsheet.delete')}</Button>
          <Button variant="ghost" onClick={() => setConfirming(false)}>{t('spreadsheet.cancel')}</Button>
        </div>
      </Modal>
    </div>
  )
}

export default function Spreadsheet() {
  const t = useT()
  const [params] = useSearchParams()
  const companyId = params.get('companyId')
  return (
    <PageShell title={t('spreadsheet.title')}>
      <Editor key={companyId ?? 'own'} companyId={companyId} />
    </PageShell>
  )
}
