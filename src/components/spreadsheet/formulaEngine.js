// src/components/spreadsheet/formulaEngine.js (Phase 18, ONCE)
// + - * /, comparisons, SUM, AVERAGE, MIN, MAX, ROUND, IF, cell references and ranges. No eval.
// A cell is { v, f, fmt, b }: v = typed value, f = formula starting with "=", fmt = 'number'|'money'|'percent'|null, b = bold.

export const MAX_ROWS = 1000
export const MAX_COLS = 52

export const colName = (i) => (i < 26 ? '' : colName(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26))
export const cellName = (col, row) => `${colName(col)}${row + 1}`
export function parseRef(ref) {
  const m = /^([A-Z]{1,2})([1-9]\d{0,3})$/.exec(ref)
  if (!m) return null
  const col = [...m[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1
  return { col, row: Number(m[2]) - 1 }
}

// What the person typed -> a cell. Keeps the format and bold of the cell it replaces.
export function toCell(input, previous) {
  const style = { fmt: previous?.fmt ?? null, ...(previous?.b ? { b: true } : null) }
  const text = String(input ?? '')
  if (text.startsWith('=') && text.length > 1) return { v: null, f: text, ...style }
  const trimmed = text.trim()
  const isNumber = /^-?(\d+(\.\d*)?|\.\d+)$/.test(trimmed) && !/^-?0\d/.test(trimmed) // 007 stays text
  return { v: trimmed === '' ? null : isNumber ? Number(trimmed) : text, f: null, ...style }
}

class FormulaError extends Error {}
const bad = (code) => {
  throw new FormulaError(code)
}

const TOKEN = /\s*(?:(\d+(?:\.\d*)?|\.\d+)|"([^"]*)"|([A-Za-z]+\d*)|(<>|<=|>=|[-+*/(),:=<>]))/y

function tokenize(source) {
  const text = source.trimEnd()
  const tokens = []
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < text.length) {
    const m = TOKEN.exec(text)
    if (!m) bad('#ERROR!')
    if (m[1] !== undefined) tokens.push({ type: 'num', value: Number(m[1]) })
    else if (m[2] !== undefined) tokens.push({ type: 'str', value: m[2] })
    else if (m[3] !== undefined) tokens.push({ type: 'name', value: m[3].toUpperCase() })
    else tokens.push({ type: 'op', value: m[4] })
  }
  return tokens
}

const toNumber = (v) => {
  if (v === null || v === '') return 0
  const n = Number(v)
  return Number.isFinite(n) ? n : bad('#VALUE!')
}

const FUNCTIONS = {
  SUM: (n) => n.reduce((a, b) => a + b, 0),
  AVERAGE: (n) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : bad('#DIV/0!')),
  MIN: (n) => (n.length ? Math.min(...n) : 0),
  MAX: (n) => (n.length ? Math.max(...n) : 0),
}

