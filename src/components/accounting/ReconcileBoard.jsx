// src/components/accounting/ReconcileBoard.jsx (Phase 14, ONCE)
// Two columns: bank statement lines on the left, ledger transactions on the right. Pick one of each, then press Match.
//   <ReconcileBoard bankLines transactions suggestions closed truncated busy currency
//                   onMatch={(bankLine, transaction) => ...}   page asks about amount mismatches
//                   onUnmatch={(bankLine) => ...} onAccept={(suggestion) => ...} onAcceptAll={(suggestions) => ...}
//                   onImportBank={fn} onAskAi={fn} />
// Bank line: { id, date, description, amount, matched_transaction_id, matchedTransaction?: { description, date, amount } }
// Transaction: { id, date, description, amount, currency }      suggestion: { bankLineId, transactionId }
// Matched / unmatched is always shown as a glyph AND a word, never colour alone.
import React, { useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import EmptyState from '../shared/EmptyState'
import { formatMoney } from './TransactionTable'

const list = { listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }
const colStyle = { flex: '1 1 20rem', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }

function Row({ selected, disabled, onClick, children, dashed }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      style={{
        width: '100%',
        textAlign: 'start',
        font: 'inherit',
        color: 'var(--fg)',
        background: selected ? 'var(--surface-2)' : 'var(--surface)',
        border: selected ? '2px solid var(--purple)' : `1.5px ${dashed ? 'dashed' : 'solid'} var(--border)`,
        borderRadius: 'var(--radius-md)',
        padding: 'var(--sp-3)',
        cursor: disabled ? 'default' : 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--sp-1)',
      }}
    >
      {children}
    </button>
  )
}

const Line = ({ left, right }) => (
  <span style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
    <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{left}</span>
    <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{right}</span>
  </span>
)

