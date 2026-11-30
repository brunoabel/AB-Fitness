/**
 * AB Fitness — Blocos de Treino (4–8 semanas) com Relatório Partilhável
 * Ciclos fechados com início, meio e fim (Hipertrofia, Força, Híbrido, HYROX, Recomposição)
 * e cálculo real de consistência, tonelagem, distância de corrida e evolução de e1RM no bloco.
 */

import { localDateKey } from './dateKey.js';
import { mondayOf } from './mesocycleState.js';
import { e1RM } from './strengthMetrics.js';

export const ACTIVE_BLOCK_KEY = 'ab_training_block_v1';
export const COMPLETED_BLOCKS_KEY = 'ab_completed_blocks_v1';

export const TRAINING_BLOCKS = [
  {
    id: 'hypertrophy_6w',
    title: 'Hipertrofia 6 Semanas',
    subtitle: 'Volume progressivo e ganho muscular',
    weeks: 6,
    targetWorkoutsPerWeek: 4,
    targetRunsPerWeek: 0,
    badge: 'Hipertrofia'
  },
  {
    id: 'strength_4w',
    title: 'Força Pura 4 Semanas',
    subtitle: 'Compostos pesados e novos recordes',
    weeks: 4,
    targetWorkoutsPerWeek: 4,
    targetRunsPerWeek: 0,
    badge: 'Força'
  },
  {
    id: 'hybrid_10k_6w',
    title: 'Híbrido: Força + 10 km',
    subtitle: 'Musculação e corrida em equilíbrio',
    weeks: 6,
    targetWorkoutsPerWeek: 3,
    targetRunsPerWeek: 3,
    badge: 'Híbrido'
  },
  {
    id: 'hyrox_base_6w',
    title: 'Base HYROX 6 Semanas',
    subtitle: 'Resistência muscular e ritmo de prova',
    weeks: 6,
    targetWorkoutsPerWeek: 3,
    targetRunsPerWeek: 3,
    badge: 'HYROX'
  },
  {
    id: 'recomp_8w',
    title: 'Recomposição 8 Semanas',
    subtitle: 'Consistência, densidade e composição corporal',
    weeks: 8,
    targetWorkoutsPerWeek: 4,
    targetRunsPerWeek: 2,
    badge: 'Recomposição'
  }
];

const DAY_MS = 24 * 60 * 60 * 1000;
const defaultStorage = () => (typeof window !== 'undefined' ? window.localStorage : null);

function addDays(date, n) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

