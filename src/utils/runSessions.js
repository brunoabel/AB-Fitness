import { tr } from '../i18n/tr.js';
/**
 * runSessions.js — Sessões de corrida guiadas por voz (Z2, limiar, intervalados, longão).
 * Lógica pura: estrutura das sessões, passo atual a partir do tempo em movimento/distância e falas de transição.
 */

const min = (m) => m * 60;

function intervalBlock(reps, hardSec, easySec) {
  const steps = [];
  for (let i = 1; i <= reps; i += 1) {
    steps.push({ kind: 'hard', seconds: hardSec, rep: i, reps });
    if (i < reps) steps.push({ kind: 'recover', seconds: easySec, rep: i, reps });
  }
  return steps;
}

/** Longão ≈ 35% do volume semanal, entre 6 e 32 km (acima de 32 km o retorno diminui para a maioria). */
export function getLongRunKm(weeklyGoalKm = 10) {
  const km = Math.round((Number(weeklyGoalKm) || 10) * 0.35);
  return Math.min(32, Math.max(6, km));
}

// Parâmetro de cada sessão (minutos, séries ou km): o valor por defeito mantém o id curto ("guided_tempo")
const DEFAULT_PARAM = { z2_easy: 30, tempo: 20, intervals: 6 };
const PARAM_RANGE = { z2_easy: [10, 120], tempo: [10, 60], intervals: [2, 12], long_run: [3, 42] };

const STRUCTURES = {
  z2_easy: (m) => ({
    label: tr('running:sessions.z2Min', { m: m }),
    steps: [{ kind: 'easy', seconds: min(m) }]
  }),
  tempo: (m) => ({
    label: tr('running:sessions.limiarMin', { m: m }),
    steps: [
      { kind: 'warmup', seconds: min(10) },
      { kind: 'tempo', seconds: min(m) },
      { kind: 'cooldown', seconds: min(10) }
    ]
  }),
  intervals: (reps) => ({
    label: tr('running:sessions.tiros2Min', { reps: reps }),
    steps: [
      { kind: 'warmup', seconds: min(10) },
      ...intervalBlock(reps, min(2), min(2)),
      { kind: 'cooldown', seconds: min(5) }
    ]
  }),
  long_run: (km) => ({
    label: tr('running:sessions.longaoKm', { km: km }),
    steps: [{ kind: 'long', km }]
  })
};

export const GUIDED_SESSION_ORDER = ['z2_easy', 'tempo', 'intervals', 'long_run'];

/** Constrói o objetivo (target) de uma sessão guiada; o longão leva os km no id para sobreviver a reinícios. */
export function buildGuidedTarget(sessionType, { weeklyGoalKm = 10, longRunKm = null, param = null } = {}) {
  const make = STRUCTURES[sessionType];
  if (!make) return null;
  const [lo, hi] = PARAM_RANGE[sessionType];
  if (sessionType === 'long_run') {
    const km = Math.min(hi, Math.max(lo, Math.round(Number(longRunKm ?? param) || getLongRunKm(weeklyGoalKm))));
    const s = make(km);
    return { id: `guided_long_run_${km}`, label: s.label, type: 'distance', value: km, guided: 'long_run', param: km, steps: s.steps };
  }
  const def = DEFAULT_PARAM[sessionType];
  const value = Math.min(hi, Math.max(lo, Math.round(Number(param) || def)));
  const s = make(value);
  const total = s.steps.reduce((acc, st) => acc + (st.seconds || 0), 0);
  const id = value === def ? `guided_${sessionType}` : `guided_${sessionType}_${value}`;
  return { id, label: s.label, type: 'time', value: total, guided: sessionType, param: value, steps: s.steps };
}

/** Resolve um id de objetivo guiado ("guided_tempo", "guided_tempo_25", "guided_long_run_14"); null se não for guiado. */
export function parseGuidedTargetId(id) {
  const m = String(id || '').match(/^guided_(z2_easy|tempo|intervals|long_run)(?:_(\d{1,3}))?$/);
  if (!m) return null;
  if (m[1] === 'long_run' && !m[2]) return null;
  return buildGuidedTarget(m[1], { param: m[2] ? Number(m[2]) : null });
}

