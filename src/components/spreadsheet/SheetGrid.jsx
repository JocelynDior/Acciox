// src/components/spreadsheet/SheetGrid.jsx (Phase 18, ONCE)
// The formula bar and the scrollable grid. Tap a cell, then type in the bar. On a keyboard: arrows and Tab move,
// Enter or F2 edits, typing replaces, Delete clears, Escape cancels.
//   <SheetGrid data={data} values={values} selected="A1" onSelect={fn} onChange={(ref, text) => ...} />
import React, { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n'
import { cellName, colName, display, parseRef } from './formulaEngine'
import { ui } from '../../styles/ui'

const line = '1px solid var(--border)'
const head = { position: 'sticky', background: 'var(--surface)', color: 'var(--fg-muted)', fontWeight: 600, border: line, padding: '0.25rem 0.5rem' }

export default function SheetGrid({ data, values, selected, onSelect, onChange }) {
  const { t, lang } = useI18n()
  const [draft, setDraft] = useState(null) // null = not editing
  const editing = useRef(null) // the same as draft, readable at once when focus moves
  const bar = useRef(null)
  const grid = useRef(null)
  const cell = data.cells[selected]
  const raw = cell?.f ?? (cell?.v ?? '').toString()

  const edit = (text) => {
    editing.current = text === null ? null : { ref: selected, text }
    setDraft(text)
  }
  const commit = () => {
    const now = editing.current
    if (!now) return
    editing.current = null
    setDraft(null)
    onChange(now.ref, now.text)
  }

  useEffect(() => {
    grid.current?.querySelector(`[data-ref="${selected}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selected])

  const move = (dc, dr) => {
    const { col, row } = parseRef(selected)
    const clamp = (n, max) => Math.min(Math.max(n, 0), max - 1)
    onSelect(cellName(clamp(col + dc, data.cols), clamp(row + dr, data.rows)))
  }

  const onGridKey = (e) => {
    const arrows = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
    const { col } = parseRef(selected)
    if (arrows[e.key]) move(...arrows[e.key])
    else if (e.key === 'Tab' && (e.shiftKey ? col > 0 : col < data.cols - 1)) move(e.shiftKey ? -1 : 1, 0)
    else if (e.key === 'Enter' || e.key === 'F2') {
      edit(raw)
      bar.current.focus()
    } else if (e.key === 'Delete' || e.key === 'Backspace') onChange(selected, '')
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      edit(e.key)
      bar.current.focus()
    } else return
    e.preventDefault()
  }

  const onBarKey = (e) => {
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape') edit(null)
    else if (e.key === 'Enter') {
      commit()
      move(0, 1)
    } else if (e.key === 'Tab') {
      commit()
      move(e.shiftKey ? -1 : 1, 0)
    } else return
    e.preventDefault()
    grid.current.focus()
  }

  return (
    <div style={{ ...ui.stack, minWidth: 0 }}>
      <label style={ui.row}>
        <strong style={{ minWidth: '3rem' }}>{selected}</strong>
        <input ref={bar} value={draft ?? raw} onChange={(e) => edit(e.target.value)} onKeyDown={onBarKey} onBlur={commit} aria-label={t('spreadsheet.cell', { cell: selected })} autoCapitalize="off" autoCorrect="off" spellCheck={false} style={ui.input} />
      </label>
      <div ref={grid} role="grid" tabIndex={0} onKeyDown={onGridKey} aria-activedescendant={`cell-${selected}`} style={{ overflow: 'auto', maxHeight: 'calc(var(--app-height) - 18rem)', minHeight: '40vh', border: line, borderRadius: 'var(--radius-md)' }}>
        <table style={{ borderCollapse: 'separate', borderSpacing: 0, fontSize: 'var(--fs-sm)' }}>
          <thead>
            <tr>
              <th style={{ ...head, top: 0, left: 0, zIndex: 2 }} />
              {Array.from({ length: data.cols }, (_, c) => (
                <th key={c} scope="col" style={{ ...head, top: 0, zIndex: 1 }}>{colName(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: data.rows }, (_, r) => (
              <tr key={r}>
                <th scope="row" style={{ ...head, left: 0, zIndex: 1 }}>{r + 1}</th>
                {Array.from({ length: data.cols }, (_, c) => {
                  const ref = cellName(c, r)
                  const item = data.cells[ref]
                  const active = ref === selected
                  return (
                    <td
                      key={c}
                      id={`cell-${ref}`}
                      data-ref={ref}
                      role="gridcell"
                      aria-selected={active}
                      onClick={() => {
                        commit()
                        onSelect(ref)
                        grid.current.focus({ preventScroll: true })
                      }}
                      onDoubleClick={() => bar.current.focus()}
                      style={{ border: line, outline: active ? '2px solid var(--purple)' : 'none', outlineOffset: '-2px', minWidth: '6rem', maxWidth: '14rem', height: '2.25rem', padding: '0 0.5rem', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', cursor: 'cell', textAlign: typeof values[ref] === 'number' ? 'right' : 'left', fontWeight: item?.b ? 700 : 400 }}
                    >
                      {display(values[ref], item?.fmt, lang)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
