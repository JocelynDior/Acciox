// src/pages/admin/ConnectorsAdmin.jsx (Phase 11, ONCE)
// Admin only. Pick a company, then connect, sync or disconnect Xero and QuickBooks for it.
//   /admin/connectors?companyId=...
// Data:  GET /api/companies   GET /api/connectors?companyId=
// Acts:  POST /api/connectors/:provider/start    (then the browser goes to Xero / QuickBooks to sign in)
//        POST /api/connectors/:provider/sync     DELETE /api/connectors/:provider?companyId=
// After signing in, the server sends the browser back here with ?connected=xero or ?error=denied|invalid_state|failed.
import React, { useEffect, useId, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiFetch } from '../../api/apiClient'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import ConnectModal from '../../components/connectors/ConnectModal'
import ConnectorCard from '../../components/connectors/ConnectorCard'
import Button from '../../components/shared/Button'
import EmptyState from '../../components/shared/EmptyState'
import Modal from '../../components/shared/Modal'
import Skeleton from '../../components/shared/Skeleton'
import { ui } from '../../styles/ui'

export default function ConnectorsAdmin() {
  const { t } = useI18n()
  const selectId = useId()
  const [params, setParams] = useSearchParams()

  const companyList = useApiData('/api/companies')
  const companies = Array.isArray(companyList.data) ? companyList.data : companyList.data?.companies ?? []
  const company = companies.find((c) => c.id === params.get('companyId')) ?? companies[0] ?? null
  const companyId = company?.id ?? ''

  const connectors = useApiData(companyId ? `/api/connectors?companyId=${companyId}` : null)
  const cards = Array.isArray(connectors.data) ? connectors.data : []

  const [connecting, setConnecting] = useState(null) // connector whose connect window is open
  const [disconnecting, setDisconnecting] = useState(null) // connector waiting for "are you sure"
  const [busy, setBusy] = useState(null) // { provider, kind: 'connect' | 'sync' | 'disconnect' }
  const [modalError, setModalError] = useState('')
  const [notice, setNotice] = useState('')
  const [failure, setFailure] = useState('')
  const [justConnected, setJustConnected] = useState('') // provider id the server just connected

  const nameOf = (id) => cards.find((c) => c.provider === id)?.label ?? id

  // The server redirects back here after the provider's sign-in page. Read the result once, then tidy the address.
  useEffect(() => {
    const connected = params.get('connected')
    const error = params.get('error')
    if (!connected && !error) return
    if (connected) setJustConnected(connected)
    if (error) setFailure(t(`connectors.err_${error}`) === `connectors.err_${error}` ? t('connectors.err_failed') : t(`connectors.err_${error}`))
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('connected')
        next.delete('error')
        return next
      },
      { replace: true },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A message from the server such as code 'reauth_required' has its own words; anything else shows the server's text.
  const errorText = (err) => {
    const key = `connectors.err_${err?.code}`
    const words = err?.code ? t(key) : key
    return words !== key ? words : err?.message || t('connectors.action_failed')
  }

  const clearMessages = () => {
    setNotice('')
    setFailure('')
    setJustConnected('')
  }

  const chooseCompany = (id) => {
    clearMessages()
    setParams({ companyId: id }, { replace: true })
  }

  const startSignIn = async (connector) => {
    setModalError('')
    setBusy({ provider: connector.provider, kind: 'connect' })
    try {
      const { url } = await apiFetch(`/api/connectors/${connector.provider}/start`, { method: 'POST', body: { companyId } })
      window.location.assign(url) // the page is left on purpose; busy stays on until it unloads
    } catch (err) {
      setModalError(errorText(err))
      setBusy(null)
    }
  }

  const syncNow = async (connector) => {
    clearMessages()
    setBusy({ provider: connector.provider, kind: 'sync' })
    try {
      const result = await apiFetch(`/api/connectors/${connector.provider}/sync`, { method: 'POST', body: { companyId } })
      setNotice(t('connectors.sync_done', { added: result.added ?? 0, updated: result.updated ?? 0 }))
    } catch (err) {
      setFailure(errorText(err))
    } finally {
      setBusy(null)
      connectors.reload() // also shows "needs attention" when the server flagged the connection
    }
  }

  const disconnect = async () => {
    const connector = disconnecting
    if (!connector) return
    clearMessages()
    setBusy({ provider: connector.provider, kind: 'disconnect' })
    try {
      await apiFetch(`/api/connectors/${connector.provider}?companyId=${companyId}`, { method: 'DELETE' })
      setNotice(t('connectors.disconnected_toast', { provider: connector.label }))
      setDisconnecting(null)
    } catch (err) {
      setFailure(errorText(err))
      setDisconnecting(null)
    } finally {
      setBusy(null)
      connectors.reload()
    }
  }

  const message = justConnected ? t('connectors.connected_toast', { provider: nameOf(justConnected) }) : notice
  const working = busy !== null

  return (
    <PageShell title={t('connectors.title')} backTo="/admin">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        <p style={{ ...ui.muted, margin: 0, maxWidth: '40rem' }}>{t('connectors.intro')}</p>

        {companyList.loading ? (
          <Skeleton lines={3} />
        ) : companyList.error ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', alignItems: 'flex-start' }}>
            <div role="alert" style={ui.errorText}>
              {companyList.error}
            </div>
            <Button variant="ghost" onClick={companyList.reload}>
              {t('common.retry')}
            </Button>
          </div>
        ) : companies.length === 0 ? (
          <EmptyState title={t('connectors.no_companies')} text={t('connectors.no_companies_text')} />
        ) : (
          <>
            <div style={{ maxWidth: '24rem' }}>
              <label htmlFor={selectId} style={ui.label}>
                {t('connectors.choose_company')}
              </label>
              <select id={selectId} value={companyId} disabled={working} onChange={(e) => chooseCompany(e.target.value)} style={ui.input}>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div aria-live="polite" style={ui.muted}>
              {message}
            </div>
            {failure && (
              <div role="alert" style={ui.errorText}>
                {failure}
              </div>
            )}

            {connectors.loading ? (
              <Skeleton lines={4} />
            ) : connectors.error ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', alignItems: 'flex-start' }}>
                <div role="alert" style={ui.errorText}>
                  {connectors.error}
                </div>
                <Button variant="ghost" onClick={connectors.reload}>
                  {t('common.retry')}
                </Button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 20rem), 1fr))', gap: 'var(--sp-3)' }}>
                {cards.map((c) => (
                  <ConnectorCard
                    key={c.provider}
                    connector={c}
                    canManage
                    canSync
                    syncing={busy?.provider === c.provider && busy.kind === 'sync'}
                    disabled={working}
                    onConnect={(x) => {
                      clearMessages()
                      setModalError('')
                      setConnecting(x)
                    }}
                    onDisconnect={(x) => setDisconnecting(x)}
                    onSync={syncNow}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <ConnectModal
        open={Boolean(connecting)}
        connector={connecting}
        companyName={company?.name ?? ''}
        busy={busy?.kind === 'connect'}
        error={modalError}
        onConfirm={startSignIn}
        onClose={() => setConnecting(null)}
      />

      <Modal
        open={Boolean(disconnecting)}
        onClose={() => (working ? null : setDisconnecting(null))}
        dismissable={!working}
        title={t('connectors.disconnect_title', { provider: disconnecting?.label ?? '' })}
      >
        <p style={{ marginTop: 0 }}>{t('connectors.disconnect_text')}</p>
        <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button variant="ghost" disabled={working} onClick={() => setDisconnecting(null)}>
            {t('connectors.cancel')}
          </Button>
          <Button variant="danger" loading={busy?.kind === 'disconnect'} onClick={disconnect}>
            {t('connectors.disconnect')}
          </Button>
        </div>
      </Modal>
    </PageShell>
  )
}
