/**
 * strengthMetrics.js — Motor de Métricas de Força e Sobrecarga (AB Fitness)
 * 
 * Benchmark: Hevy, Strong & RP Hypertrophy
 * - Previous Set Hints indexados
 * - Estimativa de 1RM com fórmula de Epley e suporte opcional a RIR
 * - Deteção de novos Recordes Pessoais (PR)
 * - Calculadora gráfica de anilhas (Plate Calculator)
 */

import { findExerciseIn100 } from '../data/exercises100.js';
import { getExerciseMeta } from '../engine/exerciseMeta.js';
import { incrementFor } from '../engine/prescription.js';
import { effectiveLoadStep, roundToEquipment, reduceToEquipment, round2 } from './loadRounding.js';

export { effectiveLoadStep, roundToEquipment, reduceToEquipment };

/**
 * Passo de carga real do equipamento do exercício (barra 2,5 kg, halteres 2 kg, máquina/polia 2,5 kg,
 * peso corporal/elásticos 0 -> usa 0,5 kg quando há sobrecarga adicional).
 */
export function equipmentStepFor(exercise) {
  const customStep = Number(exercise?.progressionIncrement?.step);
  if (customStep > 0) return customStep;
  const meta = getExerciseMeta(exercise);
  const inc = incrementFor(meta?.loadType);
  if (meta?.loadType && inc) return inc.step;
  const equip = String(exercise?.equipment || '').toLowerCase();
  if (equip.includes('halter') || equip.includes('dumbbell')) return 2;
  if (equip.includes('kettlebell')) return 4;
  if (equip.includes('peso corporal') || equip.includes('bodyweight') || equip.includes('elástic')) return 0;
  return 2.5;
}

export const SET_TYPES = {
  N: { code: 'N', label: '', title: 'Normal', cls: 'text-zinc-500 hover:text-zinc-300' },
  W: { code: 'W', label: 'W', title: 'Aquecimento (Warm-up)', cls: 'text-amber-400 font-bold' },
  D: { code: 'D', label: 'D', title: 'Drop-set', cls: 'text-violet-300 font-bold' },
  F: { code: 'F', label: 'F', title: 'Falha Muscular', cls: 'text-red-400 font-bold' },
};

export const SET_TYPE_ORDER = ['N', 'W', 'D', 'F'];

/**
 * Fórmula de Epley com RIR integrado (limitada a 12 reps para manter validade biomecânica)
 */
export function e1RM(weight, reps, rir = 0) {
  const w = Number(weight) || 0;
  const r = (Number(reps) || 0) + (Number(rir) || 0);
  if (w <= 0 || r <= 0 || r > 12) return null;
  return r === 1 ? w : Math.round(w * (1 + r / 30) * 10) / 10;
}

/**
 * Indexa a última performance por exercício para usar como valor fantasma (hint)
 * Ordenado do mais recente para o mais antigo.
 */
export function buildPrevIndex(history = [], fallbackWeights = {}) {
  const idx = new Map();

  // 1. Extrair de sessões do histórico
  for (const session of history) {
    // Suporta formato direto ou exercisesData
    if (session.exercisesData) {
      for (const [exId, sets] of Object.entries(session.exercisesData)) {
        if (!idx.has(exId) && Array.isArray(sets)) {
          const valid = sets.filter(s => (s.done || s.completed) && s.type !== 'W');
          if (valid.length > 0) idx.set(exId, valid);
        }
      }
    }
    if (Array.isArray(session.exercises)) {
      for (const ex of session.exercises) {
        if (!idx.has(ex.id) && Array.isArray(ex.sets)) {
          const valid = ex.sets.filter(s => (s.done || s.completed) && s.type !== 'W');
          if (valid.length > 0) idx.set(ex.id, valid);
        }
      }
    }
  }

  // 2. Se algum exercício ainda não estiver no mapa, preenche com savedWeights
  for (const [exId, sets] of Object.entries(fallbackWeights || {})) {
    if (!idx.has(exId) && Array.isArray(sets)) {
      const valid = sets.filter(s => s.type !== 'W' && (Number(s.weight) > 0 || Number(s.reps) > 0));
      if (valid.length > 0) idx.set(exId, valid);
    }
  }

  return idx;
}

/**
 * Procura o melhor 1RM histórico de um exercício
 */
