import { tr } from '../i18n/tr.js';
/**
 * runSessions.js — Sessões de corrida guiadas por voz (Z2 com ou sem acelerações, limiar contínuo ou em blocos, tiros, longão).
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

/** Acelerações no fim de uma Z2: 6 × 20 s rápido e solto, com 1 min de trote entre elas. */
const STRIDES = 6;
function strideBlock() {
  const steps = [];
  for (let i = 1; i <= STRIDES; i += 1) {
    steps.push({ kind: 'stride', seconds: 20, rep: i, reps: STRIDES });
    if (i < STRIDES) steps.push({ kind: 'recover', seconds: 60, rep: i, reps: STRIDES });
  }
  return steps;
}

/** Recuperação entre tiros: igual ao tiro até 2 min, depois 2 min. */
const recoverMinFor = (hard) => Math.min(hard, 2);

const STRUCTURES = {
  z2_easy: (m, { strides } = {}) => ({
    label: strides ? tr('running:sessions.z2MinAceleracoes', { m, n: STRIDES }) : tr('running:sessions.z2Min', { m: m }),
    steps: [{ kind: 'easy', seconds: min(m) }, ...(strides ? strideBlock() : [])]
  }),
  tempo: (m, { block } = {}) => {
    if (!block) {
      return {
        label: tr('running:sessions.limiarMin', { m: m }),
        steps: [
          { kind: 'warmup', seconds: min(10) },
          { kind: 'tempo', seconds: min(m) },
          { kind: 'cooldown', seconds: min(10) }
        ]
      };
    }
    // Limiar em blocos ("cruise intervals"): o mesmo esforço com 2 min de trote entre blocos
    const n = m / block;
    const steps = [{ kind: 'warmup', seconds: min(10) }];
    for (let i = 1; i <= n; i += 1) {
      steps.push({ kind: 'tempo', seconds: min(block), rep: i, reps: n });
      if (i < n) steps.push({ kind: 'recover', seconds: min(2), rep: i, reps: n });
    }
    steps.push({ kind: 'cooldown', seconds: min(10) });
    return { label: tr('running:sessions.limiarBlocos', { n, m: block }), steps };
  },
  intervals: (reps, { hard = 2 } = {}) => ({
    label: hard === 2 ? tr('running:sessions.tiros2Min', { reps: reps }) : tr('running:sessions.tirosMin', { reps, m: hard }),
    steps: [
      { kind: 'warmup', seconds: min(10) },
      ...intervalBlock(reps, min(hard), min(recoverMinFor(hard))),
      { kind: 'cooldown', seconds: min(5) }
    ]
  }),
  long_run: (km, { mp } = {}) => ({
    label: mp ? tr('running:sessions.longaoKmRitmoProva', { km, mp }) : tr('running:sessions.longaoKm', { km: km }),
    steps: mp ? [{ kind: 'long', km: km - mp }, { kind: 'race_pace', km: mp }] : [{ kind: 'long', km }]
  })
};

export const GUIDED_SESSION_ORDER = ['z2_easy', 'tempo', 'intervals', 'long_run'];

/**
 * Variantes dos planos (sufixo do id): "s" acelerações no fim da Z2, "b10" limiar em blocos de 10 min,
 * "m3" tiros de 3 min, "mp6" longão com os últimos 6 km no ritmo de prova.
 */
const VARIANT_RE = { z2_easy: /^s$/, tempo: /^b(\d{1,2})$/, intervals: /^m(\d)$/, long_run: /^mp(\d{1,2})$/ };

function parseVariant(type, variant) {
  if (!variant) return {};
  const m = String(variant).match(VARIANT_RE[type] || /$^/);
  if (!m) return null;
  if (type === 'z2_easy') return { strides: true };
  const n = Number(m[1]);
  if (type === 'tempo') return n >= 5 && n <= 20 ? { block: n } : null;
  if (type === 'intervals') return n >= 1 && n <= 5 ? { hard: n } : null;
  return n >= 1 ? { mp: n } : null;
}

/**
 * Constrói o objetivo (target) de uma sessão guiada; o longão leva os km no id para sobreviver a reinícios.
 * `variant` (opcional) segue VARIANT_RE; uma variante inválida é ignorada.
 */
