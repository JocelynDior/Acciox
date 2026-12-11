// src/config/icons.manifest.js (Phase 2, ONCE). The SVG files themselves arrive in Phase 19.
// Icon.jsx and FeatureIcon.jsx draw a plain empty circle if a file is missing, so nothing breaks before Phase 19.
export const FEATURE_ICONS = [
  'home', 'messages', 'settings', 'profile', 'my-company', 'reports', 'financial-advice', 'ai-assistant',
  'calculator', 'help', 'proposals', 'companies', 'tax-reports', 'spreadsheet', 'connectors', 'pending-approvals',
  'users', 'company-management', 'audit-log', 'ai-settings', 'platform-stats', 'company-dashboard', 'transactions',
  'reconciliation', 'invoices', 'payroll', 'staff-expenses', 'accounts', 'tax', 'company-chat',
]

export const UI_ICONS = [
  'menu', 'close', 'bell', 'search', 'plus', 'trash', 'edit', 'check', 'reject', 'chevron-down', 'chevron-right',
  'upload', 'download', 'eye', 'link', 'lock', 'info', 'warning', 'filter', 'refresh', 'send', 'attach', 'copy',
  'logout', 'shield', 'key', 'more', 'sun', 'moon', 'device', 'sparkle', 'bank',
]

export const featureIconUrl = (name) => `/icons/features/${name}.svg`
export const uiIconUrl = (name) => `/icons/ui/${name}.svg`
