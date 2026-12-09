import i18n from 'i18next';
import { SOURCE_LOCALE } from './locale.js';

/**
 * Nomes de exercícios e de músculos no idioma da app.
 * Os dados (catálogo, planos guardados, histórico, AB Coach) guardam sempre o nome PT: a tradução só acontece ao mostrar.
 * A chave é o nome PT sem acentos nem pontuação (`Supino Reto com Barra` -> `supino-reto-com-barra`),
 * por isso serve para qualquer fonte, mesmo para treinos antigos gravados na base de dados.
 * Sem tradução, fica o nome original.
 */
export const nameKey = (value) =>
  String(value)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

function lookup(group, value) {
  if (typeof value !== 'string' || !value.trim() || !i18n.isInitialized) return value;
  const key = nameKey(value);
  if (!key) return value;
  const out = i18n.t(`exercises:${group}.${key}`, { defaultValue: value });
  // Em PT-PT, uma tradução que só muda maiúsculas mantém o texto original (ex.: 'Agachamento livre')
  return i18n.resolvedLanguage === SOURCE_LOCALE && out.toLowerCase() === value.toLowerCase() ? value : out;
}

/** Nome do exercício no idioma atual. */
export const exerciseName = (name) => lookup('names', name);

/** Títulos, focos, selos e descrições dos dias do plano e dos blocos (texto PT guardado no plano). */
export const planText = (value) => lookup('plan', value);

/** Equipamento no idioma atual (texto do catálogo ou id técnico como `dumbbell`). */
export const equipmentName = (value) => lookup('equipment', value);

/** Músculo ou grupo muscular no idioma atual; se o original vem todo em minúsculas, a tradução também. */
export function muscleName(value) {
  const out = lookup('muscles', value);
  if (out === value || typeof out !== 'string') return out;
  return value === value.toLowerCase() ? out.toLowerCase() : out;
}

/** Procura por nome: aceita o texto PT e o traduzido. */
export const matchesExerciseName = (name, normalizedQuery, normalize) =>
  !normalizedQuery || normalize(name || '').includes(normalizedQuery) || normalize(exerciseName(name) || '').includes(normalizedQuery);
