// src/i18n/ns/dashboard.js (Phase 9, ONCE). Words for the home-screen panels and tiles.
// Use as t('dashboard.approve'). Spanish is drafted by Claude: have a Spanish speaker check it before launch.
export default {
  en: {
    // Shared
    view_all: 'View all',
    last_updated: 'Last updated {date}',
    pending_proposals: '{n} proposals waiting',
    your_companies: 'Your companies',

    // Admin home
    stat_pending_approvals: 'Waiting for approval',
    stat_staff: 'Staff',
    staff_hint: '{admin} admin, {accountant} accountant, {bookkeeper} bookkeeper',
    stat_clients: 'Clients',
    stat_companies: 'Companies',
    stat_proposals: 'Proposals to review',
    stat_connectors: 'Connectors needing attention',

    // Pending approvals panel
    pending_approvals: 'Waiting for approval',
    no_pending: 'No sign-ups are waiting.',
    role_client: 'Client',
    approve: 'Approve',
    delete: 'Delete',
    confirm_delete_title: 'Delete this sign-up?',
    confirm_delete_text: 'This removes the account for {name}. This cannot be undone.',
    action_failed: 'That did not work. Please try again.',

    // Proposals panel
    recent_proposals: 'Latest proposals',
    no_proposals: 'Nothing to review',
    no_proposals_text: 'New AI proposals will show up here for you to approve or reject.',

    // Companies panels
    no_client_companies: 'No companies yet',
    no_client_companies_text: 'When your accountant shares a company with you, it will appear here.',
    no_staff_companies: 'No companies yet',
    no_staff_companies_text: 'Import a company to start working on its books.',
  },
  es: {
    view_all: 'Ver todo',
    last_updated: 'Actualizado el {date}',
    pending_proposals: '{n} propuestas en espera',
    your_companies: 'Tus empresas',

    stat_pending_approvals: 'Pendientes de aprobación',
    stat_staff: 'Personal',
    staff_hint: '{admin} admin, {accountant} contadores, {bookkeeper} tenedores de libros',
    stat_clients: 'Clientes',
    stat_companies: 'Empresas',
    stat_proposals: 'Propuestas por revisar',
    stat_connectors: 'Conectores que necesitan atención',

    pending_approvals: 'Pendientes de aprobación',
    no_pending: 'No hay registros en espera.',
    role_client: 'Cliente',
    approve: 'Aprobar',
    delete: 'Eliminar',
    confirm_delete_title: '¿Eliminar este registro?',
    confirm_delete_text: 'Esto elimina la cuenta de {name}. No se puede deshacer.',
    action_failed: 'No funcionó. Inténtalo de nuevo.',

    recent_proposals: 'Últimas propuestas',
    no_proposals: 'Nada que revisar',
    no_proposals_text: 'Las nuevas propuestas de la IA aparecerán aquí para que las apruebes o rechaces.',

    no_client_companies: 'Aún no hay empresas',
    no_client_companies_text: 'Cuando tu contador comparta una empresa contigo, aparecerá aquí.',
    no_staff_companies: 'Aún no hay empresas',
    no_staff_companies_text: 'Importa una empresa para empezar a trabajar en su contabilidad.',
  },
}
