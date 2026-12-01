/**
 * Gera src/data/exerciseCues.js a partir da tabela completa de biomecânica.
 * Evita carregar o chunk pesado (495 kB) durante o treino ativo só para mostrar 3 dicas no vídeo.
 * Uso: node scripts/build_exercise_cues.mjs
 */
import { writeFileSync } from 'node:fs';
import { EXERCISE_BIOMECHANICS, LEGACY_ALIASES } from '../src/data/exerciseBiomechanics.js';

function formatCueLine(text) {
  const clean = String(text || '')
    .trim()
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\.+$/, '')
    .trim();
  if (!clean) return '';
  const semi = clean.indexOf(';');
  return semi > 12 ? clean.slice(0, semi).trim() : clean;
}

function normalizeStr(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const cuesById = {};
const idBySlug = {};
const idByName = {};

const entries = Object.entries(EXERCISE_BIOMECHANICS).sort((a, b) => Number(a[0]) - Number(b[0]));

for (const [rawId, bio] of entries) {
  if (!bio || typeof bio !== 'object') continue;
  const id = Number(rawId);
  const rawList = Array.isArray(bio.checkpoints) && bio.checkpoints.length > 0
    ? bio.checkpoints
    : Array.isArray(bio.passos) ? bio.passos : [];
  const cues = rawList.map(formatCueLine).filter(Boolean).slice(0, 3);
  if (cues.length > 0) {
    cuesById[id] = cues;
  }
  if (bio.slug) {
    const slugKey = String(bio.slug).toLowerCase().trim();
    if (!(slugKey in idBySlug)) idBySlug[slugKey] = id;
  }
  if (bio.nome) {
    const nameKey = normalizeStr(bio.nome);
    if (nameKey && !(nameKey in idByName)) idByName[nameKey] = id;
  }
}

const output = `// Ficheiro gerado automaticamente por scripts/build_exercise_cues.mjs. Não editar à mão.

export const EXERCISE_CUES_BY_ID = ${JSON.stringify(cuesById)};

export const CUES_ID_BY_SLUG = ${JSON.stringify(idBySlug)};

export const CUES_ID_BY_NAME = ${JSON.stringify(idByName)};

export const CUES_LEGACY_ALIASES = ${JSON.stringify(LEGACY_ALIASES)};

function normalizeStr(str) {
  if (!str) return '';
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .replace(/[^a-z0-9]/g, ' ')
    .trim()
    .replace(/\\s+/g, ' ');
}

function resolveId(exerciseOrId) {
  if (!exerciseOrId) return null;
  if (typeof exerciseOrId === 'number') {
    return EXERCISE_BIOMECHANICS_HAS(exerciseOrId) ? exerciseOrId : null;
  }
  if (typeof exerciseOrId === 'string') {
    const rawStr = exerciseOrId.trim();
    if (!rawStr) return null;
    const cleanLower = rawStr.toLowerCase();
    if (CUES_LEGACY_ALIASES[cleanLower] && EXERCISE_BIOMECHANICS_HAS(CUES_LEGACY_ALIASES[cleanLower])) {
      return CUES_LEGACY_ALIASES[cleanLower];
    }
    const parsedNum = parseInt(cleanLower, 10);
    if (!Number.isNaN(parsedNum) && String(parsedNum) === cleanLower && EXERCISE_BIOMECHANICS_HAS(parsedNum)) {
      return parsedNum;
    }
    if (cleanLower in CUES_ID_BY_SLUG) {
      return CUES_ID_BY_SLUG[cleanLower];
    }
    const norm = normalizeStr(rawStr);
    if (norm && norm in CUES_ID_BY_NAME) {
      return CUES_ID_BY_NAME[norm];
    }
    if (norm) {
      for (const [keyNorm, targetId] of Object.entries(CUES_ID_BY_NAME)) {
        if (keyNorm.includes(norm) || norm.includes(keyNorm)) {
          return targetId;
        }
      }
    }
    return null;
  }
  if (typeof exerciseOrId === 'object') {
    const ex = exerciseOrId;
    if (ex.biomechanicsId && EXERCISE_BIOMECHANICS_HAS(ex.biomechanicsId)) return Number(ex.biomechanicsId);
    if (typeof ex.id === 'number' && EXERCISE_BIOMECHANICS_HAS(ex.id)) return ex.id;
    if (typeof ex.id === 'string') {
      const m = resolveId(ex.id);
      if (m !== null) return m;
    }
    if (ex.slug) {
      const m = resolveId(ex.slug);
      if (m !== null) return m;
    }
    const exerciseName = ex.nome || ex.name;
    if (exerciseName) {
      const m = resolveId(exerciseName);
      if (m !== null) return m;
    }
  }
  return null;
}

function EXERCISE_BIOMECHANICS_HAS(id) {
  return Object.prototype.hasOwnProperty.call(EXERCISE_CUES_BY_ID, id);
}

/** Devolve até 3 dicas curtas de execução para um exercício (mapa leve gerado em build). */
export function getExerciseCues(exerciseOrId) {
  const id = resolveId(exerciseOrId);
  return id !== null ? EXERCISE_CUES_BY_ID[id] || [] : [];
}
`;

writeFileSync('src/data/exerciseCues.js', output);
console.log(`exerciseCues.js: ${Object.keys(cuesById).length} exercícios compilados.`);