export function buildGuidedTarget(sessionType, { weeklyGoalKm = 10, longRunKm = null, param = null, variant = null } = {}) {
  const make = STRUCTURES[sessionType];
  if (!make) return null;
  const [lo, hi] = PARAM_RANGE[sessionType];
  const opts = parseVariant(sessionType, variant) || {};
  if (sessionType === 'long_run') {
    const km = Math.min(hi, Math.max(lo, Math.round(Number(longRunKm ?? param) || getLongRunKm(weeklyGoalKm))));
    const mp = opts.mp ? Math.min(opts.mp, km - 1) : 0;
    const s = make(km, mp ? { mp } : {});
    const suffix = mp ? `_mp${mp}` : '';
    return { id: `guided_long_run_${km}${suffix}`, label: s.label, type: 'distance', value: km, guided: 'long_run', param: km, ...(mp ? { mp } : {}), steps: s.steps };
  }
  if (opts.hard === 2) delete opts.hard;
  const def = DEFAULT_PARAM[sessionType];
  let value = Math.min(hi, Math.max(lo, Math.round(Number(param) || def)));
  // Blocos inteiros: o total de minutos de limiar arredonda para um múltiplo do bloco (pelo menos 2 blocos)
  if (opts.block) value = Math.max(2, Math.round(value / opts.block)) * opts.block;
  const s = make(value, opts);
  const total = s.steps.reduce((acc, st) => acc + (st.seconds || 0), 0);
  const suffix = opts.strides ? '_s' : opts.block ? `_b${opts.block}` : opts.hard ? `_m${opts.hard}` : '';
  const id = value === def && !suffix ? `guided_${sessionType}` : `guided_${sessionType}_${value}${suffix}`;
  return { id, label: s.label, type: 'time', value: total, guided: sessionType, param: value, ...opts, steps: s.steps };
}

const GUIDED_ID_RE = /^guided_(z2_easy|tempo|intervals|long_run)(?:_(\d{1,3}))?(?:_([a-z]{1,2}\d{0,2}))?$/;

function matchGuidedId(id) {
  const m = String(id || '').match(GUIDED_ID_RE);
  if (!m) return null;
  if (m[1] === 'long_run' && !m[2]) return null;
  if (m[3] && (!m[2] || !parseVariant(m[1], m[3]))) return null;
  return { type: m[1], param: m[2] ? Number(m[2]) : null, variant: m[3] || null };
}

/** Resolve um id de objetivo guiado ("guided_tempo", "guided_tempo_30_b10", "guided_long_run_24_mp6"); null se não for guiado. */
export function parseGuidedTargetId(id) {
  const m = matchGuidedId(id);
  return m ? buildGuidedTarget(m.type, { param: m.param, variant: m.variant }) : null;
}

/** Tipo de sessão guiada a partir do id ("guided_intervals_8_m3" -> "intervals"); null se não for guiado. */
export function guidedTypeFromTargetId(id) {
  return matchGuidedId(id)?.type || null;
}

/** Descrição curta da estrutura para o ecrã inicial. */
export function describeGuidedTarget(target) {
  if (!target?.guided) return '';
  switch (target.guided) {
    case 'z2_easy':
      return target.strides
        ? tr('running:sessions.descZ2Aceleracoes', { param: target.param, n: STRIDES })
        : tr('running:sessions.minEmRitmoDe', { param: target.param });
    case 'tempo':
      return target.block
        ? tr('running:sessions.descLimiarBlocos', { n: target.param / target.block, m: target.block })
        : tr('running:sessions.t10MinLeveMin', { param: target.param });
    case 'intervals':
      return target.hard
        ? tr('running:sessions.descTirosMin', { param: target.param, m: target.hard, r: recoverMinFor(target.hard) })
        : tr('running:sessions.t10MinLeve2', { param: target.param });
    case 'long_run':
      return target.mp
        ? tr('running:sessions.descLongaoRitmoProva', { value: target.value, easy: target.value - target.mp, mp: target.mp })
        : tr('running:sessions.kmSempreEmRitmo', { value: target.value });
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
  long: 'running:sessions.longao',
  stride: 'running:sessions.aceleracao',
  race_pace: 'running:sessions.ritmoDeProva'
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
      return step.reps
        ? tr('running:sessions.cueBlocoLimiar', { rep: step.rep, reps: step.reps, dur })
        : tr('running:sessions.limiarEmEsforcoForte', { dur: dur });
    case 'stride':
      return tr('running:sessions.cueAceleracao', { rep: step.rep, reps: step.reps });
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
 * Marcos de distância do longão: metade, início do final no ritmo de prova e "faltam 2 km".
 * Devolve a fala do marco cruzado entre prevKm e nowKm, ou null.
 */
export function longRunMilestoneCue(target, prevKm, nowKm) {
  if (target?.guided !== 'long_run' || !(target.value > 0)) return null;
  const total = target.value;
  const mp = Number(target.mp) || 0;
  const crossed = (km) => prevKm < km && nowKm >= km;
  if (mp && crossed(total - mp)) return tr('running:sessions.comecaRitmoDeProva', { mp });
  const half = total / 2;
  if (crossed(half) && (!mp || half < total - mp)) return tr('running:sessions.metadeDoLongaoMantem');
  const lastTwo = total - 2;
  if (total >= 6 && crossed(lastTwo)) return mp ? tr('running:sessions.faltam2RitmoDeProva') : tr('running:sessions.faltam2QuilometrosTermina');
  return null;
}

/** Sessões por tempo não devem auto-pausar: na recuperação dos tiros o atleta pode parar e o relógio tem de andar. */
export function isTimeGuided(target) {
  return Boolean(target?.guided) && target.type === 'time';
}
