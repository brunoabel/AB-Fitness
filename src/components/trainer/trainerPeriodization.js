import { tr } from '../../i18n/tr.js';
export const BLOCK_PHASES = [
  { id: 'base', get label() { return tr('trainer:periodization.base'); } },
  { id: 'carga', get label() { return tr('trainer:periodization.carga'); } },
  { id: 'pico', get label() { return tr('trainer:periodization.pico'); } },
  { id: 'deload', get label() { return tr('trainer:periodization.deload'); } },
];

const BLOCK_PHASE_SET = new Set(BLOCK_PHASES.map((p) => p.id));

const clampInt = (val, min, max, fallback) => {
  const num = Number.parseInt(val, 10);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
};

/**
 * Sanitiza URLs de video enviadas por PT ou atleta.
 * Aceita apenas http:// ou https:// com ate 500 caracteres.
 */
export function sanitizeVideoUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Normaliza campos de periodizacao em bloco para persistencia no Supabase.
 * Quando nao ha nome nem semana/fase explicita, devolve todos nulos para treinos avulsos.
 */
export function normalizeBlockInput(input = {}) {
  const rawName = typeof input.blockName === 'string' ? input.blockName.trim().slice(0, 80) : '';
  const hasPhase = typeof input.blockPhase === 'string' && BLOCK_PHASE_SET.has(input.blockPhase);
  const hasWeek =
    input.blockWeek !== undefined &&
    input.blockWeek !== null &&
    input.blockWeek !== '' &&
    Number.isFinite(Number(input.blockWeek));

  if (!rawName && !hasPhase && !hasWeek) {
    return {
      block_name: null,
      block_week: null,
      block_total_weeks: null,
      block_phase: null,
    };
  }

  const totalWeeks = clampInt(input.blockTotalWeeks, 1, 16, 4);
  const week = clampInt(input.blockWeek, 1, totalWeeks, 1);

  return {
    block_name: rawName || null,
    block_week: week,
    block_total_weeks: totalWeeks,
    block_phase: hasPhase ? input.blockPhase : 'base',
  };
}

/**
 * Formata o resumo curto de periodizacao para badge no hub do PT e na home do atleta.
 */
export function formatBlockBadge(program) {
  if (!program) return null;
  const parts = [];
  const name = typeof program.block_name === 'string' ? program.block_name.trim() : '';
  if (name) parts.push(name);

  if (program.block_week != null) {
    const week = clampInt(program.block_week, 1, 16, 1);
    const total = program.block_total_weeks != null ? clampInt(program.block_total_weeks, week, 16, week) : null;
    parts.push(total ? tr('trainer:periodization.sem', { week: week, total: total }) : tr('trainer:periodization.sem2', { week: week }));
  }

  const phaseMeta = BLOCK_PHASES.find((p) => p.id === program.block_phase);
  if (phaseMeta) parts.push(phaseMeta.label);

  return parts.length > 0 ? parts.join(' · ') : null;
}

/**
 * Sugere automaticamente a proxima semana/fase com base na ultima prescricao do atleta.
 */
export function computeNextBlockStep(lastProgram) {
  if (!lastProgram || (!lastProgram.block_name && !lastProgram.block_week && !lastProgram.block_phase)) {
    return {
      blockName: '',
      blockWeek: 1,
      blockTotalWeeks: 4,
      blockPhase: 'base',
    };
  }

  const total = clampInt(lastProgram.block_total_weeks, 1, 16, 4);
  const currentWeek = clampInt(lastProgram.block_week, 1, total, 1);
  const name = typeof lastProgram.block_name === 'string' ? lastProgram.block_name.trim().slice(0, 80) : '';
  const currentPhase = BLOCK_PHASE_SET.has(lastProgram.block_phase) ? lastProgram.block_phase : 'base';

  if (currentWeek < total) {
    const nextWeek = currentWeek + 1;
    let nextPhase = currentPhase;
    if (nextWeek === total && total >= 4) {
      nextPhase = 'deload';
    } else if (currentWeek === 1 && currentPhase === 'base' && total >= 3) {
      nextPhase = 'carga';
    } else if (nextWeek === total - 1 && total >= 4 && currentPhase === 'carga') {
      nextPhase = 'pico';
    }
    return {
      blockName: name,
      blockWeek: nextWeek,
      blockTotalWeeks: total,
      blockPhase: nextPhase,
    };
  }

  return {
    blockName: name,
    blockWeek: 1,
    blockTotalWeeks: total,
    blockPhase: 'base',
  };
}

/**
 * Converte um exercicio proprio da tabela trainer_custom_exercises para o formato do catalogo.
 */
export function customExerciseToCatalogEntry(ex) {
  if (!ex || !ex.id || !ex.name) return null;
  const cuesText = typeof ex.cues === 'string' ? ex.cues.trim() : '';
  return {
    id: `custom-${ex.id}`,
    custom_id: ex.id,
    is_custom: true,
    name: ex.name.trim(),
    primary_muscle: (ex.muscle_group || 'Geral').trim(),
    secondary_muscles: [],
    environment: 'all',
    equipment: (ex.equipment || 'other').trim(),
    video_url: sanitizeVideoUrl(ex.video_url),
    video_source: 'custom',
    form_cues: cuesText ? [cuesText] : [],
  };
}