export default function ReconcileBoard({ bankLines = [], transactions = [], suggestions = [], closed = false, truncated = false, busy = false, currency = 'ZAR', onMatch, onUnmatch, onAccept, onAcceptAll, onImportBank, onAskAi }) {
  const { t, lang } = useI18n()
  const [lineId, setLineId] = useState(null)
  const [txId, setTxId] = useState(null)

  const matchedCount = bankLines.filter((b) => b.matched_transaction_id).length
  const bankById = useMemo(() => new Map(bankLines.map((b) => [b.id, b])), [bankLines])
  const txById = useMemo(() => new Map(transactions.map((x) => [x.id, x])), [transactions])
  // only suggestions that still make sense with what is on screen
  const open = useMemo(() => suggestions.filter((s) => bankById.get(s.bankLineId) && !bankById.get(s.bankLineId).matched_transaction_id && txById.has(s.transactionId)), [suggestions, bankById, txById])
  const suggestedFor = useMemo(() => new Map(open.map((s) => [s.bankLineId, s])), [open])
  const suggestedTx = useMemo(() => new Set(open.map((s) => s.transactionId)), [open])

  const line = lineId && !bankById.get(lineId)?.matched_transaction_id ? bankById.get(lineId) : null
  const tx = txId ? txById.get(txId) : null
  const money = (n, c) => formatMoney(lang, n, c || currency)
  const locked = busy || closed

  const doMatch = async () => {
    if (!line || !tx) return
    await onMatch?.(line, tx)
    setLineId(null)
    setTxId(null)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
      {closed && (
        <div role="status" style={{ padding: 'var(--sp-3)', border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-md)' }}>
          <span aria-hidden="true">🔒 </span>
          {t('accounting.rec_closed_notice')}
        </div>
      )}
      {truncated && (
        <div role="status" style={{ padding: 'var(--sp-3)', border: '1.5px dashed var(--border-strong)', borderRadius: 'var(--radius-md)' }}>
          <span aria-hidden="true">! </span>
          {t('accounting.rec_truncated')}
        </div>
      )}

      <div style={{ display: 'flex', gap: 'var(--sp-3)', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <strong>{t('accounting.rec_counts', { matched: matchedCount, total: bankLines.length })}</strong>
        <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
          {onImportBank && !closed && (
            <Button variant="ghost" onClick={onImportBank}>
              {t('accounting.rec_import_bank')}
            </Button>
          )}
          {onAskAi && !closed && (
            <Button variant="ghost" onClick={onAskAi} disabled={busy}>
              {t('accounting.rec_ask_ai')}
            </Button>
          )}
        </div>
      </div>

      {open.length > 0 && !closed && (
        <div style={{ padding: 'var(--sp-3)', border: '1px solid var(--purple)', borderRadius: 'var(--radius-md)', display: 'flex', gap: 'var(--sp-3)', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
          <span>
            <span aria-hidden="true">✦ </span>
            <strong>{t('accounting.rec_suggested')}</strong> · {t('accounting.rec_suggest_hint')}
          </span>
          <Button onClick={() => onAcceptAll?.(open)} disabled={busy}>
            {t('accounting.rec_accept_all', { count: open.length })}
          </Button>
        </div>
      )}

      <div style={{ display: 'flex', gap: 'var(--sp-4)', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <section aria-labelledby="rec-bank-h" style={colStyle}>
          <h3 id="rec-bank-h" style={{ margin: 0, fontSize: 'var(--fs-md)' }}>
            {t('accounting.rec_bank_side')}
          </h3>
          {bankLines.length === 0 ? (
            <EmptyState icon="🏦" title={t('accounting.rec_bank_empty')} />
          ) : (
            <ul style={list}>
              {bankLines.map((b) => {
                const matched = Boolean(b.matched_transaction_id)
                const sug = suggestedFor.get(b.id)
                return (
                  <li key={b.id}>
                    <Row selected={lineId === b.id} dashed={!matched} disabled={matched || locked} onClick={() => setLineId(lineId === b.id ? null : b.id)}>
                      <Line left={`${b.date} · ${b.description}`} right={money(b.amount)} />
                      <span style={{ fontSize: 'var(--fs-sm)', color: 'var(--fg-muted)' }}>
                        <span aria-hidden="true">{matched ? '✓ ' : '○ '}</span>
                        {matched ? t('accounting.rec_matched_word') : t('accounting.rec_unmatched_word')}
                        {matched && b.matchedTransaction ? ` · ${t('accounting.rec_matched_to', { description: b.matchedTransaction.description })}` : ''}
                      </span>
                    </Row>
                    <div style={{ display: 'flex', gap: 'var(--sp-2)', marginTop: 'var(--sp-1)', flexWrap: 'wrap' }}>
                      {matched && !closed && (
                        <Button variant="ghost" onClick={() => onUnmatch?.(b)} disabled={busy}>
                          {t('accounting.rec_unmatch')}
                        </Button>
                      )}
                      {sug && !closed && (
                        <Button variant="ghost" onClick={() => onAccept?.(sug)} disabled={busy}>
                          <span aria-hidden="true">✦ </span>
                          {t('accounting.rec_accept')}
                          {txById.get(sug.transactionId) ? `: ${txById.get(sug.transactionId).description}` : ''}
                        </Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="rec-ledger-h" style={colStyle}>
          <h3 id="rec-ledger-h" style={{ margin: 0, fontSize: 'var(--fs-md)' }}>
            {t('accounting.rec_ledger_side')}
          </h3>
          {transactions.length === 0 ? (
            <EmptyState icon="📒" title={t('accounting.rec_ledger_empty')} />
          ) : (
            <ul style={list}>
              {transactions.map((x) => (
                <li key={x.id}>
                  <Row selected={txId === x.id} disabled={locked} onClick={() => setTxId(txId === x.id ? null : x.id)}>
                    <Line left={`${x.date} · ${x.description}`} right={money(x.amount, x.currency)} />
                    {suggestedTx.has(x.id) && !closed && (
                      <span style={{ fontSize: 'var(--fs-sm)', color: 'var(--fg-muted)' }}>
                        <span aria-hidden="true">✦ </span>
                        {t('accounting.rec_suggested')}
                      </span>
                    )}
                  </Row>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {!closed && (
        <div style={{ position: 'sticky', bottom: 0, background: 'var(--surface)', borderTop: '1px solid var(--border)', padding: 'var(--sp-3) 0', display: 'flex', gap: 'var(--sp-3)', alignItems: 'center', flexWrap: 'wrap' }} aria-live="polite">
          <span style={{ flex: '1 1 14rem', color: 'var(--fg-muted)' }}>
            {line && tx ? `${t('accounting.rec_selected')}: ${line.description} ↔ ${tx.description}` : !line ? t('accounting.rec_select_line') : t('accounting.rec_select_tx')}
          </span>
          <Button onClick={doMatch} disabled={!line || !tx || busy} loading={busy}>
            {t('accounting.rec_match_button')}
          </Button>
        </div>
      )}
    </div>
  )
}
