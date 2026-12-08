/**
 * Matemática pura dos instrumentos do onboarding (testável, sem React).
 * Tudo o que um ecrã mostra sai daqui e daqui vem do motor real: tabelas de prescrição (src/engine/prescription.js)
 * e o gerador de planos. Nada de números decorativos.
 */
import { PRESCRIPTION_TABLES } from '../../engine/prescription.js';
import { localized } from '../../i18n/tr.js';

const { REP_TABLE, RIR_TABLE, START_SETS } = PRESCRIPTION_TABLES;

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/* ---------- Objetivo: espectro de repetições e descanso ---------- */

export const REP_AXIS = { min: 1, max: 20 };
export const REP_CLASSES = localized('onboarding:repClasses', [
  { id: 'heavy', label: 'Pesado', simple: 'Pesados' },
  { id: 'compound', label: 'Composto', simple: 'Principais' },
  { id: 'isolation', label: 'Isolamento', simple: 'Detalhe' }
], ['label', 'simple']);

/** { heavy: { min, max, rest }, compound, isolation } para o objetivo (null sem objetivo). */
export function goalSignature(goal) {
  const row = REP_TABLE[goal];
  if (!row) return null;
  const out = {};
  for (const { id } of REP_CLASSES) {
    const [min, max, rest] = row[id];
    out[id] = { min, max, rest };
  }
  return out;
}

/** Posição em % de uma faixa de repetições no eixo 1 a 20. */
export function repBand(min, max) {
  const span = REP_AXIS.max - REP_AXIS.min;
  return { left: ((min - REP_AXIS.min) / span) * 100, width: ((max - min) / span) * 100 };
}

/* ---------- Experiência: linha do tempo e grelha de séries ---------- */

/** Zonas da linha do tempo (0 a 1): até 6 meses, de 6 meses a 2 anos, mais de 2 anos. */
export const LEVEL_ZONES = [
  { id: 'beginner', from: 0, to: 0.3 },
  { id: 'intermediate', from: 0.3, to: 0.62 },
  { id: 'advanced', from: 0.62, to: 1 }
];
export const TIMELINE_MARKS = localized('onboarding:timeline', [
  { id: 'start', at: 0, label: 'Começo' },
  { id: 'sixMonths', at: 0.3, label: '6 meses' },
  { id: 'twoYears', at: 0.62, label: '2 anos' },
  { id: 'fivePlus', at: 1, label: '5+ anos' }
]);

export function levelAt(position) {
  const p = clamp(position, 0, 1);
  return (LEVEL_ZONES.find((z) => p >= z.from && p < z.to) || LEVEL_ZONES[LEVEL_ZONES.length - 1]).id;
}

export function positionForLevel(level) {
  const z = LEVEL_ZONES.find((x) => x.id === level);
  return z ? (z.from + z.to) / 2 : null;
}

/** Séries iniciais e repetições de reserva nos básicos pesados (o que a grelha desenha). */
export function levelGrid(level) {
  if (!RIR_TABLE[level]) return null;
  return { sets: START_SETS[level].heavy, rir: RIR_TABLE[level].heavy, compoundRir: RIR_TABLE[level].compound };
}

/* ---------- Semana viva (frequência) ---------- */

/**
 * Pinta um dia: `on` true marca treino, false marca descanso. Respeita o mínimo e o máximo do gerador.
 * Devolve o novo array ordenado (ou o mesmo se a regra impedir).
 */
export function paintDay(days, idx, on, { min = 2, max = 6 } = {}) {
  const set = new Set(days || []);
  if (on) {
    if (set.has(idx) || set.size >= max) return days || [];
    set.add(idx);
  } else {
    if (!set.has(idx) || set.size <= min) return days || [];
    set.delete(idx);
  }
  return [...set].sort((a, b) => a - b);
}

/* ---------- Sessão (minutos) ---------- */

/** Médias por dia de treino de um plano gerado: exercícios e séries (arredondadas). */
export function sessionStats(plan) {
  const days = (plan || []).filter((d) => Array.isArray(d.exercises) && d.exercises.length > 0);
  if (!days.length) return { days: 0, exercises: 0, sets: 0, weeklySets: 0, blocks: [], firstDay: [] };
  const ex = days.reduce((s, d) => s + d.exercises.length, 0) / days.length;
  const sets = days.reduce((s, d) => s + d.exercises.reduce((a, e) => a + (Number(e.defaultSets) || 3), 0), 0) / days.length;
  // Blocos do primeiro dia de treino (largura proporcional às séries de cada exercício) e a lista desse treino
  const blocks = days[0].exercises.map((e, i) => ({ id: `${i}-${e.id || e.name || ''}`, sets: Number(e.defaultSets) || 3 }));
  const firstDay = days[0].exercises.map((e, i) => ({ id: `${i}-${e.id || e.name || ''}`, name: e.name || e.nome || 'Exercício', sets: Number(e.defaultSets) || 3, reps: e.suggestedReps || '' }));
  const weeklySets = days.reduce((s, d) => s + d.exercises.reduce((a, e) => a + (Number(e.defaultSets) || 3), 0), 0);
  return { days: days.length, exercises: Math.round(ex), sets: Math.round(sets), weeklySets, blocks, firstDay };
}

/* ---------- Catálogo (local) ---------- */

