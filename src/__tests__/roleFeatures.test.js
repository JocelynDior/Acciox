// src/__tests__/roleFeatures.test.js (Phase 20)
// Every circle leads to a route in the route table, and every icon is in the manifest and has its file.
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import { ROLES } from '../../shared/roles.js'
import { ROLE_FEATURES, COMPANY_FEATURES, BOTTOM_BAR } from '../config/roleFeatures'
import { ROUTES } from '../config/routes'
import { FEATURE_ICONS, UI_ICONS } from '../config/icons.manifest'

const circles = [...Object.values(ROLE_FEATURES).flatMap((r) => r.circles), ...COMPANY_FEATURES, ...BOTTOM_BAR]
// /home is handled by App.jsx itself, which sends each role to its own page
const paths = new Set([...ROUTES.map((r) => r.path), '/home'])

describe('feature circles', () => {
  it('every role has its circles', () => {
    for (const role of ROLES) expect(ROLE_FEATURES[role].circles.length).toBeGreaterThan(0)
  })

  it('every circle route is in the route table', () => {
    expect(circles.map((c) => c.route.split('?')[0]).filter((route) => !paths.has(route))).toEqual([])
  })

  it('every role may open its own circles', () => {
    for (const [role, { circles: own }] of Object.entries(ROLE_FEATURES)) {
      for (const circle of own) {
        const route = ROUTES.find((r) => r.path === circle.route.split('?')[0])
        expect({ role, route: route.path, allowed: !route.roles || route.roles.includes(role) }).toEqual({ role, route: route.path, allowed: true })
      }
    }
  })

  it('every icon is in the manifest', () => {
    expect(circles.map((c) => c.icon).filter((icon) => !FEATURE_ICONS.includes(icon))).toEqual([])
  })

  it('every icon in the manifest has its SVG file', () => {
    const files = [...FEATURE_ICONS.map((n) => `public/icons/features/${n}.svg`), ...UI_ICONS.map((n) => `public/icons/ui/${n}.svg`)]
    expect(files.filter((f) => !fs.existsSync(f))).toEqual([])
  })
})