// The formula becomes a small function tree first, so IF only works out the branch it needs.
function compile(source, read) {
  const tokens = tokenize(source)
  let i = 0
  const peek = () => tokens[i]?.value
  const isOp = (...ops) => tokens[i]?.type === 'op' && ops.includes(peek())
  const eat = (op) => (isOp(op) ? (i++, true) : false)
  const need = (op) => eat(op) || bad('#ERROR!')

  const compare = () => {
    let left = sum()
    while (isOp('=', '<>', '<', '>', '<=', '>=')) {
      const op = tokens[i++].value
      const a = left
      const b = sum()
      left = () => {
        const x = a() ?? 0
        const y = b() ?? 0
        return { '=': x === y, '<>': x !== y, '<': x < y, '>': x > y, '<=': x <= y, '>=': x >= y }[op]
      }
    }
    return left
  }
  const sum = () => {
    let left = product()
    while (isOp('+', '-')) {
      const op = tokens[i++].value
      const a = left
      const b = product()
      left = op === '+' ? () => toNumber(a()) + toNumber(b()) : () => toNumber(a()) - toNumber(b())
    }
    return left
  }
  const product = () => {
    let left = unary()
    while (isOp('*', '/')) {
      const op = tokens[i++].value
      const a = left
      const b = unary()
      left = op === '*' ? () => toNumber(a()) * toNumber(b()) : () => toNumber(a()) / (toNumber(b()) || bad('#DIV/0!'))
    }
    return left
  }
  const unary = () => {
    if (eat('-')) {
      const a = unary()
      return () => -toNumber(a())
    }
    if (eat('+')) return unary()
    return primary()
  }

  // one argument of a function: a range gives many values, anything else gives one
  const argument = () => {
    const from = tokens[i]?.type === 'name' && parseRef(peek())
    if (from && tokens[i + 1]?.value === ':') {
      i += 2
      const to = tokens[i]?.type === 'name' && parseRef(tokens[i++].value)
      if (!to) bad('#REF!')
      return {
        range: () => {
          const out = []
          for (let r = Math.min(from.row, to.row); r <= Math.max(from.row, to.row); r++)
            for (let c = Math.min(from.col, to.col); c <= Math.max(from.col, to.col); c++) out.push(read(cellName(c, r)))
          return out
        },
      }
    }
    return { one: compare() }
  }

  const call = (name) => {
    const args = []
    if (!eat(')')) {
      do args.push(argument())
      while (eat(','))
      need(')')
    }
    if (FUNCTIONS[name]) {
      // empty cells and words in a range are skipped, as in other spreadsheets
      return () => FUNCTIONS[name](args.flatMap((a) => (a.range ? a.range().filter((v) => typeof v === 'number') : [toNumber(a.one())])))
    }
    if (args.some((a) => a.range)) bad('#VALUE!')
    const [a, b, c] = args.map((x) => x.one)
    if (name === 'ROUND' && a) {
      return () => {
        const factor = 10 ** Math.trunc(b ? toNumber(b()) : 0)
        const x = toNumber(a())
        return (Math.sign(x) * Math.round(Math.abs(x) * factor * (1 + Number.EPSILON))) / factor
      }
    }
    if (name === 'IF' && a && b) return () => (a() ? b() : c ? c() : false)
    return bad('#NAME?')
  }

  const primary = () => {
    const token = tokens[i++]
    if (!token) bad('#ERROR!')
    if (token.type === 'num' || token.type === 'str') return () => token.value
    if (token.type === 'name') {
      if (eat('(')) return call(token.value)
      if (parseRef(token.value)) return () => read(token.value)
      bad('#NAME?')
    }
    if (token.value === '(') {
      const inner = compare()
      need(')')
      return inner
    }
    return bad('#ERROR!')
  }

  const root = compare()
  if (i !== tokens.length) bad('#ERROR!')
  return root
}

// -> { A1: value, ... } for every filled cell. A formula that fails shows its error code.
export function evaluate(cells) {
  const done = new Map()
  const busy = new Set()

  const value = (ref) => {
    if (done.has(ref)) return done.get(ref)
    const cell = cells[ref]
    if (!cell?.f) return cell?.v ?? null
    if (busy.has(ref)) return '#CYCLE!'
    busy.add(ref)
    let result
    try {
      result = compile(cell.f.slice(1), read)()
      if (typeof result === 'number' && !Number.isFinite(result)) result = '#VALUE!'
    } catch (err) {
      result = err instanceof FormulaError ? err.message : '#ERROR!' // too deep a chain also ends here
    }
    busy.delete(ref)
    done.set(ref, result)
    return result
  }
  // errors pass on to the cells that use them
  const read = (ref) => {
    const v = value(ref)
    return typeof v === 'string' && /^#(REF!|DIV\/0!|NAME\?|CYCLE!|VALUE!|ERROR!)$/.test(v) ? bad(v) : v
  }

  return Object.fromEntries(Object.keys(cells).map((ref) => [ref, value(ref)]))
}

export function display(value, fmt, lang = 'en') {
  if (value === null || value === undefined) return ''
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  if (typeof value !== 'number') return String(value)
  const options = {
    money: { minimumFractionDigits: 2, maximumFractionDigits: 2 },
    percent: { style: 'percent', maximumFractionDigits: 2 },
    number: { maximumFractionDigits: 2 },
  }[fmt] ?? { maximumFractionDigits: 10, useGrouping: false }
  return new Intl.NumberFormat(lang, options).format(value)
}
