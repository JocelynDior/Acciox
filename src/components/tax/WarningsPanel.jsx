// src/components/tax/WarningsPanel.jsx (Phase 16, ONCE)
// The possible issues found in a report's notes, with the lines they come from.
//   <WarningsPanel warnings={warnings} onResolve={(warning) => ...} onCheck={fn} busy={false} checking={false} />
// Leave out onResolve and onCheck for people who may only read. Resolved warnings are not shown.
import React from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import { ui } from '../../styles/ui'

export default function WarningsPanel({ warnings = [], onResolve, onCheck, busy = false, checking = false }) {
  const { t } = useI18n()
  const open = warnings.filter((w) => !w.resolved)

  return (
    <section style={{ ...ui.card, ...ui.stack }} aria-live="polite">
      <div style={{ ...ui.row, justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <h2 style={ui.subheading}>{t('tax.warnings_title')}</h2>
        {onCheck && (
          <Button variant="ghost" onClick={onCheck} loading={checking} disabled={busy}>
            {t(checking ? 'tax.checking' : 'tax.check_again')}
          </Button>
        )}
      </div>
      {open.length === 0 ? (
        <p style={{ ...ui.muted, margin: 0 }}>{t('tax.warnings_none')}</p>
      ) : (
        <>
          <p style={{ ...ui.muted, margin: 0 }}>{t('tax.warnings_note')}</p>
          <ul style={{ ...ui.stack, listStyle: 'none', margin: 0, padding: 0 }}>
            {open.map((w) => (
              <li key={w.id} style={{ border: '1.5px dashed var(--pink)', borderRadius: 'var(--radius-md)', padding: 'var(--sp-3)' }}>
                <strong>
                  <span aria-hidden="true">! </span>
                  {t(w.severity === 'conflict' ? 'tax.severity_conflict' : 'tax.severity_possible_issue')}
                </strong>
                <p style={{ margin: 'var(--sp-1) 0' }}>{w.message}</p>
                {(w.quoted_lines ?? []).map((line, i) => (
                  <blockquote key={i} style={{ ...ui.muted, margin: 'var(--sp-1) 0', paddingInlineStart: 'var(--sp-3)', borderInlineStart: '3px solid var(--border-strong)', overflowWrap: 'anywhere' }}>
                    {line}
                  </blockquote>
                ))}
                {onResolve && (
                  <Button variant="ghost" onClick={() => onResolve(w)} disabled={busy}>
                    {t('tax.resolve')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
