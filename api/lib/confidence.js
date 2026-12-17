// api/lib/confidence.js (Phase 12, ONCE)
// Turns the model's own guess plus REAL checks into the percentage shown on a proposal.
//   scoreProposal({ modelConfidence, checks, sources, needsSource }) -> { score, checks }
//   checks:  [{ name: 'debits_equal_credits', passed: true, cap?: 30 }]   a failed check caps the score at cap (default 50)
//   sources: [{ taxReportId, quote }]    needsSource: true for tax work, which is never "high" without a quoted note (max 40)
// The percentage is an estimate, not a guarantee. A high score never skips human sign-off.

const clamp = (n, min, max) => Math.min(Math.max(n, min), max)

export const DEFAULT_FAILED_CAP = 50
export const NO_SOURCE_CAP = 40

export function scoreProposal({ modelConfidence, checks = [], sources = [], needsSource = false } = {}) {
  const guess = Number(modelConfidence)
  let score = clamp(Number.isFinite(guess) ? guess : 50, 0, 100) // no usable guess from the model = a middle score

  const cleanChecks = (Array.isArray(checks) ? checks : [])
    .filter((c) => c && typeof c.name === 'string')
    .map((c) => ({ name: c.name, passed: c.passed === true, ...(Number.isFinite(Number(c.cap)) ? { cap: clamp(Number(c.cap), 0, 100) } : {}) }))

  for (const c of cleanChecks) {
    if (!c.passed) score = Math.min(score, c.cap ?? DEFAULT_FAILED_CAP) // anything not clearly true counts as failed
  }

  const quoted = (Array.isArray(sources) ? sources : []).filter((s) => s && typeof s.quote === 'string' && s.quote.trim())
  if (needsSource && quoted.length === 0) score = Math.min(score, NO_SOURCE_CAP)

  return { score: Math.round(score), checks: cleanChecks }
}

// 'low' below the admin's limit (AI settings), otherwise 'ok'. Phase 13 uses this to flag proposals.
export const isLowConfidence = (score, lowConfidenceBelow = 60) => Number(score) < lowConfidenceBelow
