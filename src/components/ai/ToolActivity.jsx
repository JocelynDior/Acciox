// src/components/ai/ToolActivity.jsx (Phase 12, ONCE)
// A short list of what the assistant is doing while it works: "Looking at the company figures ✓".
//   <ToolActivity tools={[{ name: 'calculate', status: 'running' | 'done' | 'error' }]} />
// Renders nothing for an empty list. Each status has its own word AND its own shape, never colour alone:
//   running  ○ (hollow)    done  ✓    error  !
// mergeToolEvent(list, event) keeps the list up to date from the { name, status } events of sendChat's onTool.
import React from 'react'
import { useI18n } from '../../i18n'
import { toolLabel } from '../../services/aiClient'

// 'running' adds a row. 'done' / 'error' closes the oldest row of that tool that is still running.
export function mergeToolEvent(list, event) {
  if (!event?.name) return list
  if (event.status === 'running') return [...list, { name: event.name, status: 'running' }]
  const at = list.findIndex((tool) => tool.name === event.name && tool.status === 'running')
  if (at === -1) return [...list, { name: event.name, status: event.status === 'error' ? 'error' : 'done' }]
  return list.map((tool, i) => (i === at ? { ...tool, status: event.status === 'error' ? 'error' : 'done' } : tool))
}

const GLYPH = { running: '○', done: '✓', error: '!' }

export default function ToolActivity({ tools = [], style }) {
  const { t } = useI18n()
  if (!Array.isArray(tools) || tools.length === 0) return null

  return (
    <ul
      aria-label={t('ai.assistant')}
      style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)', ...style }}
    >
      {tools.map((tool, i) => {
        const status = GLYPH[tool.status] ? tool.status : 'done'
        const word = status === 'running' ? '' : status === 'error' ? t('ai.tool_failed') : t('ai.tool_done')
        return (
          <li
            key={`${tool.name}-${i}`}
            style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', fontSize: 'var(--fs-xs)', color: 'var(--fg-muted)' }}
          >
            <span
              aria-hidden="true"
              style={{
                width: '1.2rem',
                height: '1.2rem',
                borderRadius: 'var(--radius-pill)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                flex: '0 0 auto',
                border: status === 'error' ? '1.5px dashed var(--pink)' : '1.5px solid var(--purple)',
                background: status === 'done' ? 'var(--grad)' : 'transparent',
                color: status === 'done' ? '#ffffff' : 'var(--fg)',
              }}
            >
              {GLYPH[status]}
            </span>
            <span>{toolLabel(t, tool.name)}</span>
            {word && <span style={{ color: 'var(--fg-subtle)' }}>({word})</span>}
          </li>
        )
      })}
    </ul>
  )
}
