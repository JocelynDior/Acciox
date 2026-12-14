// src/pages/admin/CompanyEditor.jsx (Phase 10, NEW)
// Admin only. One company on one page.
//   /admin/companies/new          a blank form. After Create, the company page opens so the rest can be set up.
//   /admin/companies/:companyId   details (with tax country), logo, client access, connectors link, delete.
// Data: GET /api/companies/:id (admins also get clientIds), PATCH /api/companies/:id, DELETE /api/companies/:id.
import React, { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { apiFetch } from '../../api/apiClient'
import { useApiData } from '../../hooks/useApiData'
import { useI18n } from '../../i18n'
import PageShell from '../../components/layout/PageShell'
import ClientAccessPicker from '../../components/admin/ClientAccessPicker'
import CompanyForm from '../../components/admin/CompanyForm'
import LogoUpload from '../../components/admin/LogoUpload'
import Button from '../../components/shared/Button'
import Card from '../../components/shared/Card'
import EmptyState from '../../components/shared/EmptyState'
import Modal from '../../components/shared/Modal'
import Skeleton from '../../components/shared/Skeleton'
import { ui } from '../../styles/ui'

const stack = { display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }

function Section({ title, children }) {
  return (
    <Card as="section" padding="lg" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
      <h2 style={{ ...ui.subheading, margin: 0 }}>{title}</h2>
      {children}
    </Card>
  )
}

export default function CompanyEditor() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()
  const { companyId } = useParams()
  const isNew = companyId === 'new'
  const { data: company, loading, error, reload } = useApiData(isNew ? null : `/api/companies/${companyId}`)

  const [notice, setNotice] = useState(location.state?.created ? t('admin.company_created') : '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteFailure, setDeleteFailure] = useState('')

  const create = async (values) => {
    const created = await apiFetch('/api/companies', { method: 'POST', body: values })
    navigate(`/admin/companies/${created.id}`, { replace: true, state: { created: true } })
  }

  const saveDetails = async (values) => {
    setNotice('')
    await apiFetch(`/api/companies/${companyId}`, { method: 'PATCH', body: values })
    setNotice(t('admin.company_saved'))
    await reload()
  }

  const remove = async () => {
    setDeleting(true)
    setDeleteFailure('')
    try {
      await apiFetch(`/api/companies/${companyId}`, { method: 'DELETE' })
      navigate('/admin/companies', { replace: true })
    } catch (err) {
      setDeleteFailure(err.message || t('admin.action_failed'))
      setDeleting(false)
    }
  }

  // ---- New company ----
  if (isNew) {
    return (
      <PageShell title={t('admin.editor_new_title')} backTo="/admin/companies">
        <div style={stack}>
          <Section title={t('admin.section_details')}>
            <CompanyForm onSubmit={create} submitLabel={t('admin.new_company')} onCancel={() => navigate('/admin/companies')} />
          </Section>
          <p style={{ ...ui.muted, margin: 0 }}>{t('admin.save_first')}</p>
        </div>
      </PageShell>
    )
  }

  // ---- Existing company ----
  return (
    <PageShell title={company?.name || t('admin.editor_title')} backTo="/admin/companies">
      {loading && !company ? (
        <Skeleton lines={5} />
      ) : error && !company ? (
        <EmptyState title={t('admin.load_failed')} text={error}>
          <Button onClick={() => navigate('/admin/companies')}>{t('common.back')}</Button>
        </EmptyState>
      ) : company ? (
        <div style={stack}>
          <div aria-live="polite" style={ui.muted}>
            {notice}
          </div>

          <Section title={t('admin.section_details')}>
            <CompanyForm company={company} onSubmit={saveDetails} />
          </Section>

          <Section title={t('admin.section_logo')}>
            <LogoUpload companyId={company.id} currentUrl={company.logo_url || ''} onUploaded={() => reload()} />
          </Section>

          <Section title={t('admin.section_clients')}>
            <ClientAccessPicker companyId={company.id} value={company.clientIds || []} onSaved={() => reload()} />
          </Section>

          <Section title={t('admin.section_connectors')}>
            <p style={{ ...ui.muted, margin: 0 }}>{t('admin.connectors_text')}</p>
            <div>
              <Button variant="ghost" onClick={() => navigate('/admin/connectors')}>
                {t('admin.manage_connectors')}
              </Button>
            </div>
          </Section>

          <Section title={t('admin.section_danger')}>
            <div>
              <Button
                variant="danger"
                onClick={() => {
                  setDeleteFailure('')
                  setConfirmDelete(true)
                }}
              >
                {t('admin.delete_company')}
              </Button>
            </div>
          </Section>
        </div>
      ) : null}

      <Modal open={confirmDelete} onClose={() => (deleting ? null : setConfirmDelete(false))} title={t('admin.confirm_delete_company_title')}>
        <p style={{ marginTop: 0, overflowWrap: 'anywhere' }}>{t('admin.confirm_delete_company_text', { name: company?.name ?? '' })}</p>
        {deleteFailure && (
          <div role="alert" style={{ ...ui.errorText, marginBottom: 'var(--sp-3)' }}>
            {deleteFailure}
          </div>
        )}
        <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button variant="ghost" disabled={deleting} onClick={() => setConfirmDelete(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" loading={deleting} onClick={remove}>
            {t('admin.delete_company')}
          </Button>
        </div>
      </Modal>
    </PageShell>
  )
}
