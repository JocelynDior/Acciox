// src/styles/ui.js (Phase 2, ONCE)
// Shared style objects built only from the tokens in theme.css. No hard-coded colours.
// Usage: import { ui } from '@/styles/ui'   then   <div style={ui.card}>  or  <button style={{ ...ui.button, ...ui.buttonPrimary }}>

const row = { display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }
const stack = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }

const card = {
  background: 'var(--surface)',
  color: 'var(--fg)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-lg)',
  padding: 'var(--sp-4)',
}

// Card with the pink-to-purple border (same look as the .card-grad class in theme.css)
const cardGrad = {
  color: 'var(--fg)',
  border: '1px solid transparent',
  borderRadius: 'var(--radius-lg)',
  padding: 'var(--sp-4)',
  background: 'linear-gradient(var(--surface), var(--surface)) padding-box, var(--grad) border-box',
}

const input = {
  width: '100%',
  minHeight: '2.75rem', // comfortable tap size
  padding: '0.6rem 0.85rem',
  background: 'var(--bg)',
  color: 'var(--fg)',
  border: '1px solid var(--border-strong)',
  borderRadius: 'var(--radius-md)',
  fontSize: 'var(--fs-md)',
}

const label = {
  display: 'block',
  marginBottom: 'var(--sp-1)',
  color: 'var(--fg-muted)',
  fontSize: 'var(--fs-sm)',
}

const button = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 'var(--sp-2)',
  minHeight: '2.75rem',
  padding: '0.6rem 1.1rem',
  border: '1px solid transparent',
  borderRadius: 'var(--radius-md)',
  fontSize: 'var(--fs-md)',
  fontWeight: 600,
  cursor: 'pointer',
}

const buttonPrimary = { background: 'var(--grad)', color: '#ffffff' } // white text on the gradient in both themes
const buttonSecondary = { background: 'transparent', color: 'var(--fg)', borderColor: 'var(--border-strong)' }
const buttonGhost = { background: 'transparent', color: 'var(--fg-muted)' }
const buttonDanger = { background: 'transparent', color: 'var(--fg)', borderColor: 'var(--pink)' }
const buttonDisabled = { opacity: 0.5, cursor: 'not-allowed' }

const page = {
  width: '100%',
  maxWidth: '72rem',
  margin: '0 auto',
  padding: 'var(--sp-4) var(--page-gutter)',
}

const heading = { margin: 0, fontSize: 'var(--fs-2xl)', fontWeight: 700 }
const subheading = { margin: 0, fontSize: 'var(--fs-lg)', fontWeight: 600 }
const muted = { color: 'var(--fg-muted)', fontSize: 'var(--fs-sm)' }
const errorText = { color: 'var(--pink)', fontSize: 'var(--fs-sm)' }

const pill = {
  display: 'inline-block',
  padding: '0.15rem 0.6rem',
  border: '1px solid var(--border-strong)',
  borderRadius: 'var(--radius-pill)',
  fontSize: 'var(--fs-xs)',
  color: 'var(--fg-muted)',
}

export const ui = {
  row,
  stack,
  card,
  cardGrad,
  input,
  label,
  button,
  buttonPrimary,
  buttonSecondary,
  buttonGhost,
  buttonDanger,
  buttonDisabled,
  page,
  heading,
  subheading,
  muted,
  errorText,
  pill,
}

export default ui
