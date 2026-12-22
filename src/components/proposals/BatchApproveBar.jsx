// src/components/proposals/BatchApproveBar.jsx (Phase 13, ONCE)
// Approve several high-confidence suggestions of ONE type, after confirming the count.
//   <BatchApproveBar items={selected} min={85} busy={false} onApprove={(ids, kind) => ...} onClear={fn} />
import React, { useState } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import Card from '../shared/Card'
import Modal from '../shared/Modal'
import { kindLabel } from './ProposalCard'
import { ui } from '../../styles/ui'

export default function BatchApproveBar({ items = [], min = 85, busy = false, onApprove, onClear }) {
  const { t } = useI18n()
  const [confirming, setConfirming] = useState(false)
  if (!items.length) return null

  const kind = items[0].kind
  const confirm = () => {
    setConfirming(false)
    onApprove(items.map((i) => i.id), kind)
  }

  return (
    <Card gradient padding="sm" style={{ position: 'sticky', bottom: 'calc(var(--bottom-bar-h) + var(--sp-2))', zIndex: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 12rem' }}>
          <strong>{t('proposals.batch_selected', { n: items.length })}</strong>
          <div style={ui.muted}>{t('proposals.batch_rules', { min })}</div>
        </div>
        <Button loading={busy} onClick={() => setConfirming(true)}>{t('proposals.batch_approve')}</Button>
        <Button variant="ghost" disabled={busy} onClick={onClear}>{t('common.clear')}</Button>
      </div>
      <Modal open={confirming} onClose={() => setConfirming(false)} title={t('proposals.batch_confirm_title')}>
        <p>{t('proposals.batch_confirm_text', { n: items.length, kind: kindLabel(t, kind) })}</p>
        <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
          <Button onClick={confirm}>{t('common.confirm')}</Button>
          <Button variant="ghost" onClick={() => setConfirming(false)}>{t('common.cancel')}</Button>
        </div>
      </Modal>
    </Card>
  )
}
