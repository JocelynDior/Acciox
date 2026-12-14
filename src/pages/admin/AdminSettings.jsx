// src/pages/admin/AdminSettings.jsx (Phase 10, REWRITTEN once)
// Admin only. The AI settings page: provider, model name and the confidence limits.
// All the work happens in AiSettingsForm (GET and PUT /api/admin/ai-settings).
import React from 'react'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import AiSettingsForm from '../../components/admin/AiSettingsForm'
import Card from '../../components/shared/Card'

export default function AdminSettings() {
  const { t } = useI18n()
  return (
    <PageShell title={t('admin.ai_title')} backTo="/admin">
      <Card padding="lg" style={{ maxWidth: '40rem' }}>
        <AiSettingsForm />
      </Card>
    </PageShell>
  )
}
