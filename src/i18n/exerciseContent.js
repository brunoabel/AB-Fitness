/**
 * Textos longos da ficha técnica (biomecânica) e dicas de execução noutros idiomas.
 * O PT-PT fica no código; a tradução vem de content/<idioma>.json, carregado só quando
 * o detalhe do exercício abre, para não pesar no arranque da app.
 * Chave: hash FNV-1a (base 36) do texto PT com espaços normalizados.
 */
import { useEffect, useState } from 'react';
import { currentLocale } from './tr.js';

const LOADERS = {
  en: () => import('./content/en.json'),
  'pt-BR': () => import('./content/pt-BR.json')
};

const cache = new Map();

export function contentKey(text) {
  const s = String(text).replace(/\s+/g, ' ');
  let x = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    x ^= s.charCodeAt(i);
    x = Math.imul(x, 0x01000193) >>> 0;
  }
  return x.toString(36);
}

export function loadExerciseContent(locale = currentLocale()) {
  const load = LOADERS[locale];
  if (!load) return Promise.resolve(null);
  if (!cache.has(locale)) {
    cache.set(
      locale,
      load()
        .then((m) => m.default || m)
        .catch(() => {
          cache.delete(locale);
          return null;
        })
    );
  }
  return cache.get(locale);
}

/** Traduz um texto ou lista de textos; o que não estiver no dicionário fica como está. */
export function translateContent(dict, value) {
  if (!dict || value == null) return value;
  if (Array.isArray(value)) return value.map((v) => translateContent(dict, v));
  if (typeof value !== 'string') return value;
  return dict[contentKey(value)] ?? value;
}

/** Devolve uma função `ct(texto)` que passa a traduzir assim que o dicionário chega. */
export function useExerciseContent() {
  const locale = currentLocale();
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    let alive = true;
    loadExerciseContent(locale).then((dict) => {
      if (alive) setLoaded({ locale, dict });
    });
    return () => {
      alive = false;
    };
  }, [locale]);
  const dict = loaded?.locale === locale ? loaded.dict : null;
  return (value) => translateContent(dict, value);
}