export function getBestHistorical1RM(exId, history = [], fallbackWeights = {}) {
  let max1RM = 0;

  const testSets = (sets) => {
    if (!Array.isArray(sets)) return;
    for (const s of sets) {
      if ((s.done || s.completed) && s.type !== 'W') {
        const est = e1RM(s.weight, s.reps, s.rpe ? (10 - s.rpe) : 0);
        if (est && est > max1RM) max1RM = est;
      }
    }
  };

  for (const session of history) {
    if (session.exercisesData?.[exId]) {
      testSets(session.exercisesData[exId]);
    }
    if (Array.isArray(session.exercises)) {
      const found = session.exercises.find(e => e.id === exId);
      if (found) testSets(found.sets);
    }
  }

  if (fallbackWeights?.[exId]) {
    testSets(fallbackWeights[exId]);
  }

  return max1RM > 0 ? max1RM : null;
}

/** Incremento de carga: o maior entre o passo mínimo do equipamento e a percentagem da carga, arredondado ao passo. */
export function loadIncrement(prevWeight, { step = 2.5, pct = 0 } = {}) {
  if (!step) return 0;
  const relative = Math.round((prevWeight * pct) / step) * step;
  return Math.max(step, relative);
}

/**
 * Motor de progressão: dupla progressão com RIR (docs/TRAINING_SCIENCE_AUDIT.md, secção 4.1).
 * Olha para a última sessão de um exercício e sugere: subir carga (topo da faixa com a reserva alvo), subir reps
 * (dentro da faixa), manter, ou reduzir carga (abaixo da faixa sem reserva).
 * `exerciseConfig`: { repRange: [min,max], targetRir, increment: { step, pct }, progressionIncrementKg (legado) }.
 * RIR por série = 10 - RPE quando registado; série de falha = 0; sem registo = desconhecido (não se assume nada:
 * aplica-se a dupla progressão clássica só por reps).
 * `readinessScore`: 0-100 do Índice de Prontidão dos wearables, ou null. Abaixo de 55 trava qualquer subida.
 */
export function calculateNextSessionPrescription(prevSets, exerciseConfig = {}, readinessScore = null) {
  const repRange = Array.isArray(exerciseConfig.repRange) && exerciseConfig.repRange.length === 2
    ? exerciseConfig.repRange
    : [8, 12];
  const targetRir = Number.isFinite(Number(exerciseConfig.targetRir)) ? Number(exerciseConfig.targetRir) : 1;

  const working = (prevSets || []).filter((s) => (s.completed || s.done) && s.type !== 'W' && Number(s.weight) > 0);
  if (working.length === 0) return null;

  const rirOf = (s) => {
    if (s.rpe !== null && s.rpe !== undefined && s.rpe !== '') return Math.max(0, 10 - Number(s.rpe));
    if (s.type === 'F') return 0;
    return null;
  };
  const known = working.map(rirOf).filter((r) => r !== null);
  const avgRir = known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
  const prevWeight = Number(working[0].weight) || 0;
  const maxReps = Math.max(...working.map((s) => Number(s.reps) || 0));
  const baseStep = exerciseConfig.increment
    ? Number(exerciseConfig.increment.step) || 0
    : Number(exerciseConfig.progressionIncrementKg) || 2.5;
  const loadStep = effectiveLoadStep(prevWeight, baseStep);
  const rawIncrement = exerciseConfig.increment
    ? loadIncrement(prevWeight, { ...exerciseConfig.increment, step: baseStep > 0 ? loadStep : 0 })
    : loadStep;
  const overloadWeight = rawIncrement > 0 ? roundToEquipment(prevWeight + rawIncrement, prevWeight, baseStep) : prevWeight;
  const increment = round2(overloadWeight - prevWeight);

  const failedBelowRangeAtLimit = working.some((s) => Number(s.reps) < repRange[0] && rirOf(s) === 0);
  const allAtTopOfRange = working.every((s) => Number(s.reps) >= repRange[1]);
  const isLowReadiness = typeof readinessScore === 'number' && readinessScore < 55;
  const rirText = avgRir === null ? '' : ` (RIR ${avgRir.toFixed(1)})`;

  if (failedBelowRangeAtLimit) {
    return {
      type: 'DELOAD',
      suggestedWeight: reduceToEquipment(prevWeight, 0.95, baseStep),
      loadStep: baseStep,
      suggestedReps: repRange[0],
      badge: 'DELOAD -5%',
      rationale: 'Ficaste abaixo da faixa de reps sem reserva (RIR 0) — reduz a carga pra recuperar a técnica.'
    };
  }

  // Topo da faixa em todas as séries e com a reserva alvo (ou RIR não registado): sobe carga
  if (allAtTopOfRange && increment > 0 && (avgRir === null || avgRir >= targetRir)) {
    if (isLowReadiness) {
      return {
        type: 'MAINTAIN',
        suggestedWeight: prevWeight,
        suggestedReps: working[0].reps,
        badge: 'MANTER (RECUPERAÇÃO)',
        rationale: `Bateste o topo da faixa, mas a tua recuperação wearable está baixa (${readinessScore}%) — mantém a carga hoje e sobe na próxima sessão com o corpo mais fresco.`
      };
    }
    return {
      type: 'OVERLOAD',
      suggestedWeight: overloadWeight,
      loadStep: baseStep,
      suggestedReps: repRange[0],
      badge: `SUBIR +${String(increment).replace('.', ',')} KG`,
      rationale: `Bateste o topo da faixa${rirText} — hora de subir carga.`
    };
  }

  if (maxReps < repRange[1] && (avgRir === null || avgRir >= targetRir - 0.5)) {
    if (isLowReadiness) {
      return {
        type: 'MAINTAIN',
        suggestedWeight: prevWeight,
        suggestedReps: working[0].reps,
        badge: 'MANTER (RECUPERAÇÃO)',
        rationale: `Ainda há reserva técnica, mas a tua recuperação wearable está baixa (${readinessScore}%) — consolida a carga atual em vez de somar volume.`
      };
    }
    return {
      type: 'REP_BUMP',
      suggestedWeight: prevWeight,
      suggestedReps: Math.min(repRange[1], maxReps + 1),
      badge: '+1 REP',
      rationale: 'Ainda há reserva nesta carga — soma mais uma rep antes de subir peso.'
    };
  }

  return {
    type: 'MAINTAIN',
    suggestedWeight: prevWeight,
    suggestedReps: working[0].reps,
    badge: 'MANTER',
    rationale: 'Perto da falha na última sessão — repete carga e reps pra consolidar.'
  };
}

