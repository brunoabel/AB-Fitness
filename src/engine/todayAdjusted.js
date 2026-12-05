/**
 * "Hoje, ajustado" (PRO): ajusta a sessão do dia aos sinais reais e explica cada mudança numa linha legível.
 * Puro e determinístico: a apresentação do PRO usa-o com sinais de exemplo e o painel com os sinais do atleta.
 *
 * Sinais aceites (todos opcionais):
 * - readiness: 0 a 100 (prontidão do dia)
 * - runYesterday: { distanceKm, kind: 'long'|'intervals'|'easy' }
 * - matchYesterday / matchTomorrow: jogo de futebol na véspera ou no dia seguinte
 * - acwrStatus: 'high_risk' | 'caution' | ...
 * - painAreas: ['shoulder', 'knee', 'lower_back', 'wrist_elbow', 'hip']
 * - freshMuscles: músculos com fadiga alta no mapa de recuperação (ex.: ['quads'])
 */
import { getExerciseMeta } from './exerciseMeta.js';

const LEG_MUSCLES = new Set(['quads', 'hamstrings', 'glutes', 'adductors', 'calves']);

export const PAIN_LABEL = {
  shoulder: 'Dor no ombro',
  knee: 'Dor no joelho',
  lower_back: 'Dor lombar',
  wrist_elbow: 'Dor no pulso ou cotovelo',
  hip: 'Dor na anca'
};

const roundLoad = (kg) => Math.round(kg * 2) / 2;

function isLegExercise(meta) {
  if (!meta?.muscles) return false;
  return Object.entries(meta.muscles).some(([k, v]) => v === 1 && LEG_MUSCLES.has(k));
}

function isCompound(meta) {
  return meta?.repClass === 'heavy' || meta?.repClass === 'compound';
}

function primaryMuscles(meta) {
  return meta?.muscles ? Object.keys(meta.muscles).filter((k) => meta.muscles[k] === 1) : [];
}

/**
 * @param {{ exercises: Array<object> }} session sessão do plano (exercícios com id, name, defaultSets e, opcionalmente, weight)
 * @param {object} signals ver cabeçalho
 * @param {{ substitute?: (exercise: object, joint: string) => object|null }} [opts]
 * @returns {{ exercises: object[], changes: Array<{ exerciseId: string, name: string, detail: string, reason: string }>, reasons: string[] }}
 */
export function adjustTodaySession(session, signals = {}, opts = {}) {
  const list = Array.isArray(session?.exercises) ? session.exercises : [];
  const readiness = Number.isFinite(Number(signals.readiness)) ? Number(signals.readiness) : null;
  const run = signals.runYesterday || null;
  const hardRun = Boolean(run && (run.kind === 'long' || run.kind === 'intervals' || Number(run.distanceKm) >= 14));
  const legGuard = hardRun || Boolean(signals.matchYesterday || signals.matchTomorrow);
  const legReason = signals.matchTomorrow
    ? 'jogo amanhã'
    : signals.matchYesterday
      ? 'jogo ontem'
      : run?.kind === 'intervals'
        ? 'intervalados ontem'
        : 'longão ontem';
  const highLoad = signals.acwrStatus === 'high_risk';
  const pain = new Set(Array.isArray(signals.painAreas) ? signals.painAreas : []);
  const tired = new Set(Array.isArray(signals.freshMuscles) ? signals.freshMuscles : []);

  const reasons = [];
  if (readiness !== null && readiness < 65) reasons.push(`prontidão ${readiness}`);
  if (legGuard) reasons.push(legReason);
  if (highLoad) reasons.push('carga semanal muito acima do habitual');
  for (const p of pain) if (PAIN_LABEL[p]) reasons.push(PAIN_LABEL[p].toLowerCase());

  const changes = [];
  const exercises = list.map((ex) => {
    const meta = getExerciseMeta(ex);
    let next = { ...ex };
    const parts = [];
    const why = [];
    let loadCut = 0;
    let setCut = 0;

    // 1. Dor numa articulação: troca por uma variação que a poupa (nunca é preciso PRO para treinar com segurança)
    const joint = [...pain].find((j) => meta?.contra?.[j] === 'avoid' || meta?.contra?.[j] === 'caution');
    if (joint) {
      const sub = typeof opts.substitute === 'function' ? opts.substitute(ex, joint) : null;
      if (sub && sub.id !== ex.id) {
        next = { ...next, id: sub.id, name: sub.name || sub.nome || next.name, swappedFrom: ex.id };
        parts.push(`trocado por ${sub.name || sub.nome}`);
      } else {
        setCut = Math.max(setCut, 1);
        loadCut = Math.max(loadCut, 0.15);
      }
      why.push(`${PAIN_LABEL[joint].toLowerCase()}`);
    }

    // 2. Prontidão baixa: menos carga nos compostos e uma série a menos com prontidão muito baixa
    if (readiness !== null && readiness < 65 && isCompound(meta)) {
      loadCut = Math.max(loadCut, readiness < 50 ? 0.1 : 0.05);
      if (readiness < 50) setCut = Math.max(setCut, 1);
      why.push(`prontidão ${readiness}`);
    }

    // 3. Pernas protegidas de corrida dura ou jogo
    if (legGuard && isLegExercise(meta)) {
      loadCut = Math.max(loadCut, 0.1);
      setCut = Math.max(setCut, 1);
      why.push(legReason);
    }

    // 4. Músculo ainda fatigado no mapa de recuperação
    if (!legGuard && primaryMuscles(meta).some((mu) => tired.has(mu))) {
      setCut = Math.max(setCut, 1);
      why.push('músculo ainda em recuperação');
    }

    // 5. Carga semanal muito alta: uma série a menos em tudo
    if (highLoad) {
      setCut = Math.max(setCut, 1);
      why.push('carga semanal muito acima do habitual');
    }

    if (loadCut > 0) {
      const pct = Math.round(loadCut * 100);
      const weight = Number(ex.weight);
      if (Number.isFinite(weight) && weight > 0) next.weight = roundLoad(weight * (1 - loadCut));
      next.loadMultiplier = Number(((Number(ex.loadMultiplier) || 1) * (1 - loadCut)).toFixed(3));
      parts.push(`menos ${pct}% de carga`);
    }
    if (setCut > 0) {
      const sets = Number(ex.defaultSets) || 3;
      const reduced = Math.max(2, sets - setCut);
      if (reduced < sets) {
        next.defaultSets = reduced;
        parts.push(`${reduced} séries em vez de ${sets}`);
      }
    }

    if (parts.length) {
      const uniqueWhy = [...new Set(why)];
      const detail = parts.join(', ');
      const reason = uniqueWhy.join(' e ');
      next.adjustment = { detail, reason };
      changes.push({ exerciseId: ex.id, name: ex.name || ex.nome || 'Exercício', detail, reason });
    }
    return next;
  });

  return { exercises, changes, reasons };
}

/** Frase única para o cartão do painel: "2 ajustes hoje: prontidão 58 e longão ontem." */
export function summarizeAdjustments(result) {
  const n = result?.changes?.length || 0;
  if (!n) return '';
  const why = result.reasons.length ? `: ${result.reasons.slice(0, 2).join(' e ')}` : '';
  return `${n} ${n === 1 ? 'ajuste' : 'ajustes'} hoje${why}.`;
}

/** Linha legível de um ajuste: "Agachamento: menos 10% de carga. Prontidão baixa e longão ontem." */
export function formatChange(change) {
  if (!change) return '';
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  return `${change.name}: ${change.detail}. ${cap(change.reason)}.`;
}
