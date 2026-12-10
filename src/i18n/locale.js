/**
 * Idioma da app a partir das preferências do aparelho.
 * O primeiro idioma da lista decide: pt-BR -> português do Brasil, outro pt -> PT-PT, qualquer outro -> inglês.
 * Sem módulos de browser: testável em node.
 */
export const SUPPORTED_LOCALES = ['pt-PT', 'pt-BR', 'en'];
export const SOURCE_LOCALE = 'pt-PT';
export const LOCALE_STORAGE_KEY = 'ab_locale';

export function resolveLocale(languages = []) {
  for (const raw of languages || []) {
    const tag = String(raw || '').trim().toLowerCase().replace('_', '-');
    if (!tag) continue;
    if (tag === 'pt-br' || tag.startsWith('pt-br-')) return 'pt-BR';
    if (tag === 'pt' || tag.startsWith('pt-')) return 'pt-PT';
    return 'en';
  }
  return 'en';
}

/** Idioma pedido no endereço (/en, /pt-br): as páginas iniciais que os motores de busca mostram em cada idioma. */
export function localeFromPath(path = '') {
  const clean = String(path).toLowerCase().replace(/\/+$/, '');
  return { '/en': 'en', '/pt-br': 'pt-BR' }[clean] || null;
}

/** Escolha manual guardada (Definições) ou, sem ela, o idioma do endereço e depois o do aparelho. */
export function detectLocale({ stored = null, path = '', languages = [] } = {}) {
  if (SUPPORTED_LOCALES.includes(stored)) return stored;
  return localeFromPath(path) || resolveLocale(languages);
}
