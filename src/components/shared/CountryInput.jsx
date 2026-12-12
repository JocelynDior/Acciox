// src/components/shared/CountryInput.jsx (Phase 6, ONCE)
// Type a country and matching suggestions appear. The value you get back is the 2-letter code.
//   <CountryInput value="US" onChange={(code) => setCountry(code)} />
// Matches English and Spanish names and the code itself, ignoring capitals and accents. Names show in the app language.
// Keyboard: Up/Down to move, Enter to choose, Escape to close. Clearing the text gives an empty code.
// Works inside <FormField>: it passes id and the aria-* props on to the text box.
import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { COUNTRIES, countryName } from '../../config/countries'
import { useI18n } from '../../i18n'
import { ui } from '../../styles/ui'

const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const MAX_SHOWN = 8

export default function CountryInput({ value = '', onChange, placeholder, disabled = false, style, ...rest }) {
  const { lang } = useI18n()
  const uid = useId()
  const listId = `country-list-${uid}`
  const shownName = value ? countryName(value, lang) : ''
  const [text, setText] = useState(shownName)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const focused = useRef(false)

  // Follow the chosen country (or a language change) unless the person is typing right now
  useEffect(() => {
    if (!focused.current) setText(shownName)
  }, [shownName])

  const matches = useMemo(() => {
    const q = fold(text)
    if (!q || q === fold(shownName)) return COUNTRIES.slice(0, MAX_SHOWN)
    const starts = []
    const contains = []
    for (const c of COUNTRIES) {
      const names = [fold(c.en), fold(c.es)]
      if (c.code.toLowerCase() === q || names.some((n) => n.startsWith(q))) starts.push(c)
      else if (names.some((n) => n.includes(q))) contains.push(c)
    }
    return [...starts, ...contains].slice(0, MAX_SHOWN)
  }, [text, shownName])

  const choose = (country) => {
    onChange?.(country.code)
    setText(countryName(country.code, lang))
    setOpen(false)
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(i + 1, matches.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && open && matches[active]) {
      e.preventDefault()
      choose(matches[active])
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation()
      setOpen(false)
    }
  }

  return (
    <div style={{ position: 'relative', ...style }}>
      <input
        {...rest}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[active] ? `${listId}-${matches[active].code}` : undefined}
        autoComplete="off"
        disabled={disabled}
        placeholder={placeholder}
        value={text}
        style={ui.input}
        onFocus={() => {
          focused.current = true
          setOpen(true)
        }}
        onBlur={() => {
          focused.current = false
          setOpen(false)
          setText(shownName) // an unfinished word goes back to the chosen country
        }}
        onChange={(e) => {
          setText(e.target.value)
          setActive(0)
          setOpen(true)
          if (e.target.value === '' && value) onChange?.('')
        }}
        onKeyDown={onKeyDown}
      />
      {open && matches.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          style={{
            position: 'absolute',
            insetInline: 0,
            top: '100%',
            zIndex: 50,
            margin: 'var(--sp-1) 0 0',
            padding: 'var(--sp-1)',
            listStyle: 'none',
            maxHeight: '14rem',
            overflowY: 'auto',
            background: 'var(--surface)',
            border: '1px solid var(--border-strong)',
            borderRadius: 'var(--radius-md)',
          }}
        >
          {matches.map((c, i) => (
            <li
              key={c.code}
              id={`${listId}-${c.code}`}
              role="option"
              aria-selected={c.code === value}
              // mouse down (not click) so the choice lands before the text box loses focus
              onMouseDown={(e) => {
                e.preventDefault()
                choose(c)
              }}
              onMouseEnter={() => setActive(i)}
              style={{
                padding: '0.55rem var(--sp-3)',
                borderRadius: 'var(--radius-sm)',
                cursor: 'pointer',
                background: i === active ? 'var(--surface-2)' : 'transparent',
                fontWeight: c.code === value ? 700 : 400,
              }}
            >
              {countryName(c.code, lang)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