/** Tipo de sessão guiada a partir do id ("guided_intervals_8" -> "intervals"); null se não for guiado. */
export function guidedTypeFromTargetId(id) {
  const m = String(id || '').match(/^guided_(z2_easy|tempo|intervals|long_run)(?:_\d{1,3})?$/);
  return m ? m[1] : null;
}

/** Descrição curta da estrutura para o ecrã inicial. */
export function describeGuidedTarget(target) {
  if (!target?.guided) return '';
  switch (target.guided) {
    case 'z2_easy':
      return tr('running:sessions.minEmRitmoDe', { param: target.param });
    case 'tempo':
      return tr('running:sessions.t10MinLeveMin', { param: target.param });
    case 'intervals':
      return tr('running:sessions.t10MinLeve2', { param: target.param });
    case 'long_run':
      return tr('running:sessions.kmSempreEmRitmo', { value: target.value });
    default:
      return '';
  }
}

const STEP_LABELS = {
  warmup: 'running:sessions.aquecimento',
  easy: 'running:sessions.ritmoLeve',
  tempo: 'running:sessions.limiar',
  hard: 'running:sessions.forte',
  recover: 'running:sessions.recupera',
  cooldown: 'running:sessions.voltaACalma',
  long: 'running:sessions.longao'
};

export function stepLabel(step) {
  const key = STEP_LABELS[step?.kind];
  return key ? tr(key) : '';
}

/**
 * Passo atual de uma sessão guiada por tempo (segundos em movimento).
 * Devolve { index, step, remainingSec, done } ou null para sessões sem passos por tempo.
 */
export function resolveGuidedStep(target, elapsedSeconds = 0) {
  const steps = Array.isArray(target?.steps) ? target.steps : [];
  if (steps.length === 0 || steps.some((s) => !s.seconds)) return null;
  const t = Math.max(0, Math.floor(Number(elapsedSeconds) || 0));
  let start = 0;
  for (let i = 0; i < steps.length; i += 1) {
    const end = start + steps[i].seconds;
    if (t < end) return { index: i, step: steps[i], remainingSec: end - t, done: false };
    start = end;
  }
  return { index: steps.length, step: null, remainingSec: 0, done: true };
}

function minutesText(sec) {
  return tr('voice:minutes', { count: Math.round(sec / 60) });
}

/** Fala ao entrar num passo (índice 0 = arranque). */
export function buildStepCue(step) {
  if (!step) return tr('running:sessions.sessaoConcluidaBomTrabalho');
  const dur = minutesText(step.seconds || 0);
  switch (step.kind) {
    case 'warmup':
      return tr('running:sessions.cueAquecimento', { dur });
    case 'easy':
      return tr('running:sessions.emRitmoDeConversa', { dur: dur });
    case 'tempo':
      return tr('running:sessions.limiarEmEsforcoForte', { dur: dur });
    case 'hard':
      return tr('running:sessions.serieDeForte', { rep: step.rep, reps: step.reps, dur: dur });
    case 'recover':
      return tr('running:sessions.cueRecupera', { dur });
    case 'cooldown':
      return tr('running:sessions.voltaACalmaLeves', { dur: dur });
    default:
      return '';
  }
}

/**
 * Marcos de distância do longão: metade e "faltam 2 km". Devolve a fala do marco cruzado entre
 * prevKm e nowKm, ou null.
 */
export function longRunMilestoneCue(target, prevKm, nowKm) {
  if (target?.guided !== 'long_run' || !(target.value > 0)) return null;
  const total = target.value;
  const half = total / 2;
  if (prevKm < half && nowKm >= half) return tr('running:sessions.metadeDoLongaoMantem');
  const lastTwo = total - 2;
  if (total >= 6 && prevKm < lastTwo && nowKm >= lastTwo) return tr('running:sessions.faltam2QuilometrosTermina');
  return null;
}

/** Sessões por tempo não devem auto-pausar: na recuperação dos tiros o atleta pode parar e o relógio tem de andar. */
export function isTimeGuided(target) {
  return Boolean(target?.guided) && target.type === 'time';
}
