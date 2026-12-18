// src/i18n/ns/ai.js (Phase 12, ONCE). Words for the AI chat, the "Ask Acciox" button and the AI indicator.
// Use as t('ai.placeholder'). Spanish is drafted by Claude: have a Spanish speaker check it before launch.
// Tool words: one "tool_<name>" per tool the AI has. A tool added in a later phase works without one (tool_other).
export default {
  en: {
    // Page
    title: 'Ask Acciox',
    subtitle: 'Your assistant for the app, calculations and your companies',
    intro_title: 'How can I help?',
    intro_text: 'Ask how something works, do a quick calculation, or ask about one of your companies.',
    intro_pending_text: 'Your account is waiting for approval. Until then I can only answer questions about using Acciox.',
    suggest_app: 'What can I do in Acciox?',
    suggest_calc: 'What is the monthly payment on a 500,000 loan at 11% over 20 years?',
    suggest_company: 'How is my company doing this month?',
    loading_history: 'Loading your conversation...',
    empty: 'No messages yet.',

    // Composer
    placeholder: 'Type your question',
    send: 'Send',
    stop: 'Stop',
    too_long: 'Messages can be up to {max} characters.',
    disclaimer: 'The assistant can make mistakes, so check important numbers. It can only suggest changes. A person must approve them.',

    // Messages
    you: 'You',
    assistant: 'Acciox',
    thinking: 'Thinking...',
    stopped: 'Stopped.',

    // Tools
    tool_get_company_summary: 'Looking at the company figures',
    tool_calculate: 'Calculating',
    tool_propose_change: 'Preparing a suggestion for review',
    tool_list_users: 'Looking up people',
    tool_list_companies: 'Looking up companies',
    tool_propose_company_change: 'Preparing a company change for review',
    tool_propose_user_action: 'Preparing an account change for review',
    tool_other: 'Using {name}',
    tool_done: 'Done',
    tool_failed: 'Did not work',

    // Proposals made during an answer
    proposals_created_one: '1 suggestion sent for review',
    proposals_created_many: '{count} suggestions sent for review',
    view_proposals: 'Review suggestions',
    confidence: '{score}% confident',
    low_confidence: 'Low confidence. Check this one carefully.',

    // Errors
    error_generic: 'The assistant could not answer. Please try again.',
    error_not_configured: 'The assistant is not set up yet. Please ask an administrator.',
    error_rate: 'You are asking too fast. Please wait a moment and try again.',
    error_network: 'Cannot reach the server. It may be waking up, please try again in a moment.',
    error_cut_short: 'The answer was cut short. Please try again.',
    retry: 'Try again',

    // Floating button and panel
    launcher_open: 'Ask Acciox',
    launcher_close: 'Close',
    launcher_title: 'Ask Acciox',
    launcher_open_full: 'Open full chat',

    // Indicator (shows when the assistant is working)
    indicator_working: 'The assistant is working',
    indicator_idle: 'The assistant is ready',
  },
  es: {
    title: 'Pregunta a Acciox',
    subtitle: 'Tu asistente para la aplicación, los cálculos y tus empresas',
    intro_title: '¿En qué puedo ayudarte?',
    intro_text: 'Pregunta cómo funciona algo, haz un cálculo rápido o consulta sobre una de tus empresas.',
    intro_pending_text: 'Tu cuenta está esperando aprobación. Hasta entonces solo puedo responder preguntas sobre cómo usar Acciox.',
    suggest_app: '¿Qué puedo hacer en Acciox?',
    suggest_calc: '¿Cuál es la cuota mensual de un préstamo de 500,000 al 11% a 20 años?',
    suggest_company: '¿Cómo va mi empresa este mes?',
    loading_history: 'Cargando tu conversación...',
    empty: 'Aún no hay mensajes.',

    placeholder: 'Escribe tu pregunta',
    send: 'Enviar',
    stop: 'Detener',
    too_long: 'Los mensajes pueden tener hasta {max} caracteres.',
    disclaimer: 'El asistente puede equivocarse, así que revisa las cifras importantes. Solo puede sugerir cambios. Una persona debe aprobarlos.',

    you: 'Tú',
    assistant: 'Acciox',
    thinking: 'Pensando...',
    stopped: 'Detenido.',

    tool_get_company_summary: 'Revisando las cifras de la empresa',
    tool_calculate: 'Calculando',
    tool_propose_change: 'Preparando una sugerencia para revisión',
    tool_list_users: 'Buscando personas',
    tool_list_companies: 'Buscando empresas',
    tool_propose_company_change: 'Preparando un cambio de empresa para revisión',
    tool_propose_user_action: 'Preparando un cambio de cuenta para revisión',
    tool_other: 'Usando {name}',
    tool_done: 'Listo',
    tool_failed: 'No funcionó',

    proposals_created_one: '1 sugerencia enviada para revisión',
    proposals_created_many: '{count} sugerencias enviadas para revisión',
    view_proposals: 'Revisar sugerencias',
    confidence: '{score}% de confianza',
    low_confidence: 'Confianza baja. Revisa esta con cuidado.',

    error_generic: 'El asistente no pudo responder. Inténtalo de nuevo.',
    error_not_configured: 'El asistente aún no está configurado. Pregunta a un administrador.',
    error_rate: 'Estás preguntando muy rápido. Espera un momento e inténtalo de nuevo.',
    error_network: 'No se puede conectar con el servidor. Puede estar iniciándose, inténtalo de nuevo en un momento.',
    error_cut_short: 'La respuesta se cortó. Inténtalo de nuevo.',
    retry: 'Intentar de nuevo',

    launcher_open: 'Pregunta a Acciox',
    launcher_close: 'Cerrar',
    launcher_title: 'Pregunta a Acciox',
    launcher_open_full: 'Abrir el chat completo',

    indicator_working: 'El asistente está trabajando',
    indicator_idle: 'El asistente está listo',
  },
}
