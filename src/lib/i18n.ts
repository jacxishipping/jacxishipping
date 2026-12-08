import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// Import language resources
import en from '../locales/en/common.json';
import dr from '../locales/dr/common.json';
import ps from '../locales/ps/common.json';

const RTL_LANGUAGES = new Set(['dr', 'ps']);
export const LANGUAGE_STORAGE_KEY = 'jacxi-language';

/** Keep <html lang/dir> in sync with the active UI language (dr/ps are RTL). */
export function applyDocumentLanguage(language: string) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = language;
  document.documentElement.dir = RTL_LANGUAGES.has(language) ? 'rtl' : 'ltr';
}

const resources = {
  en: {
    translation: en,
  },
  dr: {
    translation: dr,
  },
  ps: {
    translation: ps,
  },
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: 'en', // default language
    fallbackLng: 'en',
    debug: process.env.NODE_ENV === 'development',
    
    interpolation: {
      escapeValue: false, // React already does escaping
    },
    
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],
      caches: ['localStorage'],
    },
  });


i18n.on('languageChanged', (language) => {
  applyDocumentLanguage(language);
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Storage can be unavailable (private mode); language still applies for the session.
  }
});

// Server renders lang="en" dir="ltr"; this no-ops during SSR.
applyDocumentLanguage(i18n.language);

export default i18n;
