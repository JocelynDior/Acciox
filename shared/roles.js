// shared/roles.js (Phase 2). Imported by the website AND the server, so both always agree.
export const ROLES = ['admin', 'accountant', 'bookkeeper', 'client']
export const STAFF_ROLES = ['admin', 'accountant', 'bookkeeper']
export const STATUS = ['pending', 'active', 'suspended'] // pending = waiting for admin approval

export const ROLE_HOME = { admin: '/admin', accountant: '/accountant', bookkeeper: '/bookkeeper', client: '/client' }

// Pages a PENDING user may open (everything else shows the lock and sends them to /pending-approval)
export const PENDING_ALLOWED = ['/pending-approval', '/messages', '/ai', '/settings', '/profile']
