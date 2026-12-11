// src/config/roleFeatures.js (Phase 2, written ONCE). locked = true: shows a lock until an admin approves the account.
export const ROLE_FEATURES = {
  client: {
    circles: [
      { page: 'my_company', route: '/client/company', locked: true, icon: 'my-company' },
      { page: 'reports', route: '/client/reports', locked: true, icon: 'reports' },
      { page: 'advice', route: '/client/advice', locked: true, icon: 'financial-advice' },
      { page: 'ai', route: '/ai', locked: false, icon: 'ai-assistant' },
      { page: 'calculator', route: '/calculator', locked: true, icon: 'calculator' },
      { page: 'help', route: '/help', locked: true, icon: 'help' },
    ],
  },
  accountant: {
    circles: [
      { page: 'proposals', route: '/proposals', locked: true, icon: 'proposals' },
      { page: 'companies', route: '/companies', locked: true, icon: 'companies' },
      { page: 'tax_reports', route: '/tax-reports', locked: true, icon: 'tax-reports' },
      { page: 'spreadsheet', route: '/spreadsheet', locked: true, icon: 'spreadsheet' },
      { page: 'sync', route: '/sync', locked: true, icon: 'connectors' },
      { page: 'ai', route: '/ai', locked: false, icon: 'ai-assistant' },
      { page: 'calculator', route: '/calculator', locked: true, icon: 'calculator' },
      { page: 'help', route: '/help', locked: true, icon: 'help' },
    ],
  },
  bookkeeper: {
    circles: [
      { page: 'proposals', route: '/proposals', locked: true, icon: 'proposals' },
      { page: 'companies', route: '/companies', locked: true, icon: 'companies' },
      { page: 'tax_reports', route: '/tax-reports', locked: true, icon: 'tax-reports' },
      { page: 'spreadsheet', route: '/spreadsheet', locked: true, icon: 'spreadsheet' },
      { page: 'sync', route: '/sync', locked: true, icon: 'connectors' },
      { page: 'ai', route: '/ai', locked: false, icon: 'ai-assistant' },
      { page: 'calculator', route: '/calculator', locked: true, icon: 'calculator' },
      { page: 'help', route: '/help', locked: true, icon: 'help' },
    ],
  },
  admin: {
    circles: [
      { page: 'pending', route: '/admin/users?tab=pending', locked: false, icon: 'pending-approvals' },
      { page: 'users', route: '/admin/users', locked: false, icon: 'users' },
      { page: 'companies', route: '/admin/companies', locked: false, icon: 'company-management' },
      { page: 'connectors', route: '/admin/connectors', locked: false, icon: 'connectors' },
      { page: 'tax_reports', route: '/tax-reports', locked: false, icon: 'tax-reports' },
      { page: 'proposals', route: '/proposals', locked: false, icon: 'proposals' },
      { page: 'audit', route: '/admin/audit', locked: false, icon: 'audit-log' },
      { page: 'ai_settings', route: '/admin/ai-settings', locked: false, icon: 'ai-settings' },
      { page: 'stats', route: '/admin/stats', locked: false, icon: 'platform-stats' },
      { page: 'calculator', route: '/calculator', locked: false, icon: 'calculator' },
      { page: 'ai', route: '/ai', locked: false, icon: 'ai-assistant' },
      { page: 'help', route: '/help', locked: false, icon: 'help' },
    ],
  },
}

export const COMPANY_FEATURES = [ // circles on /company/:companyId (replace :companyId at run time)
  { page: 'dashboard', route: '/company/:companyId/dashboard', icon: 'company-dashboard' },
  { page: 'transactions', route: '/company/:companyId/transactions', icon: 'transactions' },
  { page: 'reconciliation', route: '/company/:companyId/reconciliation', icon: 'reconciliation' },
  { page: 'invoices', route: '/company/:companyId/invoices', icon: 'invoices' },
  { page: 'payroll', route: '/company/:companyId/payroll', icon: 'payroll' },
  { page: 'expenses', route: '/company/:companyId/expenses', icon: 'staff-expenses' },
  { page: 'accounts', route: '/company/:companyId/accounts', icon: 'accounts' },
  { page: 'tax', route: '/company/:companyId/tax', icon: 'tax' },
  { page: 'reports', route: '/company/:companyId/reports', icon: 'reports' },
  { page: 'chat', route: '/company/:companyId/chat', icon: 'company-chat' },
]

export const BOTTOM_BAR = [ // same for every role; Home goes to that role's own home
  { page: 'home', route: '/home', icon: 'home', locked: false },
  { page: 'messages', route: '/messages', icon: 'messages', locked: false },
  { page: 'settings', route: '/settings', icon: 'settings', locked: false },
  { page: 'profile', route: '/profile', icon: 'profile', locked: false },
]
