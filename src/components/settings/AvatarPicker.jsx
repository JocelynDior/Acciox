// src/components/settings/AvatarPicker.jsx (Phase 18). Upload a photo or keep the initial.
// The picture is cropped to a square and shrunk in the browser before it is sent.
import React, { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { apiFetch } from '../../api/apiClient'
import { useAuth } from '../../context/AuthContext'
import { useT } from '../../i18n'
import Button from '../shared/Button'

const SIZE = 512

async function toSquareJpeg(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff' // JPEG has no transparency
    ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE)
    return canvas.toDataURL('image/jpeg', 0.85)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export default function AvatarPicker() {
  const t = useT()
  const { profile, refreshProfile } = useAuth()
  const input = useRef(null)
  const [busy, setBusy] = useState(false)

  const send = async (avatar) => {
    await apiFetch('/api/profile', { method: 'PATCH', body: { avatar } })
    await refreshProfile()
  }

  const run = async (task) => {
    setBusy(true)
    try {
      await task()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  const onFile = (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // lets the same file be picked again
    if (!file) return
    run(async () => {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error(t('settings.photo_bad'))
      const dataBase64 = await toSquareJpeg(file).catch(() => {
        throw new Error(t('settings.photo_bad'))
      })
      await send({ dataBase64 })
    })
  }

  const initial = (profile?.name || profile?.email || '?').trim().charAt(0).toUpperCase()
  const circle = { width: '6rem', height: '6rem', borderRadius: '50%', flexShrink: 0 }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-4)', flexWrap: 'wrap' }}>
      {profile?.avatar_url ? (
        <img src={profile.avatar_url} alt={t('settings.photo')} style={{ ...circle, objectFit: 'cover' }} />
      ) : (
        <div aria-hidden="true" style={{ ...circle, display: 'grid', placeItems: 'center', background: 'var(--grad)', color: '#ffffff', fontSize: '2.5rem', fontWeight: 700 }}>
          {initial}
        </div>
      )}
      <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" onChange={onFile} hidden />
        <Button loading={busy} onClick={() => input.current?.click()}>{t('settings.photo_upload')}</Button>
        {profile?.avatar_url && (
          <Button variant="ghost" disabled={busy} onClick={() => run(() => send(null))}>{t('settings.photo_remove')}</Button>
        )}
      </div>
    </div>
  )
}
