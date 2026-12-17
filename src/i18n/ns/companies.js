// src/i18n/ns/companies.js (Phase 11, ONCE). Words for the staff company pages: companies list, import window, company workspace.
// Use as t('companies.import_title'). Spanish is drafted by Claude: have a Spanish speaker check it before launch.
// Circle names in a company workspace reuse t('shell.f_dashboard') ... and tax / sync words reuse admin.* and connectors.*.
export default {
  en: {
    action_failed: 'That did not work. Please try again.',

    // Companies list
    title: 'Companies',
    intro: 'The companies you work on. Import one to add it to your menu and open its books.',
    search_placeholder: 'Search your companies',
    import_company: 'Import a company',
    available_count: '{n} available to import',
    none_title: 'You have not imported any companies yet',
    none_text: 'Import a company to add it to your menu and open its books.',
    remove: 'Remove',
    remove_title: 'Remove {name}?',
    remove_text: 'This only takes it off your own list. The company and all its data stay as they are, and you can import it again later.',
    removed_toast: '{name} removed from your companies.',

    // Import window
    import_title: 'Import a company',
    import_search: 'Search companies',
    import_button: 'Import',
    imported_toast: '{name} added to your companies.',
    done: 'Done',
    nothing_to_import: 'Nothing left to import',
    nothing_to_import_text: 'Every company is already on your list, or none have been created yet.',

    // Company workspace
    not_found: 'Company not found',
    not_found_text: 'This company is not on your list. Import it from the Companies page first.',
    go_to_companies: 'Go to companies',
    connections: 'Connections',
  },
  es: {
    action_failed: 'No funcionó. Inténtalo de nuevo.',

    title: 'Empresas',
    intro: 'Las empresas con las que trabajas. Importa una para añadirla a tu menú y abrir su contabilidad.',
    search_placeholder: 'Buscar en tus empresas',
    import_company: 'Importar una empresa',
    available_count: '{n} disponibles para importar',
    none_title: 'Aún no has importado ninguna empresa',
    none_text: 'Importa una empresa para añadirla a tu menú y abrir su contabilidad.',
    remove: 'Quitar',
    remove_title: '¿Quitar {name}?',
    remove_text: 'Esto solo la quita de tu propia lista. La empresa y todos sus datos se quedan como están, y puedes importarla de nuevo más tarde.',
    removed_toast: '{name} se quitó de tus empresas.',

    import_title: 'Importar una empresa',
    import_search: 'Buscar empresas',
    import_button: 'Importar',
    imported_toast: '{name} se añadió a tus empresas.',
    done: 'Listo',
    nothing_to_import: 'No queda nada por importar',
    nothing_to_import_text: 'Todas las empresas ya están en tu lista, o aún no se ha creado ninguna.',

    not_found: 'Empresa no encontrada',
    not_found_text: 'Esta empresa no está en tu lista. Impórtala primero desde la página de Empresas.',
    go_to_companies: 'Ir a empresas',
    connections: 'Conexiones',
  },
}
