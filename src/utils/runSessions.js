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

const STRUCTURES = {
  z2_easy: () => ({
    label: 'Z2 30 min',
    steps: [{ kind: 'easy', seconds: min(30) }]
  }),
  tempo: () => ({
    label: 'Limiar 20 min',
    steps: [
      { kind: 'warmup', seconds: min(10) },
      { kind: 'tempo', seconds: min(20) },
      { kind: 'cooldown', seconds: min(10) }
    ]
  }),
  intervals: () => ({
    label: 'Tiros 6×2 min',
    steps: [
      { kind: 'warmup', seconds: min(10) },
      ...intervalBlock(6, min(2), min(2)),
      { kind: 'cooldown', seconds: min(5) }
    ]
  }),
  long_run: (km) => ({
    label: `Longão ${km} km`,
    steps: [{ kind: 'long', km }]
  })
};

export const GUIDED_SESSION_ORDER = ['z2_easy', 'tempo', 'intervals', 'long_run'];

/** Constrói o objetivo (target) de uma sessão guiada; o longão leva os km no id para sobreviver a reinícios. */
export function buildGuidedTarget(sessionType, { weeklyGoalKm = 10, longRunKm = null } = {}) {
  const make = STRUCTURES[sessionType];
  if (!make) return null;
  if (sessionType === 'long_run') {
    const km = Math.min(42, Math.max(3, Math.round(Number(longRunKm) || getLongRunKm(weeklyGoalKm))));
    const s = make(km);
    return { id: `guided_long_run_${km}`, label: s.label, type: 'distance', value: km, guided: 'long_run', steps: s.steps };
  }
  const s = make();
  const total = s.steps.reduce((acc, st) => acc + (st.seconds || 0), 0);
  return { id: `guided_${sessionType}`, label: s.label, type: 'time', value: total, guided: sessionType, steps: s.steps };
}

/** Resolve um id de objetivo guiado ("guided_tempo", "guided_long_run_14"); devolve null se não for guiado. */
export function parseGuidedTargetId(id) {
  const str = String(id || '');
  if (!str.startsWith('guided_')) return null;
  const long = str.match(/^guided_long_run_(\d{1,2})$/);
  if (long) return buildGuidedTarget('long_run', { longRunKm: Number(long[1]) });
  return buildGuidedTarget(str.slice('guided_'.length));
}

/** Descrição curta da estrutura para o ecrã inicial. */
export function describeGuidedTarget(target) {
  if (!target?.guided) return '';
  switch (target.guided) {
    case 'z2_easy':
      return '30 min em ritmo de conversa. Se não consegues falar, abranda.';
    case 'tempo':
      return '10 min leve · 20 min a ritmo de limiar · 10 min leve.';
    case 'intervals':
      return '10 min leve · 6 × (2 min forte + 2 min leve) · 5 min leve.';
    case 'long_run':
      return `${target.value} km sempre em ritmo leve. A voz avisa a meio e nos últimos 2 km.`;
    default:
      return '';
  }
}

const STEP_LABELS = {
  warmup: 'Aquecimento',
  easy: 'Ritmo leve',
  tempo: 'Limiar',
  hard: 'Forte',
  recover: 'Recupera',
  cooldown: 'Volta à calma',
  long: 'Longão'
};

export function stepLabel(step) {
  return STEP_LABELS[step?.kind] || '';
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
  const m = Math.round(sec / 60);
  return m === 1 ? '1 minuto' : `${m} minutos`;
}

/** Fala ao entrar num passo (índice 0 = arranque). */
export function buildStepCue(step) {
  if (!step) return 'Sessão concluída. Bom trabalho. Podes terminar a corrida.';
  const dur = minutesText(step.seconds || 0);
  switch (step.kind) {
    case 'warmup':
      return `Aquecimento. ${dur} em ritmo leve.`;
    case 'easy':
      return `${dur} em ritmo de conversa.`;
    case 'tempo':
      return `Limiar. ${dur} em esforço forte mas controlado.`;
    case 'hard':
      return `Série ${step.rep} de ${step.reps}. Forte, ${dur}.`;
    case 'recover':
      return `Recupera. Trote leve, ${dur}.`;
    case 'cooldown':
      return `Volta à calma. ${dur} leves.`;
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
  if (prevKm < half && nowKm >= half) return `Metade do longão. Mantém o ritmo leve.`;
  const lastTwo = total - 2;
  if (total >= 6 && prevKm < lastTwo && nowKm >= lastTwo) return 'Faltam 2 quilómetros. Termina com calma.';
  return null;
}

/** Sessões por tempo não devem auto-pausar: na recuperação dos tiros o atleta pode parar e o relógio tem de andar. */
export function isTimeGuided(target) {
  return Boolean(target?.guided) && target.type === 'time';
}
