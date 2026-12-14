// src/components/admin/LogoUpload.jsx (Phase 10, ONCE)
// Pick an image, see it cropped to a square, then upload it as the company logo.
//   <LogoUpload companyId={id} currentUrl={company.logo_url} onUploaded={(company) => setCompany(company)} />
// The picture is cropped to a centred square (at most 512 x 512) in the browser BEFORE it is sent, so what the
// preview shows is exactly what is stored. It is sent as a PNG, which keeps it far below the 2 MB server limit.
// Calls POST /api/companies/:id/logo { fileName, dataBase64 }, which answers with the updated company.
import React, { useEffect, useId, useRef, useState } from 'react'
import { apiFetch } from '../../api/apiClient'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import { ui } from '../../styles/ui'

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const MAX_BYTES = 2 * 1024 * 1024
const MAX_SIDE = 512

// Centre-crops the picture to a square and returns it as a PNG blob
function cropToSquare(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const side = Math.min(img.naturalWidth, img.naturalHeight)
      const size = Math.min(side, MAX_SIDE)
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const context = canvas.getContext('2d')
      context.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size)
      URL.revokeObjectURL(url)
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('crop failed'))), 'image/png')
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('load failed'))
    }
    img.src = url
  })
}

const toBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

const frame = {
  width: '7rem',
  height: '7rem',
  flexShrink: 0,
  borderRadius: 'var(--radius-lg)',
  border: '1px solid var(--border-strong)',
  background: 'var(--surface-2)',
  overflow: 'hidden',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  padding: 'var(--sp-2)',
}

export default function LogoUpload({ companyId, currentUrl = '', onUploaded, disabled = false }) {
  const { t } = useI18n()
  const inputId = useId()
  const inputRef = useRef(null)
  const [picked, setPicked] = useState(null) // { blob, previewUrl } waiting to be uploaded
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  // the temporary preview address is released when it is replaced or the component goes away
  useEffect(
    () => () => {
      if (picked?.previewUrl) URL.revokeObjectURL(picked.previewUrl)
    },
    [picked],
  )

  const onPick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // so choosing the same file again still fires
    if (!file) return
    setDone(false)
    setError('')
    if (!ALLOWED_TYPES.includes(file.type)) return setError(t('admin.logo_wrong_type'))
    if (file.size > MAX_BYTES) return setError(t('admin.logo_too_big'))
    try {
      const blob = await cropToSquare(file)
      if (blob.size > MAX_BYTES) return setError(t('admin.logo_too_big'))
      setPicked({ blob, previewUrl: URL.createObjectURL(blob) })
    } catch {
      setError(t('admin.logo_wrong_type'))
    }
  }

  const upload = async () => {
    if (!picked) return
    setBusy(true)
    setError('')
    try {
      const dataBase64 = await toBase64(picked.blob)
      const company = await apiFetch(`/api/companies/${companyId}/logo`, {
        method: 'POST',
        body: { fileName: 'logo.png', dataBase64 },
      })
      setPicked(null)
      setDone(true)
      onUploaded?.(company)
    } catch (err) {
      setError(err.message || t('admin.action_failed'))
    } finally {
      setBusy(false)
    }
  }

  const shown = picked?.previewUrl || currentUrl

  return (
    <div style={{ display: 'flex', gap: 'var(--sp-4)', alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div style={frame}>
        {shown ? (
          <img src={shown} alt={t('admin.logo_preview')} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <span style={ui.muted}>{t('admin.logo_none')}</span>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)', minWidth: 0, flex: '1 1 14rem' }}>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={ALLOWED_TYPES.join(',')}
          onChange={onPick}
          disabled={disabled || busy}
          style={{ display: 'none' }}
        />
        <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
          <Button
            variant={picked ? 'ghost' : 'primary'}
            disabled={disabled || busy}
            onClick={() => inputRef.current?.click()}
            aria-controls={inputId}
          >
            {shown ? t('admin.logo_change') : t('admin.logo_choose')}
          </Button>
          {picked && (
            <>
              <Button loading={busy} disabled={disabled} onClick={upload}>
                {t('common.upload')}
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => setPicked(null)}>
                {t('common.cancel')}
              </Button>
            </>
          )}
        </div>
        <div style={ui.muted}>{t('admin.logo_hint')}</div>
        <div aria-live="polite" style={ui.muted}>
          {done ? t('admin.logo_uploaded') : ''}
        </div>
        {error && (
          <div role="alert" style={ui.errorText}>
            {error}
          </div>
        )}
      </div>
    </div>
  )
}
