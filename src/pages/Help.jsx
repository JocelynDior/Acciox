// src/pages/Help.jsx (Phase 18, ONCE)
// /help: short guides for the signed-in role and a button to ask the AI assistant.
import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useT } from '../i18n'
import PageShell from '../components/layout/PageShell'
import Button from '../components/shared/Button'
import Card from '../components/shared/Card'
import { ui } from '../styles/ui'

const staff = ['staff_import', 'staff_proposals', 'staff_tax', 'sheet', 'messages']
const TOPICS = {
  client: ['client_company', 'client_reports', 'messages'],
  accountant: staff,
  bookkeeper: staff,
  admin: ['admin_approve', 'admin_company', 'admin_proposals', 'sheet', 'messages'],
}

export default function Help() {
  const t = useT()
  const navigate = useNavigate()
  const { role } = useAuth()
  return (
    <PageShell title={t('help.title')}>
      <div style={{ ...ui.stack, maxWidth: '45rem' }}>
        <p style={{ ...ui.muted, margin: 0 }}>{t('help.intro')}</p>
        {(TOPICS[role] ?? []).map((key) => (
          <Card as="details" key={key}>
            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{t(`help.${key}_q`)}</summary>
            <p style={{ marginBottom: 0 }}>{t(`help.${key}_a`)}</p>
          </Card>
        ))}
        <Button onClick={() => navigate('/ai')}>{t('help.ask_ai')}</Button>
      </div>
    </PageShell>
  )
}
