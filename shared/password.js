// shared/password.js (Phase 4, ONCE). Used by the sign-up form AND the server (api/lib/authService.js),
// so both always agree on what a good enough password is. No dictionary needed.

export const PASSWORD_RULE = {
  minLength: 10,
  maxLength: 72, // longer passwords are cut off by the login system, so refuse them instead
  needs: ['lower', 'upper', 'number'],
}

const CHECKS = {
  lower: (pw) => /[a-z]/.test(pw),
  upper: (pw) => /[A-Z]/.test(pw),
  number: (pw) => /[0-9]/.test(pw),
  symbol: (pw) => /[^A-Za-z0-9]/.test(pw),
}

// Which of the required kinds of character are still missing, e.g. ['upper', 'number']
export function missingPasswordParts(pw) {
  const value = typeof pw === 'string' ? pw : ''
  return PASSWORD_RULE.needs.filter((kind) => !CHECKS[kind](value))
}

export function isPasswordAcceptable(pw) {
  if (typeof pw !== 'string') return false
  if (pw.length < PASSWORD_RULE.minLength || pw.length > PASSWORD_RULE.maxLength) return false
  return missingPasswordParts(pw).length === 0
}

// 0..4 from length and variety. A password that breaks the rule never scores above 2.
export function passwordScore(pw) {
  if (typeof pw !== 'string' || pw.length === 0) return 0
  if (/^(.)\1+$/.test(pw)) return 0 // the same character over and over

  const kinds = Object.values(CHECKS).filter((check) => check(pw)).length
  const lengthPoints = pw.length >= 14 ? 2 : pw.length >= 10 ? 1 : 0
  const varietyPoints = kinds >= 4 ? 2 : kinds >= 3 ? 1 : 0
  const score = lengthPoints + varietyPoints

  return isPasswordAcceptable(pw) ? score : Math.min(score, 2)
}

export function passwordLabel(score) {
  if (score >= 4) return 'strong'
  if (score === 3) return 'good'
  if (score === 2) return 'fair'
  return 'weak'
}
