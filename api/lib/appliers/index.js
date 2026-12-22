// api/lib/appliers/index.js (Phase 13, ONCE)
// Finds every applier file beside this one. A new feature phase only adds a file: <kind>.js exporting
// kind and apply(proposal, ctx). A kind with no file cannot be approved yet.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { PROPOSAL_KINDS } from '../../../shared/proposalKinds.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const appliers = new Map()

const files = fs.readdirSync(here).filter((f) => f.endsWith('.js') && f !== 'index.js' && !f.endsWith('.test.js'))
for (const file of files) {
  const name = file.slice(0, -3)
  const mod = await import(pathToFileURL(path.join(here, file)).href)
  if (mod.kind !== name || typeof mod.apply !== 'function' || !Object.hasOwn(PROPOSAL_KINDS, name)) {
    throw new Error(`api/lib/appliers/${file} must export "kind" (a known kind matching the file name) and "apply"`)
  }
  appliers.set(name, mod.apply)
}

export const hasApplier = (kind) => appliers.has(kind)

export async function applyProposal(proposal, context) {
  const apply = appliers.get(proposal.kind)
  if (!apply) {
    const err = new Error(`Applying this arrives in Phase ${PROPOSAL_KINDS[proposal.kind]?.phase ?? '?'}`)
    err.status = 409
    throw err
  }
  return apply(proposal, context)
}