/**
 * Calculadora de anilhas por lado para barra
 * Devolve lista de anilhas a colocar em cada lado e o remanescente se não for atingível
 */
export function platesPerSide(targetWeight, barWeight = 20, availablePlates = [25, 20, 15, 10, 5, 2.5, 1.25]) {
  const target = Number(targetWeight) || 0;
  const bar = Number(barWeight) || 20;

  let rest = (target - bar) / 2;
  if (rest < 0) return null;

  const plates = [...availablePlates].sort((a, b) => b - a);
  const out = [];

  for (const p of plates) {
    while (rest + 1e-9 >= p) {
      out.push(p);
      rest -= p;
    }
  }

  return {
    plates: out,
    remainder: +(rest * 2).toFixed(2), // se > 0, sobrou peso que não é atingível com as anilhas disponíveis
    perSideKg: +(plates.reduce((sum, p) => sum + p, 0)).toFixed(2)
  };
}

/**
 * Deteção de exercícios isométricos / temporizados (ex: Prancha, Wall Sit, Dead Hang, Alongamentos).
 * Aceita o objeto do exercício ou o ID/slug.
 */
export function isTimedExercise(exercise, exerciseId) {
  let ex = exercise && typeof exercise === 'object' ? exercise : null;
  const id = typeof exercise === 'string' || typeof exercise === 'number' ? exercise : exerciseId || ex?.id || ex?.slug;

  if (!ex && id) {
    try {
      ex = findExerciseIn100(id);
    } catch {
      ex = null;
    }
  }

  if (ex) {
    if (ex.trackingType === 'time' || ex.trackingType === 'time_weight') return true;
    if (ex.trackingType === 'reps_weight') return false;
    if (typeof ex.reps === 'string' && /\d+\s*s\b|\d+-\d+\s*s\b/i.test(ex.reps)) return true;
  }

  const name = String(ex?.nome || ex?.name || id || '').toLowerCase();
  if (name.includes('prancha') && !name.includes('spiderman') && !name.includes('toque nos ombros') && !name.includes('shoulder')) return true;
  if (name.includes('plank') && !name.includes('shoulder') && !name.includes('tap') && !name.includes('spiderman')) return true;
  if (name.includes('wall sit') || name.includes('dead hang') || name.includes('hollow body') || name.includes('vacuum') || name.includes('vácuo abdominal')) return true;
  if (name.includes('cócoras isométrico') || name.includes('deep squat hold')) return true;
  if (name.includes('pinch grip') || name.includes('pinçamento de dedos')) return true;
  if (name.includes('copenhagen')) return true;
  // Alongamento/mobilidade nunca é carga+reps de máquina — mesma regra (por mecânica/grupo OU
  // pelo nome) que allowsAdditionalWeight usa para nunca lhes dar +kg, independente do formato
  // do campo `reps` vindo do catálogo (ex: "12" reps vs "60s").
  if (ex?.mecanica === 'Alongamento' || ex?.grupo === 'Mobilidade') return true;
  if (name.includes('alongamento') || name.includes('stretch') || name.includes('mobilidade') || name.includes('mobility')) return true;

  return false;
}

