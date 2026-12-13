// src/i18n/ns/legal.js (Phase 8, ONCE). English + Spanish text of Terms of Service, Privacy Policy and More info.
// The pages import this file directly and read legal[lang] (long text is easier as lists than as one word per key).
// Short labels can still be read as t('legal.back'). Spanish is drafted by Claude.
// IMPORTANT: this is a plain-language DRAFT. Have a lawyer review the Terms and Privacy text before real customers use Acciox.
const CONTACT = 'support@acciox.com'

export default {
  en: {
    back: 'Back',
    last_updated: 'Last updated: 13 December 2026',
    contact_label: 'Contact',
    contact_email: CONTACT,
    nav_terms: 'Terms of Service',
    nav_privacy: 'Privacy Policy',
    nav_more: 'More info',

    terms_title: 'Terms of Service',
    terms_sections: [
      { h: '1. Introduction', p: 'Acciox is an AI-assisted accounting platform for accountants, bookkeepers and their clients. It helps with categorising transactions, reconciliation, invoices, payroll, tax reports and financial insights. These Terms apply to everyone who uses Acciox: admins, accountants, bookkeepers and clients.' },
      { h: '2. Acceptance of Terms', p: 'By creating an account or using Acciox you agree to these Terms. If you do not agree, please do not register or use the platform.' },
      { h: '3. Accounts and roles', p: 'Acciox has four roles. Admins manage users, companies and AI settings. Accountants and bookkeepers work on the companies they are given or import. Clients see the companies shared with them and can message their accountant. You are responsible for keeping your login details safe and for everything done with your account.' },
      { h: '4. Account approval', p: 'Every new account starts as pending and an admin must approve it before it can use features. Until then you can only message the team and use the AI assistant. Acciox may refuse, suspend or remove any account.' },
      { h: '5. Your financial data', p: 'The financial data you or your accountant add to Acciox stays confidential. We use it to provide the service and do not sell it. We share it with other companies only where needed to run Acciox (for example our hosting and database providers, the AI provider, and Xero or QuickBooks when you connect them).' },
      { h: '6. AI suggestions', p: 'Acciox uses AI models to suggest categories, reconciliations, entries and answers. The AI only makes proposals. Nothing it suggests changes your books until a person with permission approves it. AI output can be wrong and is not professional financial, tax or legal advice. Please review it before you rely on it.' },
      { h: '7. Security', p: 'We protect data with sign-in checks, access rules that limit each person to their own companies, and encrypted connections. No system is completely secure, so please use a strong password and never share your login or an Admin key.' },
      { h: '8. Prohibited use', p: 'Do not use Acciox for fraud, to get into accounts or companies that are not yours, to change financial records dishonestly, to attack or overload the service, or for anything illegal. Breaking these rules can end your access immediately.' },
      { h: '9. Third-party services', p: 'If you connect Xero, QuickBooks or another service you also agree to that service’s terms. We are not responsible for the accuracy or availability of data that comes from them.' },
      { h: '10. Ending access', p: 'Admins can suspend or remove accounts. We may also suspend or end access if these Terms are broken. You can stop using Acciox at any time and ask us to delete your account.' },
      { h: '11. Limit of liability', p: 'Acciox is provided as it is. To the extent the law allows, Acciox and its makers are not responsible for decisions made or losses caused by relying on the platform or its AI output.' },
      { h: '12. Changes to these Terms', p: 'We may update these Terms. We will tell you about important changes in the app or by email. If you keep using Acciox after a change, you accept the new Terms.' },
    ],

    privacy_title: 'Privacy Policy',
    privacy_sections: [
      { h: '1. Who we are', p: 'Acciox is an AI-assisted accounting platform. This page explains what information we collect, why, who can see it, and what choices you have.' },
      { h: '2. What we collect', p: 'Account details (name, email, optional username, role and status), the financial records added to the companies you work with (transactions, invoices, accounts, payroll, tax reports and similar), messages you send inside Acciox, files you upload, and basic technical information needed to keep the service running and secure.' },
      { h: '3. Why we use it', p: 'To run your account, show you the right companies and data, produce reports, power the AI assistant, send notifications, keep a record of important actions, and protect the service from misuse.' },
      { h: '4. What the AI can see', p: 'When you use the AI assistant or the AI works on a company, it runs as you. It can only read the data that you are already allowed to see in Acciox, in the companies you can open, such as transactions, invoices, accounts and reports. It cannot see your password or an Admin key, and it cannot see companies you have no access to. The text it needs for a task is sent to our AI provider (currently Google Gemini) to produce an answer. The AI only makes proposals: it cannot change your books on its own, and a person must approve each proposal.' },
      { h: '5. Who else sees your data', p: 'Only people with access to a company can see its data: its client, the accountants and bookkeepers on it, and admins. Our service providers handle data only to run Acciox: hosting (Vercel and Render), the database and sign-in service (Supabase), the AI provider, and Xero or QuickBooks if you connect them. We do not sell your data.' },
      { h: '6. Keeping it safe', p: 'Each person can only reach their own companies, connections are encrypted, secrets are kept on the server and never in the browser, and important actions are recorded in an audit log. If you notice anything suspicious, contact us straight away.' },
      { h: '7. How long we keep it', p: 'We keep your data while your account is active and for as long as the law or legitimate accounting records require. You can ask us to delete your account and the personal data we are allowed to delete.' },
      { h: '8. Your choices', p: 'You can see and update your profile in Settings, choose your language and theme, and ask us to correct, export or delete your personal data by contacting us.' },
      { h: '9. Changes', p: 'We may update this policy. We will tell you about important changes in the app or by email.' },
    ],

    more_title: 'About Acciox',
    more_intro: 'Acciox helps accountants, bookkeepers and their clients keep company books accurate with less typing, while a person stays in charge of every change.',
    more_sections: [
      { h: 'Who it is for', p: 'Admins run the platform. Accountants and bookkeepers do the day-to-day work for companies. Clients see their own company, ask questions and message their accountant.' },
      { h: 'What it does', p: 'Acciox brings in transactions, suggests categories, helps match bank lines to invoices, tracks invoices, payroll and staff expenses, prepares financial and tax reports, and answers questions about your numbers.' },
      { h: 'How the AI works', p: 'The AI suggests. It never changes your books by itself. Every suggestion appears as a proposal that a person reviews and approves or rejects, and every decision is recorded.' },
      { h: 'Getting access', p: 'Create an account and an admin will review it. Once approved you can use every feature that fits your role. While you wait, you can message the team and use the AI assistant.' },
      { h: 'Need help?', p: 'Write to us at support@acciox.com and we will get back to you.' },
    ],
  },

  es: {
    back: 'Atrás',
    last_updated: 'Última actualización: 13 de diciembre de 2026',
    contact_label: 'Contacto',
    contact_email: CONTACT,
    nav_terms: 'Términos de servicio',
    nav_privacy: 'Política de privacidad',
    nav_more: 'Más información',

    terms_title: 'Términos de servicio',
    terms_sections: [
      { h: '1. Introducción', p: 'Acciox es una plataforma de contabilidad asistida por IA para contadores, tenedores de libros y sus clientes. Ayuda a clasificar transacciones, conciliar, gestionar facturas, nómina, informes de impuestos y análisis financieros. Estos Términos se aplican a todas las personas que usan Acciox: administradores, contadores, tenedores de libros y clientes.' },
      { h: '2. Aceptación de los Términos', p: 'Al crear una cuenta o usar Acciox aceptas estos Términos. Si no estás de acuerdo, no te registres ni uses la plataforma.' },
      { h: '3. Cuentas y roles', p: 'Acciox tiene cuatro roles. Los administradores gestionan usuarios, empresas y ajustes de IA. Los contadores y tenedores de libros trabajan en las empresas que se les asignan o importan. Los clientes ven las empresas compartidas con ellos y pueden escribir a su contador. Eres responsable de proteger tus datos de acceso y de todo lo que se haga con tu cuenta.' },
      { h: '4. Aprobación de cuentas', p: 'Toda cuenta nueva empieza como pendiente y un administrador debe aprobarla antes de que pueda usar las funciones. Mientras tanto solo puedes escribir al equipo y usar el asistente de IA. Acciox puede rechazar, suspender o eliminar cualquier cuenta.' },
      { h: '5. Tus datos financieros', p: 'Los datos financieros que tú o tu contador añaden a Acciox son confidenciales. Los usamos para prestar el servicio y no los vendemos. Solo los compartimos con otras empresas cuando es necesario para que Acciox funcione (por ejemplo, nuestros proveedores de alojamiento y base de datos, el proveedor de IA y Xero o QuickBooks si los conectas).' },
      { h: '6. Sugerencias de IA', p: 'Acciox usa modelos de IA para sugerir categorías, conciliaciones, asientos y respuestas. La IA solo hace propuestas. Nada de lo que sugiere cambia tus libros hasta que una persona con permiso lo aprueba. La IA puede equivocarse y no es asesoramiento financiero, fiscal ni legal profesional. Revísala antes de confiar en ella.' },
      { h: '7. Seguridad', p: 'Protegemos los datos con controles de inicio de sesión, reglas de acceso que limitan a cada persona a sus propias empresas y conexiones cifradas. Ningún sistema es completamente seguro, así que usa una contraseña fuerte y nunca compartas tu acceso ni una clave de administrador.' },
      { h: '8. Uso prohibido', p: 'No uses Acciox para fraude, para entrar en cuentas o empresas que no son tuyas, para alterar registros financieros de forma deshonesta, para atacar o saturar el servicio ni para nada ilegal. Incumplir estas normas puede terminar tu acceso de inmediato.' },
      { h: '9. Servicios de terceros', p: 'Si conectas Xero, QuickBooks u otro servicio, también aceptas sus términos. No somos responsables de la exactitud ni de la disponibilidad de los datos que provienen de ellos.' },
      { h: '10. Fin del acceso', p: 'Los administradores pueden suspender o eliminar cuentas. También podemos suspender o terminar el acceso si se incumplen estos Términos. Puedes dejar de usar Acciox en cualquier momento y pedirnos que eliminemos tu cuenta.' },
      { h: '11. Limitación de responsabilidad', p: 'Acciox se ofrece tal como es. En la medida que permita la ley, Acciox y sus creadores no son responsables de decisiones tomadas ni de pérdidas causadas por confiar en la plataforma o en lo que produce la IA.' },
      { h: '12. Cambios en estos Términos', p: 'Podemos actualizar estos Términos. Te avisaremos de los cambios importantes en la aplicación o por correo. Si sigues usando Acciox después de un cambio, aceptas los nuevos Términos.' },
    ],

    privacy_title: 'Política de privacidad',
    privacy_sections: [
      { h: '1. Quiénes somos', p: 'Acciox es una plataforma de contabilidad asistida por IA. Esta página explica qué información recopilamos, para qué, quién puede verla y qué opciones tienes.' },
      { h: '2. Qué recopilamos', p: 'Datos de la cuenta (nombre, correo, nombre de usuario opcional, rol y estado), los registros financieros añadidos a las empresas con las que trabajas (transacciones, facturas, cuentas, nómina, informes de impuestos y similares), los mensajes que envías dentro de Acciox, los archivos que subes y la información técnica básica necesaria para mantener el servicio en marcha y seguro.' },
      { h: '3. Para qué la usamos', p: 'Para gestionar tu cuenta, mostrarte las empresas y datos correctos, generar informes, hacer funcionar el asistente de IA, enviar notificaciones, guardar un registro de las acciones importantes y proteger el servicio contra usos indebidos.' },
      { h: '4. Qué puede ver la IA', p: 'Cuando usas el asistente de IA o la IA trabaja en una empresa, actúa como tú. Solo puede leer los datos que ya tienes permitido ver en Acciox, en las empresas que puedes abrir, como transacciones, facturas, cuentas e informes. No puede ver tu contraseña ni una clave de administrador, ni las empresas a las que no tienes acceso. El texto que necesita para una tarea se envía a nuestro proveedor de IA (actualmente Google Gemini) para producir una respuesta. La IA solo hace propuestas: no puede cambiar tus libros por sí sola y una persona debe aprobar cada propuesta.' },
      { h: '5. Quién más ve tus datos', p: 'Solo las personas con acceso a una empresa pueden ver sus datos: su cliente, los contadores y tenedores de libros asignados y los administradores. Nuestros proveedores de servicios tratan los datos únicamente para hacer funcionar Acciox: alojamiento (Vercel y Render), base de datos e inicio de sesión (Supabase), el proveedor de IA y Xero o QuickBooks si los conectas. No vendemos tus datos.' },
      { h: '6. Cómo los protegemos', p: 'Cada persona solo accede a sus propias empresas, las conexiones están cifradas, los secretos se guardan en el servidor y nunca en el navegador, y las acciones importantes quedan en un registro de auditoría. Si notas algo sospechoso, contáctanos de inmediato.' },
      { h: '7. Cuánto tiempo los guardamos', p: 'Guardamos tus datos mientras tu cuenta esté activa y durante el tiempo que exijan la ley o los registros contables legítimos. Puedes pedirnos que eliminemos tu cuenta y los datos personales que podamos eliminar.' },
      { h: '8. Tus opciones', p: 'Puedes ver y actualizar tu perfil en Ajustes, elegir tu idioma y tema, y pedirnos que corrijamos, exportemos o eliminemos tus datos personales escribiéndonos.' },
      { h: '9. Cambios', p: 'Podemos actualizar esta política. Te avisaremos de los cambios importantes en la aplicación o por correo.' },
    ],

    more_title: 'Acerca de Acciox',
    more_intro: 'Acciox ayuda a contadores, tenedores de libros y sus clientes a mantener la contabilidad de las empresas al día con menos trabajo manual, mientras una persona sigue al mando de cada cambio.',
    more_sections: [
      { h: 'Para quién es', p: 'Los administradores gestionan la plataforma. Los contadores y tenedores de libros hacen el trabajo diario de las empresas. Los clientes ven su propia empresa, hacen preguntas y escriben a su contador.' },
      { h: 'Qué hace', p: 'Acciox importa transacciones, sugiere categorías, ayuda a emparejar movimientos bancarios con facturas, controla facturas, nómina y gastos del personal, prepara informes financieros y de impuestos, y responde preguntas sobre tus cifras.' },
      { h: 'Cómo funciona la IA', p: 'La IA sugiere. Nunca cambia tus libros por sí sola. Cada sugerencia aparece como una propuesta que una persona revisa y aprueba o rechaza, y cada decisión queda registrada.' },
      { h: 'Cómo obtener acceso', p: 'Crea una cuenta y un administrador la revisará. Una vez aprobada podrás usar todas las funciones de tu rol. Mientras esperas, puedes escribir al equipo y usar el asistente de IA.' },
      { h: '¿Necesitas ayuda?', p: 'Escríbenos a support@acciox.com y te responderemos.' },
    ],
  },
}
