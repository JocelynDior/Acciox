// src/components/accounting/AccountTree.jsx (Phase 14, ONCE)
// The chart of accounts as an expandable tree, plus the dialog that adds or edits one account.
//   <AccountTree accounts={accounts} readOnly onAdd={(parent|null) => ...} onEdit={(account) => ...} />
//   <AccountForm key={...} open account={acc|null} parent={acc|null} accounts={accounts} busy error onSave={(payload) => ...} onClose />
// Account: { id, code, name, type, parent_id }. Accounts whose parent is missing are shown at the top level.
// New account payload: { code, name, type, parentId }. Edit sends only what changed (and does nothing when nothing changed).
// Type is always shown as a word, never by colour alone.
import React, { useMemo, useState } from 'react'
import { useI18n } from '../../i18n'
import Button from '../shared/Button'
import EmptyState from '../shared/EmptyState'
import FormField from '../shared/FormField'
import Modal from '../shared/Modal'
import { ui } from '../../styles/ui'

export const ACCOUNT_TYPES = ['asset', 'liability', 'equity', 'income', 'expense']

const byCode = (a, b) => String(a.code).localeCompare(String(b.code), undefined, { numeric: true })

// [{ ...account, children: [...] }] roots first, everything sorted by code
export function buildTree(accounts) {
  const ids = new Set(accounts.map((a) => a.id))
  const kids = new Map()
  for (const a of accounts) {
    const key = a.parent_id && ids.has(a.parent_id) && a.parent_id !== a.id ? a.parent_id : null
    if (!kids.has(key)) kids.set(key, [])
    kids.get(key).push(a)
  }
  const seen = new Set()
  const grow = (key) =>
    (kids.get(key) ?? [])
      .sort(byCode)
      .filter((a) => !seen.has(a.id) && seen.add(a.id))
      .map((a) => ({ ...a, children: grow(a.id) }))
  return grow(null)
}

// ids of an account and everything under it (an account cannot be moved under itself or its own children)
export function descendantIds(accounts, id) {
  const out = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const a of accounts) if (a.parent_id && out.has(a.parent_id) && !out.has(a.id)) (out.add(a.id), (grew = true))
  }
  return out
}

