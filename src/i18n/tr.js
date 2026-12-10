import i18n from 'i18next';

/**
 * Tradução fora de componentes React (listas, mensagens de serviços). Lê o idioma atual na hora da chamada.
 * Importa só o i18next (sem import.meta.glob), por isso módulos testados em node podem usá-lo.
 */
export const tr = (key, options) => i18n.t(key, options);

/** Idioma atual da app (pt-PT, pt-BR ou en), por exemplo para pedir ao servidor que responda nele. */
export const currentLocale = () => i18n.resolvedLanguage || i18n.language || 'pt-PT';

/** Corre `fn` sempre que o idioma da app muda. Devolve a função que deixa de ouvir. */
export const onLocaleChange = (fn) => {
  i18n.on('languageChanged', fn);
  return () => i18n.off('languageChanged', fn);
};

/** Separador decimal para mostrar números: vírgula em português, ponto em inglês. */
export const decimalMark = () => (currentLocale() === 'en' ? '.' : ',');

// Sem i18n iniciado (testes em node) fica o literal PT-PT do código
const lazy = (key, original) => () => (i18n.isInitialized ? i18n.t(key, { defaultValue: original }) : original);

/**
 * Torna campos de texto de uma lista de opções em getters traduzidos: `<prefix>.<id>.<campo>`.
 * O objeto continua igual para quem o lê (option.label), mas o texto segue o idioma atual.
 * O literal que já lá estava (PT-PT) fica como reserva.
 * A chave usa `id` ou, sem ele, `index`.
 */
export function localized(prefix, items, fields = ['label']) {
  for (const item of items) {
    const id = item.id ?? item.index;
    for (const field of fields) {
      if (!(field in item)) continue;
      Object.defineProperty(item, field, { get: lazy(`${prefix}.${id}.${field}`, item[field]), enumerable: true, configurable: true });
    }
  }
  return items;
}

/** O mesmo para um mapa simples { chave: texto }: `<prefix>.<chave>`. */
export function localizedMap(prefix, map) {
  for (const key of Object.keys(map)) {
    Object.defineProperty(map, key, { get: lazy(`${prefix}.${key}`, map[key]), enumerable: true, configurable: true });
  }
  return map;
}

/**
 * O mesmo para uma árvore de dados (objetos e listas): cada texto vira um getter `<prefix>.<caminho>`,
 * com o caminho feito das chaves e índices (ex.: `athlete.weeklySplit.0.day`). `skip` lista chaves técnicas.
 */
export function localizedTree(prefix, node, skip = [], path = '') {
  for (const key of Object.keys(node)) {
    const value = node[key];
    const p = path ? `${path}.${key}` : key;
    if (typeof value === 'string') {
      if (!skip.includes(key)) Object.defineProperty(node, key, { get: lazy(`${prefix}.${p}`, value), enumerable: true, configurable: true });
    } else if (value && typeof value === 'object') {
      localizedTree(prefix, value, skip, p);
    }
  }
  return node;
}
