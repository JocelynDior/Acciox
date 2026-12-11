// src/i18n/languages.js (Phase 2, ONCE). English and Spanish only.
// code     = what is saved on the device and in profiles.preferred_language
// name     = shown in the language picker, in the language itself
// htmlLang = written to <html lang>
// fallback = language used for a word that is missing (always English)
export const LANGUAGES = [
  { code: 'en', name: 'English', englishName: 'English', htmlLang: 'en', fallback: 'en' },
  { code: 'es', name: 'Español', englishName: 'Spanish', htmlLang: 'es', fallback: 'en' },
]

export const DEFAULT_LANGUAGE = 'en'

export const isSupportedLanguage = (code) => LANGUAGES.some((l) => l.code === code)

export const getLanguage = (code) => LANGUAGES.find((l) => l.code === code) || LANGUAGES[0]