/** Ambientes que cada local abre (espelha LOCATIONS[].environments). */
export const LOCATION_ENVIRONMENTS = {
  gym: ['gym', 'home_minimal', 'home_no_equip'],
  home_gym: ['home_minimal', 'home_no_equip'],
  bodyweight: ['home_no_equip']
};

/** Um ponto por exercício, do mais acessível (peso corporal) ao de ginásio, para o acender crescer em onda. */
export function catalogDots(counts) {
  if (!counts) return [];
  const order = ['home_no_equip', 'home_minimal', 'gym'];
  return order.flatMap((env) => Array.from({ length: counts[env] || 0 }, () => env));
}

export function availableCount(counts, location) {
  if (!counts || !LOCATION_ENVIRONMENTS[location]) return 0;
  return LOCATION_ENVIRONMENTS[location].reduce((s, env) => s + (counts[env] || 0), 0);
}

/* ---------- Mapa corporal (restrições e foco) ---------- */

/** Regiões do desenho anatómico (src/components/recovery/bodyPaths.js) que cada prioridade acende. */
export const PRIORITY_REGIONS = {
  upper_chest: ['peito'],
  back_vtaper: ['costas'],
  glutes_hams: ['gluteos', 'posteriores'],
  arms: ['biceps', 'triceps'],
  shoulders: ['ombros'],
  quads: ['quadriceps']
};

/** Zonas de dor desenhadas sobre as regiões vizinhas (as articulações não são regiões do desenho). */
export const INJURY_REGIONS = {
  shoulder: ['ombros'],
  lower_back: ['costas'],
  knee: ['quadriceps', 'gemeos'],
  wrist_elbow: ['antebracos'],
  hip: ['gluteos', 'adutores']
};

/** Qual prioridade ou lesão um toque numa região significa, em cada modo. */
export function regionTarget(region, mode) {
  const map = mode === 'pain' ? INJURY_REGIONS : PRIORITY_REGIONS;
  return Object.keys(map).find((k) => map[k].includes(region)) || null;
}

/** Conjunto de regiões acesas para uma lista de ids (prioridades ou lesões). */
export function regionsFor(ids, mode) {
  const map = mode === 'pain' ? INJURY_REGIONS : PRIORITY_REGIONS;
  return new Set((ids || []).flatMap((id) => map[id] || []));
}

/* ---------- Assinatura final (radar de 6 eixos) ---------- */

export const SIGNATURE_AXES = [
  { id: 'load', label: 'Carga' },
  { id: 'volume', label: 'Volume' },
  { id: 'frequency', label: 'Dias' },
  { id: 'density', label: 'Pausas' },
  { id: 'experience', label: 'Experiência' },
  { id: 'hybrid', label: 'Desporto' }
];
const LEVEL_LABEL = { beginner: 'Iniciante', intermediate: 'Intermédio', advanced: 'Avançado' };

const GOAL_LOAD = { strength: 1, hypertrophy: 0.75, conditioning: 0.55, fat_loss: 0.5 };
const LEVEL_SCORE = { beginner: 0.34, intermediate: 0.67, advanced: 1 };
const SPORT_LOAD = { recreational: 0.45, moderate: 0.7, competitive: 1 };

/**
 * Por eixo: `value` de 0 a 1 só para a forma do radar e `display` com o número real que se mostra
 * (repetições dos compostos, séries por semana, dias, pausa em segundos, nível, dias de desporto).
 * Nunca se mostram pontuações de 0 a 100: seriam precisão falsa.
 */
export function signatureValues(profile, plan) {
  const stats = sessionStats(plan);
  const weeklySets = stats.weeklySets;
  const sig = goalSignature(profile?.primaryGoal) || goalSignature('hypertrophy');
  const rest = sig.compound.rest;
  const sportDays = profile?.hasSport ? (profile.sportDays || []).length : 0;
  const v = {
    load: GOAL_LOAD[profile?.primaryGoal] ?? 0.6,
    volume: clamp(weeklySets / 140, 0.12, 1),
    frequency: clamp((profile?.daysPerWeek || stats.days || 3) / 6, 0.2, 1),
    density: clamp(1 - (rest - 60) / (150 - 60), 0.15, 1),
    experience: LEVEL_SCORE[profile?.experienceLevel] ?? 0.34,
    hybrid: sportDays ? clamp((sportDays / 4) * (SPORT_LOAD[profile.sportIntensity] ?? 0.6), 0.15, 1) : 0.08
  };
  const days = profile?.daysPerWeek || stats.days || 0;
  const display = {
    load: `${sig.compound.min} a ${sig.compound.max} reps`,
    volume: weeklySets ? `${weeklySets} séries` : '-',
    frequency: days ? `${days} ${days === 1 ? 'dia' : 'dias'}` : '-',
    density: `${rest} s`,
    experience: LEVEL_LABEL[profile?.experienceLevel] || '-',
    hybrid: sportDays ? `${sportDays} ${sportDays === 1 ? 'dia' : 'dias'}` : 'Só ginásio'
  };
  return SIGNATURE_AXES.map((a) => ({ ...a, value: Math.round(v[a.id] * 100) / 100, display: display[a.id] }));
}

/** Pontos do polígono do radar (centro cx, cy; raio r) para valores 0 a 1, eixo 0 no topo. */
export function radarPoints(values, cx, cy, r) {
  const n = values.length;
  return values.map((val, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * r * val, cy + Math.sin(a) * r * val];
  });
}
