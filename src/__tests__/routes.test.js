// src/__tests__/routes.test.js (Phase 20)
// Every route has a page or a phase number, and no path appears twice.
import { describe, it, expect } from 'vitest'
import { ROUTES } from '../config/routes'

const pages = Object.keys(import.meta.glob('../pages/**/*.jsx'))

describe('route table', () => {
  it('every route has a page or a phase number', () => {
    const missing = ROUTES.filter((r) => !pages.includes(`../pages/${r.page}.jsx`) && !Number.isInteger(r.phase))
    expect(missing).toEqual([])
  })

  it('has no duplicate paths', () => {
    const paths = ROUTES.map((r) => r.path)
    expect(paths.filter((p, i) => paths.indexOf(p) !== i)).toEqual([])
  })

  it('every path starts with a slash and every private route names a known access level', () => {
    for (const r of ROUTES) {
      expect(r.path.startsWith('/')).toBe(true)
      expect(['public', 'signedin', 'approved'].includes(r.access)).toBe(true)
    }
  })
})
