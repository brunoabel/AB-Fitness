/**
 * Matemática pura dos instrumentos do onboarding (testável, sem React).
 * Tudo o que um ecrã mostra sai daqui e daqui vem do motor real: tabelas de prescrição (src/engine/prescription.js)
 * e o gerador de planos. Nada de números decorativos.
 */
import { PRESCRIPTION_TABLES } from '../../engine/prescription.js';
import { platesPerSide } from '../../utils/strengthMetrics.js';

const { REP_TABLE, RIR_TABLE, START_SETS } = PRESCRIPTION_TABLES;

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/* ---------- Objetivo: espectro de repetições e descanso ---------- */

export const REP_AXIS = { min: 1, max: 20 };
export const REP_CLASSES = [
  { id: 'heavy', label: 'Pesado' },
  { id: 'compound', label: 'Composto' },
  { id: 'isolation', label: 'Isolamento' }
];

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
export const TIMELINE_MARKS = [
  { at: 0, label: 'Começo' },
  { at: 0.3, label: '6 meses' },
  { at: 0.62, label: '2 anos' },
  { at: 1, label: '5+ anos' }
];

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

/* ---------- Mostrador rotativo (idade) ---------- */

export const DIAL_SWEEP = 300; // graus úteis do mostrador, abertos em baixo
const DIAL_START = 90 + (360 - DIAL_SWEEP) / 2; // começa em baixo à esquerda (sentido horário)

/** Ângulo do ponteiro (graus, 0 = direita, sentido horário) para um valor. */
export function dialAngle(value, min, max) {
  const t = (clamp(value, min, max) - min) / (max - min);
  return DIAL_START + t * DIAL_SWEEP;
}

/** Valor a partir do ângulo do dedo (graus, como Math.atan2 em ecrã: y para baixo). Fora do arco fica no extremo mais próximo. */
export function dialValue(angleDeg, min, max) {
  let a = ((angleDeg % 360) + 360) % 360;
  let rel = (a - DIAL_START + 360) % 360;
  if (rel > DIAL_SWEEP) rel = rel - DIAL_SWEEP < (360 - DIAL_SWEEP) / 2 ? DIAL_SWEEP : 0;
  return Math.round(min + (rel / DIAL_SWEEP) * (max - min));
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
  if (!days.length) return { days: 0, exercises: 0, sets: 0, blocks: [], firstDay: [] };
  const ex = days.reduce((s, d) => s + d.exercises.length, 0) / days.length;
  const sets = days.reduce((s, d) => s + d.exercises.reduce((a, e) => a + (Number(e.defaultSets) || 3), 0), 0) / days.length;
  // Blocos do primeiro dia de treino (largura proporcional às séries de cada exercício) e a lista desse treino
  const blocks = days[0].exercises.map((e, i) => ({ id: `${i}-${e.id || e.name || ''}`, sets: Number(e.defaultSets) || 3 }));
  const firstDay = days[0].exercises.map((e, i) => ({ id: `${i}-${e.id || e.name || ''}`, name: e.name || e.nome || 'Exercício', sets: Number(e.defaultSets) || 3, reps: e.suggestedReps || '' }));
  return { days: days.length, exercises: Math.round(ex), sets: Math.round(sets), blocks, firstDay };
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
  { id: 'frequency', label: 'Frequência' },
  { id: 'density', label: 'Densidade' },
  { id: 'experience', label: 'Técnica' },
  { id: 'hybrid', label: 'Híbrido' }
];

const GOAL_LOAD = { strength: 1, hypertrophy: 0.75, conditioning: 0.55, fat_loss: 0.5 };
const LEVEL_SCORE = { beginner: 0.34, intermediate: 0.67, advanced: 1 };
const SPORT_LOAD = { recreational: 0.45, moderate: 0.7, competitive: 1 };

/**
 * Valores de 0 a 1 por eixo, tirados do perfil e do plano gerado:
 * carga (objetivo), volume (séries por semana, 140 = topo), frequência (dias / 6), densidade (descanso dos compostos),
 * técnica (experiência) e híbrido (dias de desporto x intensidade).
 */
export function signatureValues(profile, plan) {
  const stats = sessionStats(plan);
  const weeklySets = stats.sets * stats.days;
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
  return SIGNATURE_AXES.map((a) => ({ ...a, value: Math.round(v[a.id] * 100) / 100 }));
}

/** Pontos do polígono do radar (centro cx, cy; raio r) para valores 0 a 1, eixo 0 no topo. */
export function radarPoints(values, cx, cy, r) {
  const n = values.length;
  return values.map((val, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * r * val, cy + Math.sin(a) * r * val];
  });
}

/* ---------- Peso numa barra olímpica (mesma calculadora de anilhas da app) ---------- */

const LB_PLATES = [45, 35, 25, 10, 5, 2.5];

/**
 * O peso do atleta carregado numa barra: barra de 20 kg (ou 45 lb) e anilhas por lado, com o que sobrar.
 * Usa platesPerSide (src/utils/strengthMetrics.js), a mesma lógica da calculadora de anilhas do treino.
 */
export function barbellLoad(weight, unit = 'kg') {
  const lbs = unit === 'lbs';
  const bar = lbs ? 45 : 20;
  const res = platesPerSide(weight, bar, lbs ? LB_PLATES : undefined);
  if (!res) return { bar, plates: [], remainder: 0 };
  return { bar, plates: res.plates, remainder: res.remainder };
}
