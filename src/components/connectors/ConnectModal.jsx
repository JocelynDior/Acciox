// src/components/connectors/ConnectModal.jsx (Phase 11, ONCE)
// The window an admin sees before signing in to Xero or QuickBooks: what Acciox will read, what it will not do,
// and where the access is kept. Nothing happens until "Continue" is pressed.
//   <ConnectModal open={Boolean(connector)} connector={connector} companyName="Acme Ltd"
//                 busy={busy} error={error} onConfirm={startSignIn} onClose={() => setConnector(null)} />
// onConfirm asks the page to call POST /api/connectors/:provider/start and send the browser to the address it returns.
// While busy the window cannot be closed, so a second sign-in cannot be started by accident.
import React from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import Modal from '../shared/Modal'
import { ui } from '../../styles/ui'

const listStyle = { margin: 0, paddingInlineStart: '1.25rem', display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' }

export default function ConnectModal({ open, connector, companyName = '', busy = false, error = '', onConfirm, onClose }) {
  const { t } = useI18n()
  const provider = connector?.label ?? ''

  return (
    <Modal open={open && Boolean(connector)} onClose={() => (busy ? null : onClose?.())} dismissable={!busy} title={t('connectors.connect_title', { provider })}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
        {companyName && <div style={{ ...ui.muted, overflowWrap: 'anywhere' }}>{companyName}</div>}

        <p style={{ margin: 0 }}>{t('connectors.connect_intro', { provider })}</p>

        <section>
          <h3 style={{ ...ui.label, marginBottom: 'var(--sp-2)' }}>{t('connectors.will_read')}</h3>
          <ul style={listStyle}>
            <li>{t('connectors.read_accounts')}</li>
            <li>{t('connectors.read_transactions')}</li>
            <li>{t('connectors.read_invoices')}</li>
          </ul>
        </section>

        <section>
          <h3 style={{ ...ui.label, marginBottom: 'var(--sp-2)' }}>{t('connectors.will_not')}</h3>
          <ul style={listStyle}>
            <li>{t('connectors.wont_write', { provider })}</li>
            <li>{t('connectors.wont_password', { provider })}</li>
          </ul>
        </section>

        <p style={{ ...ui.muted, margin: 0 }}>{t('connectors.tokens_note', { provider })}</p>

        {error && (
          <div role="alert" style={ui.errorText}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button variant="ghost" disabled={busy} onClick={() => onClose?.()}>
            {t('connectors.cancel')}
          </Button>
          <Button loading={busy} onClick={() => onConfirm?.(connector)}>
            {t('connectors.continue_to', { provider })}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