function Node({ node, depth, readOnly, onAdd, onEdit, openIds, toggle, typeWord }) {
  const { t } = useI18n()
  const hasKids = node.children.length > 0
  const open = openIds.has(node.id)
  return (
    <li>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', flexWrap: 'wrap', padding: 'var(--sp-2) var(--sp-3)', paddingInlineStart: `calc(var(--sp-3) + ${depth} * var(--sp-4))`, borderBottom: '1px solid var(--border)' }}>
        {hasKids ? (
          <button type="button" onClick={() => toggle(node.id)} aria-expanded={open} aria-label={`${open ? t('accounting.acc_collapse') : t('accounting.acc_expand')}: ${node.name}`} style={{ font: 'inherit', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--fg)', width: '2rem', minHeight: '2rem' }}>
            <span aria-hidden="true">{open ? '▾' : '▸'}</span>
          </button>
        ) : (
          <span style={{ width: '2rem' }} aria-hidden="true" />
        )}
        <span style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--fg-muted)', minWidth: '4rem' }}>{node.code}</span>
        <span style={{ flex: '1 1 10rem', minWidth: 0, overflowWrap: 'anywhere' }}>
          <strong>{node.name}</strong>
          {hasKids && <span style={{ color: 'var(--fg-subtle)', fontSize: 'var(--fs-sm)' }}> · {t('accounting.acc_children', { count: node.children.length })}</span>}
        </span>
        <span style={{ fontSize: 'var(--fs-sm)', color: 'var(--fg-muted)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '0 var(--sp-2)' }}>{typeWord(node.type)}</span>
        {!readOnly && (
          <span style={{ display: 'flex', gap: 'var(--sp-1)', flexWrap: 'wrap' }}>
            <Button variant="ghost" onClick={() => onEdit?.(node)} aria-label={`${t('accounting.edit')}: ${node.name}`}>
              {t('accounting.edit')}
            </Button>
            <Button variant="ghost" onClick={() => onAdd?.(node)} aria-label={`${t('accounting.acc_add_child')}: ${node.name}`}>
              {t('accounting.acc_add_child')}
            </Button>
          </span>
        )}
      </div>
      {hasKids && open && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {node.children.map((c) => (
            <Node key={c.id} node={c} depth={depth + 1} readOnly={readOnly} onAdd={onAdd} onEdit={onEdit} openIds={openIds} toggle={toggle} typeWord={typeWord} />
          ))}
        </ul>
      )}
    </li>
  )
}

export default function AccountTree({ accounts = [], readOnly = false, onAdd, onEdit }) {
  const { t } = useI18n()
  const tree = useMemo(() => buildTree(accounts), [accounts])
  // top-level accounts start open; the rest start closed
  const [openIds, setOpenIds] = useState(() => new Set(tree.map((n) => n.id)))
  const toggle = (id) =>
    setOpenIds((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  const typeWord = (type) => (ACCOUNT_TYPES.includes(type) ? t(`accounting.acc_type_${type}`) : t('accounting.acc_type_other', { type: String(type ?? '') }))

  if (accounts.length === 0)
    return (
      <EmptyState icon="🗂️" title={t('accounting.acc_empty_title')} text={t('accounting.acc_empty_text')}>
        {!readOnly && <Button onClick={() => onAdd?.(null)}>{t('accounting.acc_add')}</Button>}
      </EmptyState>
    )
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
      {tree.map((n) => (
        <Node key={n.id} node={n} depth={0} readOnly={readOnly} onAdd={onAdd} onEdit={onEdit} openIds={openIds} toggle={toggle} typeWord={typeWord} />
      ))}
    </ul>
  )
}

export function validateAccount(v) {
  const e = {}
  if (!String(v.code ?? '').trim()) e.code = 'acc_err_code'
  if (!String(v.name ?? '').trim()) e.name = 'acc_err_name'
  if (!ACCOUNT_TYPES.includes(v.type)) e.type = 'acc_err_type'
  return e
}

// new: everything; edit: only the changed fields, or null when nothing changed
export function buildAccountPayload(v, original) {
  const next = { code: String(v.code).trim(), name: String(v.name).trim(), type: v.type, parentId: v.parentId || null }
  if (!original) return next
  const was = { code: original.code, name: original.name, type: original.type, parentId: original.parent_id ?? null }
  const diff = Object.fromEntries(Object.entries(next).filter(([k, val]) => val !== was[k]))
  return Object.keys(diff).length ? diff : null
}

export function AccountForm({ open = true, account = null, parent = null, accounts = [], busy = false, error = '', onSave, onClose }) {
  const { t } = useI18n()
  const [v, setV] = useState(() => ({ code: account?.code ?? '', name: account?.name ?? '', type: account?.type ?? parent?.type ?? '', parentId: account ? account.parent_id ?? '' : parent?.id ?? '' }))
  const [submitted, setSubmitted] = useState(false)
  const errors = validateAccount(v)
  const payload = Object.keys(errors).length ? null : buildAccountPayload(v, account)
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }))
  const blocked = useMemo(() => (account ? descendantIds(accounts, account.id) : new Set()), [accounts, account])
  const parents = useMemo(() => accounts.filter((a) => !blocked.has(a.id)).sort(byCode), [accounts, blocked])
  const unchanged = Boolean(account) && !Object.keys(errors).length && payload === null

  const submit = (e) => {
    e.preventDefault()
    setSubmitted(true)
    if (busy || !payload) return
    onSave?.(payload)
  }
  const err = (k) => (submitted && errors[k] ? t(`accounting.${errors[k]}`) : undefined)

  return (
    <Modal open={open} onClose={onClose} title={account ? t('accounting.acc_edit') : t('accounting.acc_new')} dismissable={!busy}>
      <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
        <FormField label={t('accounting.acc_code')} required error={err('code')}>
          <input value={v.code} onChange={set('code')} maxLength={30} style={ui.input} />
        </FormField>
        <FormField label={t('accounting.acc_name')} required error={err('name')}>
          <input value={v.name} onChange={set('name')} maxLength={120} style={ui.input} />
        </FormField>
        <FormField label={t('accounting.acc_type')} required error={err('type')}>
          <select value={v.type} onChange={set('type')} style={ui.input}>
            <option value="">{t('accounting.imp_col_choose')}</option>
            {ACCOUNT_TYPES.map((x) => (
              <option key={x} value={x}>
                {t(`accounting.acc_type_${x}`)}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label={t('accounting.acc_parent')}>
          <select value={v.parentId} onChange={set('parentId')} style={ui.input}>
            <option value="">{t('accounting.acc_parent_none')}</option>
            {parents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.code} · {a.name}
              </option>
            ))}
          </select>
        </FormField>
        {error && (
          <div role="alert" style={{ padding: 'var(--sp-3)', border: '1.5px dashed var(--pink)', borderRadius: 'var(--radius-md)' }}>
            <span aria-hidden="true">! </span>
            {error}
          </div>
        )}
        <div style={{ display: 'flex', gap: 'var(--sp-2)', justifyContent: 'flex-end' }}>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t('accounting.cancel')}
          </Button>
          <Button type="submit" loading={busy} disabled={unchanged}>
            {busy ? t('accounting.saving') : t('accounting.save')}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
