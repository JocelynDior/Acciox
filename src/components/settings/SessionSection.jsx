// src/components/settings/SessionSection.jsx (Phase 18). Sign out here or everywhere.
import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { supabase } from '../../supabase/client'
import { useAuth } from '../../context/AuthContext'
import { useT } from '../../i18n'
import Button from '../shared/Button'
import Card from '../shared/Card'
import { ui } from '../../styles/ui'

const MINUTES = 30 // same as SESSION_TIMEOUT in AuthContext

export default function SessionSection() {
  const t = useT()
  const { signOut } = useAuth()
  const [busy, setBusy] = useState('')

  const run = async (name, task) => {
    setBusy(name)
    try {
      await task()
    } catch (err) {
      toast.error(err.message)
      setBusy('')
    }
  }

  // ends every session on the account first, then clears this device
  const everywhere = async () => {
    const { error } = await supabase.auth.signOut({ scope: 'global' })
    if (error) throw error
    await signOut()
  }

  return (
    <Card as="section" padding="lg" style={ui.stack}>
      <h2 style={ui.subheading}>{t('settings.session')}</h2>
      <div style={ui.muted}>{t('settings.inactivity', { minutes: MINUTES })}</div>
      <Button loading={busy === 'here'} disabled={Boolean(busy)} onClick={() => run('here', signOut)}>{t('settings.sign_out')}</Button>
      <Button variant="ghost" loading={busy === 'all'} disabled={Boolean(busy)} onClick={() => run('all', everywhere)}>{t('settings.sign_out_all')}</Button>
    </Card>
  )
}