/**
 * Determina se o exercício temporizado aceita sobrecarga adicional (+kg, ex: anilha nas costas ou cinto de carga).
 */
export function allowsAdditionalWeight(exercise, exerciseId) {
  let ex = exercise && typeof exercise === 'object' ? exercise : null;
  const id = typeof exercise === 'string' || typeof exercise === 'number' ? exercise : exerciseId || ex?.id || ex?.slug;

  if (!ex && id) {
    try {
      ex = findExerciseIn100(id);
    } catch {
      ex = null;
    }
  }

  const name = String(ex?.nome || ex?.name || id || '').toLowerCase();
  if (ex?.mecanica === 'Alongamento' || ex?.grupo === 'Mobilidade') return false;
  if (name.includes('alongamento') || name.includes('stretch') || name.includes('vacuum') || name.includes('vácuo') || name.includes('hollow')) return false;
  return true;
}

/**
 * Duração padrão sugerida em segundos para o exercício.
 */
export function getDefaultDurationSeconds(exercise, exerciseId) {
  let ex = exercise && typeof exercise === 'object' ? exercise : null;
  const id = typeof exercise === 'string' || typeof exercise === 'number' ? exercise : exerciseId || ex?.id || ex?.slug;

  if (!ex && id) {
    try {
      ex = findExerciseIn100(id);
    } catch {
      ex = null;
    }
  }

  const repsStr = String(ex?.reps || '');
  const match = repsStr.match(/(\d+)\s*s/i);
  if (match) return Number(match[1]);
  return 60; // 60 segundos padrão
}

/**
 * Formata segundos em texto limpo (ex: 60 -> "60s", 90 -> "1m 30s")
 */
/**
 * Alvo de repetições do plano: aceita 10, "10", "6-10", "8–12" ou "6 a 10".
 * @returns {{ min: number, max: number } | null}
 */
export function parseRepTarget(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const nums = String(raw).match(/\d+/g)?.map(Number).filter((n) => n > 0) || [];
  if (!nums.length) return null;
  const min = Math.min(nums[0], nums[1] ?? nums[0]);
  const max = Math.max(nums[0], nums[1] ?? nums[0]);
  return { min, max };
}

/** Repetições com que a série começa: o número, ou o mínimo do intervalo do plano. */
export function startingReps(raw, fallback = 10) {
  const n = Number(raw);
  if (raw !== '' && raw !== null && raw !== undefined && Number.isFinite(n) && n > 0) return n;
  return parseRepTarget(raw)?.min ?? fallback;
}

export function formatDurationSeconds(seconds) {
  const s = Math.round(Number(seconds) || 0);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
}

/**
 * Procura a melhor duração histórica (em segundos) de um exercício temporizado
 */
export function getBestHistoricalDuration(exId, history = [], fallbackWeights = {}) {
  let maxSec = 0;
  const testSets = (sets) => {
    if (!Array.isArray(sets)) return;
    for (const s of sets) {
      if ((s.done || s.completed) && s.type !== 'W') {
        const sec = Number(s.seconds !== undefined ? s.seconds : s.reps) || 0;
        if (sec > maxSec) maxSec = sec;
      }
    }
  };

  for (const session of history) {
    if (session.exercisesData?.[exId]) testSets(session.exercisesData[exId]);
    if (Array.isArray(session.exercises)) {
      const found = session.exercises.find((e) => e.id === exId);
      if (found) testSets(found.sets);
    }
  }

  if (fallbackWeights?.[exId]) testSets(fallbackWeights[exId]);
  return maxSec > 0 ? maxSec : null;
}