function parseDateKey(key) {
  const [y, m, d] = String(key || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function sessionDateKey(item) {
  if (!item) return null;
  if (item.timestamp) return localDateKey(new Date(Number(item.timestamp)));
  const iso = item.completedAt || item.created_at || item.date;
  if (iso && /^\d{4}-\d{2}-\d{2}/.test(String(iso))) return String(iso).slice(0, 10);
  return null;
}

function extractExercisesFromWorkout(session) {
  const out = [];
  if (session?.exercisesData && typeof session.exercisesData === 'object') {
    for (const [exId, sets] of Object.entries(session.exercisesData)) {
      if (Array.isArray(sets)) out.push({ id: exId, name: sets[0]?.exerciseName || exId, sets });
    }
  }
  if (Array.isArray(session?.exercises)) {
    for (const ex of session.exercises) {
      if (ex?.id && Array.isArray(ex.sets)) {
        out.push({ id: ex.id, name: ex.name || ex.id, sets: ex.sets });
      }
    }
  }
  return out;
}

export function getActiveBlock(storage = defaultStorage()) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(ACTIVE_BLOCK_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getCompletedBlocks(storage = defaultStorage()) {
  if (!storage) return [];
  try {
    const raw = storage.getItem(COMPLETED_BLOCKS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function startTrainingBlock(blockId, { now = new Date(), storage = defaultStorage() } = {}) {
  const template = TRAINING_BLOCKS.find((b) => b.id === blockId);
  if (!template) return null;
  const start = mondayOf(now);
  const end = addDays(start, template.weeks * 7 - 1);
  const block = {
    uid: `block_${Date.now()}`,
    blockId: template.id,
    title: template.title,
    subtitle: template.subtitle,
    badge: template.badge,
    weeks: template.weeks,
    targetWorkoutsPerWeek: template.targetWorkoutsPerWeek,
    targetRunsPerWeek: template.targetRunsPerWeek,
    startDate: localDateKey(start),
    endDate: localDateKey(end),
    startedAt: now.toISOString()
  };
  try {
    storage?.setItem(ACTIVE_BLOCK_KEY, JSON.stringify(block));
  } catch {}
  return block;
}

export function clearActiveBlock(storage = defaultStorage()) {
  try {
    storage?.removeItem(ACTIVE_BLOCK_KEY);
  } catch {}
}

export function completeActiveBlock({ workouts = [], runs = [], now = new Date(), storage = defaultStorage() } = {}) {
  const active = getActiveBlock(storage);
  if (!active) return null;
  const report = computeBlockReport(active, { workouts, runs, now });
  const history = getCompletedBlocks(storage);
  const archived = { ...active, completedAt: now.toISOString(), summary: report };
  try {
    storage?.setItem(COMPLETED_BLOCKS_KEY, JSON.stringify([archived, ...history].slice(0, 12)));
    storage?.removeItem(ACTIVE_BLOCK_KEY);
  } catch {}
  return archived;
}

/**
 * Calcula métricas reais do bloco e top 3 evoluções de e1RM dentro do intervalo [startDate .. endDate].
 */
export function computeBlockReport(block, { workouts = [], runs = [], now = new Date() } = {}) {
  if (!block) return null;
  const startKey = block.startDate;
  const endKey = block.endDate;
  const inRange = (item) => {
    const dk = sessionDateKey(item);
    return Boolean(dk && dk >= startKey && dk <= endKey);
  };

  const blockWorkouts = (workouts || []).filter(inRange).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
  const blockRuns = (runs || []).filter(inRange);

  const totalVolumeKg = Math.round(
    blockWorkouts.reduce((sum, w) => sum + (Number(w.totalVolumeKg) || 0), 0)
  );
  const totalSets = blockWorkouts.reduce(
    (sum, w) => sum + (Number(w.totalSetsCompleted ?? w.totalSets) || 0),
    0
  );
  const totalDurationMin = blockWorkouts.reduce(
    (sum, w) => sum + (Number(w.durationMinutes) || 0),
    0
  );

  const totalRunKmRaw = blockRuns.reduce((sum, r) => {
    const km = Number(r.distanceKm ?? (Number(r.distanceMeters) > 0 ? Number(r.distanceMeters) / 1000 : 0));
    return sum + (Number.isFinite(km) ? km : 0);
  }, 0);
  const totalRunKm = Math.round(totalRunKmRaw * 10) / 10;

  const targetWorkouts = Math.max(1, Number(block.weeks) * Number(block.targetWorkoutsPerWeek || 3));
  const workoutsCompleted = blockWorkouts.length;
  const runsCompleted = blockRuns.length;
  const consistencyPct = Math.min(100, Math.round((workoutsCompleted / targetWorkouts) * 100));

  const startD = parseDateKey(startKey) || now;
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysElapsed = Math.max(1, Math.min(block.weeks * 7, Math.floor((todayLocal - startD) / DAY_MS) + 1));
  const totalDays = block.weeks * 7;
  const currentWeek = Math.max(1, Math.min(block.weeks, Math.ceil(daysElapsed / 7)));
  const isFinished = localDateKey(todayLocal) > endKey;

  // Evolução de força por exercício (compara 1.ª sessão do bloco com o pico no restante do bloco)
  const byExercise = new Map();
  for (const session of blockWorkouts) {
    const exercises = extractExercisesFromWorkout(session);
    for (const ex of exercises) {
      let bestSession1RM = 0;
      for (const s of ex.sets) {
        if ((s.done || s.completed) && s.type !== 'W' && Number(s.weight) > 0) {
          const est = e1RM(s.weight, s.reps, s.rpe ? 10 - s.rpe : 0);
          if (est && est > bestSession1RM) bestSession1RM = est;
        }
      }
      if (bestSession1RM <= 0) continue;
      if (!byExercise.has(ex.id)) {
        byExercise.set(ex.id, { name: ex.name, samples: [] });
      }
      byExercise.get(ex.id).samples.push(bestSession1RM);
    }
  }

  const topProgressions = [];
  for (const entry of byExercise.values()) {
    if (entry.samples.length < 2) continue;
    const start1RM = entry.samples[0];
    const best1RM = Math.max(...entry.samples.slice(1));
    const deltaKg = Math.round((best1RM - start1RM) * 10) / 10;
    if (deltaKg <= 0) continue;
    const deltaPct = Math.round((deltaKg / start1RM) * 100);
    topProgressions.push({
      exerciseName: entry.name,
      start1RM,
      best1RM,
      deltaKg,
      deltaPct
    });
  }
  topProgressions.sort((a, b) => b.deltaKg - a.deltaKg);

  return {
    block,
    workoutsCompleted,
    targetWorkouts,
    runsCompleted,
    totalRunKm,
    totalVolumeKg,
    totalSets,
    totalDurationMin,
    consistencyPct,
    currentWeek,
    totalWeeks: block.weeks,
    daysElapsed,
    totalDays,
    isFinished,
    topProgressions: topProgressions.slice(0, 3)
  };
}
