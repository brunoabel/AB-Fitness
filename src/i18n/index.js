import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { LOCALE_STORAGE_KEY, SOURCE_LOCALE, SUPPORTED_LOCALES, detectLocale } from './locale.js';

/**
 * Traduções da app: src/i18n/locales/<idioma>/<área>.json.
 * PT-PT é a fonte; o que faltar em pt-BR ou en mostra o texto PT-PT, nunca a chave.
 * Tudo vem no pacote: funciona offline e sem pedidos na abertura.
 */
const files = import.meta.glob('./locales/*/*.json', { eager: true, import: 'default' });

const resources = {};
for (const [path, messages] of Object.entries(files)) {
  const [, lng, ns] = path.match(/\.\/locales\/([^/]+)\/([^/]+)\.json$/) || [];
  if (!lng || !ns) continue;
  (resources[lng] ||= {})[ns] = messages;
}

function readStored() {
  try {
    return localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function deviceLanguages() {
  if (typeof navigator === 'undefined') return [];
  return navigator.languages?.length ? navigator.languages : [navigator.language];
}

const currentPath = () => (typeof window === 'undefined' ? '' : window.location.pathname);

const initial = detectLocale({ stored: readStored(), path: currentPath(), languages: deviceLanguages() });

i18n.use(initReactI18next).init({
  resources,
  lng: initial,
  supportedLngs: SUPPORTED_LOCALES,
  fallbackLng: { 'pt-BR': [SOURCE_LOCALE], en: [SOURCE_LOCALE], default: [SOURCE_LOCALE] },
  ns: Object.keys(resources[SOURCE_LOCALE] || {}),
  defaultNS: 'common',
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false,
  react: { useSuspense: false }
});

function syncDocumentLang(lng) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lng;
  // Título da aba e manifesto da instalação. Robôs de pesquisa ficam com os do HTML, próprios de cada endereço.
  if (/bot|crawl|spider/i.test(navigator.userAgent)) return;
  document.title = i18n.t('system:web.title');
  document.querySelector('link[rel="manifest"]')?.setAttribute('href', lng === SOURCE_LOCALE ? '/manifest.json' : `/manifest.${lng}.json`);
}
syncDocumentLang(initial);
i18n.on('languageChanged', syncDocumentLang);

/** Troca manual do idioma (Definições). null volta a seguir o aparelho. */
export function setAppLocale(lng) {
  try {
    if (lng) localStorage.setItem(LOCALE_STORAGE_KEY, lng);
    else localStorage.removeItem(LOCALE_STORAGE_KEY);
  } catch {}
  return i18n.changeLanguage(detectLocale({ stored: lng, path: currentPath(), languages: deviceLanguages() }));
}

export default i18n;
