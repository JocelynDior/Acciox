// src/__tests__/noEmoji.test.js (Phase 20)
// Fails if any emoji appears in the text of src/ or public/. Use an SVG icon (Icon.jsx) instead.
// Plain text symbols such as a tick or a cross are not emoji and are allowed.
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const TEXT_FILES = /\.(js|jsx|json|css|html|svg|md|txt|webmanifest)$/
const EMOJI = /\p{Emoji_Presentation}|[\u{1F000}-\u{1FAFF}]|\uFE0F/u

const filesIn = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return filesIn(full)
    return TEXT_FILES.test(entry.name) ? [full] : []
  })

describe('no emoji', () => {
  it('none in src/ or public/', () => {
    const found = ['src', 'public'].flatMap(filesIn).flatMap((file) =>
      fs
        .readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, i) => (EMOJI.test(line) ? [`${file}:${i + 1}`] : [])),
    )
    expect(found).toEqual([])
  })
})
