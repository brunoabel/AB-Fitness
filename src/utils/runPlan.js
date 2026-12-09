/**
 * runPlan.js — Plano de prova (5K, 10K, meia, maratona) com sessões guiadas.
 * Prática comum de treinadores, não lei científica: ~80% do volume leve, um treino de qualidade por semana,
 * volume a partir do que o atleta já corre (até ~10% a mais por semana), longão limitado a uma fração do
 * volume semanal, semana de alívio a cada 4 e redução nas semanas finais. Treino específico por distância:
 * tiros curtos no 5K/10K, limiar em blocos na meia e na maratona e longão com final no ritmo de prova.
 */

import { RUN_WALK_WEEKS, buildGuidedTarget, guidedTypeFromTargetId } from './runSessions.js';
import { tr } from '../i18n/tr.js';

/**
 * baseWeeklyKm: volume assumido quando o atleta não o indica; peakWeeklyKm: pico com 4 corridas por semana;
 * longShare: fração máxima do volume semanal no longão; minRuns: corridas por semana mínimas para a distância;
 * mpFrom/mpShare: a partir de que ponto do plano o longão acaba no ritmo de prova, e que fração dele. [parâmetros]
 */
export const RACES = {
  '5k': { id: '5k', label: '5K', km: 5, weeks: 6, minWeeks: 4, startLong: 5, peakLong: 8, taperWeeks: 1, targetId: '5km', minRuns: 2, baseWeeklyKm: 10, peakWeeklyKm: 25, longShare: 0.4 },
  '10k': { id: '10k', label: '10K', km: 10, weeks: 8, minWeeks: 6, startLong: 7, peakLong: 14, taperWeeks: 1, targetId: '10km', minRuns: 2, baseWeeklyKm: 15, peakWeeklyKm: 35, longShare: 0.4 },
  half: { id: 'half', label: tr('running:plan.meiaMaratona'), km: 21.0975, weeks: 12, minWeeks: 8, startLong: 9, peakLong: 19, taperWeeks: 2, targetId: '21km', minRuns: 3, baseWeeklyKm: 20, peakWeeklyKm: 45, longShare: 0.45, mpFrom: 0.5, mpShare: 0.25 },
  marathon: { id: 'marathon', label: tr('running:plan.maratona'), km: 42.195, weeks: 16, minWeeks: 12, startLong: 14, peakLong: 32, taperWeeks: 3, targetId: '42km', minRuns: 4, baseWeeklyKm: 30, peakWeeklyKm: 60, longShare: 0.5, mpFrom: 0.35, mpShare: 0.3 }
};
export const RACE_ORDER = ['5k', '10k', 'half', 'marathon'];
export const RUNS_PER_WEEK_OPTIONS = [2, 3, 4, 5];
/** Respostas a "quantos km corres por semana, mais ou menos?". */
export const WEEKLY_KM_CHOICES = [5, 10, 20, 30, 45, 60];

/** Pico de volume conforme as corridas por semana (4 = referência). [parâmetro] */
const RUNS_SCALE = { 2: 0.7, 3: 0.85, 4: 1, 5: 1.1 };
/** Subida máxima do volume semanal de uma semana de carga para a seguinte. [parâmetro] */
const WEEKLY_GROWTH = 1.1;
/** Subida máxima do longão por semana de carga, em km. [parâmetro] */
const LONG_STEP_KM = 2;
/** Ritmo leve assumido sem histórico (6:30/km), só para converter minutos em km. */
const DEFAULT_EASY_PACE = 390;

const DAY_MS = 86400000;
const WEEK_MS = 7 * DAY_MS;

/** Segunda-feira 00:00 local da semana de `d`. */
export function mondayOf(d) {
  const x = new Date(d);
  const day = x.getDay();
  x.setDate(x.getDate() + (day === 0 ? -6 : 1 - day));
  x.setHours(0, 0, 0, 0);
  return x;
}

/** "2027-03-14" -> Date local ao meio-dia (evita saltos de fuso no dia). */
export function parseRaceDate(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
}

const round5 = (n) => Math.round(n / 5) * 5;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const timeOf = (run) => Number(run?.timestamp) || Date.parse(run?.date || '') || 0;
const paceOf = (run) => {
  const explicit = Number(run?.avgPaceSeconds) || 0;
  if (explicit > 0) return explicit;
  const km = Number(run?.distanceKm) || 0;
  const sec = Number(run?.durationSeconds) || 0;
  return km > 0.5 && sec > 0 ? sec / km : 0;
};

/**
 * Ponto de partida do atleta a partir das corridas registadas: km por semana (últimas 4 semanas), corrida mais
 * longa (últimas 8) e ritmo típico (mediana, só para estimar km). Cada valor é null sem dados suficientes.
 */
export function runnerBaseline(runs = [], now = Date.now()) {
  const real = (Array.isArray(runs) ? runs : []).filter((r) => !r?.isSimulation && Number(r?.distanceKm) > 0 && timeOf(r) <= now);
  const last4 = real.filter((r) => now - timeOf(r) <= 28 * DAY_MS);
  const last8 = real.filter((r) => now - timeOf(r) <= 56 * DAY_MS);
  const paces = last4.map(paceOf).filter((p) => p >= 180 && p <= 900).sort((a, b) => a - b);
  return {
    weeklyKm: last4.length ? Math.round((last4.reduce((t, r) => t + Number(r.distanceKm), 0) / 4) * 10) / 10 : null,
    longestKm: last8.length ? Math.round(Math.max(...last8.map((r) => Number(r.distanceKm))) * 10) / 10 : null,
    easyPaceSec: paces.length >= 2 ? Math.round(paces[Math.floor(paces.length / 2)]) : null
  };
}

/** Resposta de WEEKLY_KM_CHOICES mais próxima de um volume medido (null abaixo de 2 km). */
export function nearestWeeklyChoice(km) {
  const n = Number(km);
  if (!(n >= 2)) return null;
  return WEEKLY_KM_CHOICES.reduce((best, c) => (Math.abs(c - n) < Math.abs(best - n) ? c : best), WEEKLY_KM_CHOICES[0]);
}

/** Corridas por semana válidas para a distância (a maratona pede pelo menos 4). */
export function runsOptionsFor(raceId) {
  const min = RACES[raceId]?.minRuns || 2;
  return RUNS_PER_WEEK_OPTIONS.filter((n) => n >= min);
}

/** Dias de corrida por omissão (0 = segunda): longão ao domingo, qualidade a meio da semana. */
const DEFAULT_RUN_DAYS = { 2: [2, 6], 3: [1, 3, 6], 4: [1, 3, 4, 6], 5: [0, 1, 3, 4, 6] };

export function defaultRunDays(runs) {
  return [...(DEFAULT_RUN_DAYS[runs] || DEFAULT_RUN_DAYS[3])];
}

const dayGap = (a, b) => {
  const d = Math.abs(a - b);
  return Math.min(d, 7 - d);
};
const byDay = (a, b) => (a.day ?? 9) - (b.day ?? 9);

/**
 * Dia (0 = segunda) de cada sessão de uma semana: longão ao fim de semana (ou no último dia escolhido),
 * qualidade no dia mais afastado do longão e corridas leves nos restantes. Devolve as sessões por ordem do dia.
 */
export function assignDays(sessions, runDays) {
  const days = [...new Set(runDays || [])].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b) => a - b);
  const out = sessions.map((s) => ({ ...s, day: null }));
  if (days.length < out.length) return out;
  const free = new Set(days);
  const take = (d) => {
    free.delete(d);
    return d;
  };
  const longS = out.find((s) => s.kind === 'long_run');
  const qualityS = out.find((s) => s.kind === 'tempo' || s.kind === 'intervals');
  if (longS) longS.day = take(free.has(6) ? 6 : free.has(5) ? 5 : days.at(-1));
  if (qualityS) {
    const ref = longS?.day ?? null;
    qualityS.day = take([...free].sort((a, b) => (ref === null ? 0 : dayGap(b, ref) - dayGap(a, ref)) || a - b)[0]);
  }
  const rest = [...free].sort((a, b) => a - b);
  out.forEach((s) => {
    if (s.day === null) s.day = rest.shift() ?? null;
  });
  return out.sort(byDay);
}

/** Semana da prova: a prova no dia real; as corridas leves nos dias escolhidos antes dela, evitando a véspera. */
function assignRaceWeek(sessions, runDays, raceDay) {
  const before = [...new Set(runDays || [])].filter((d) => d < raceDay).sort((a, b) => a - b);
  const easy = sessions.filter((s) => s.kind !== 'race');
  const preferred = before.filter((d) => d !== raceDay - 1);
  const pool = preferred.length >= easy.length ? preferred : before;
  const chosen = pool.slice(-easy.length);
  let k = 0;
  return sessions
    .map((s) => (s.kind === 'race' ? { ...s, day: raceDay } : { ...s, day: chosen[k++] ?? null }))
    .sort(byDay);
}

function session(kind, target, extra = {}) {
  return { kind, target, label: target?.label || '', ...extra };
}

/**
 * Treino de qualidade da semana, alternando dois tipos. p = progresso no bloco de carga (0 a 1).
 * Devolve os argumentos de buildGuidedTarget.
 */
function qualityFor(raceId, i, p, recovery) {
  const a = i % 2 === 0;
  let q;
  if (raceId === '5k') {
    if (a) {
      q = p < 0.4 ? { type: 'intervals', param: 8 + Math.round((2 * p) / 0.4), variant: 'm1' }
        : p < 0.75 ? { type: 'intervals', param: 5 + Math.round((2 * (p - 0.4)) / 0.35) }
          : { type: 'intervals', param: 4 + Math.round((p - 0.75) / 0.25), variant: 'm3' };
    } else q = { type: 'tempo', param: round5(15 + 10 * p) };
  } else if (raceId === '10k') {
    if (a) q = p < 0.4 ? { type: 'intervals', param: 5 + Math.round(p / 0.4) } : { type: 'intervals', param: 4 + Math.round((2 * (p - 0.4)) / 0.6), variant: 'm3' };
    else q = p < 0.5 ? { type: 'tempo', param: round5(20 + 20 * p) } : { type: 'tempo', param: 30 + Math.round(p) * 10, variant: 'b10' };
  } else if (raceId === 'half') {
    q = a ? { type: 'intervals', param: 4 + Math.round(2 * p), variant: 'm3' } : { type: 'tempo', param: 20 + Math.round(2 * p) * 10, variant: 'b10' };
  } else {
    q = a ? { type: 'tempo', param: round5(20 + 20 * p) } : { type: 'tempo', param: 20 + Math.round(2 * p) * 10, variant: 'b10' };
  }
  if (recovery) {
    if (q.type === 'intervals') q.param = Math.max(3, q.param - 1);
    else q.param = q.variant ? Math.max(20, q.param - 10) : Math.max(15, q.param - 5);
  }
  return q;
}

/**
 * Gera o plano. Devolve { ok: true, race, weeks: [...], startDate, raceDate, meta } ou { ok: false, error, minWeeks }.
 * Cada semana: { index, start, phase: 'build'|'recovery'|'taper'|'race', km, sessions: [{ kind, target, label, day }] },
 * com as sessões por ordem do dia (0 = segunda; null se os dias escolhidos não chegarem).
 * weeklyKm, longestKm e easyPaceSec descrevem o atleta na criação do plano (sem eles usam-se valores da distância).
 */
export function buildRacePlan({ raceId, raceDate, runsPerWeek = 3, today = new Date(), weeklyKm = null, longestKm = null, easyPaceSec = null, runDays = null } = {}) {
  const race = RACES[raceId];
  const date = parseRaceDate(raceDate);
  if (!race || !date) return { ok: false, error: 'invalid' };
  if (date.getTime() < new Date(today).setHours(0, 0, 0, 0)) return { ok: false, error: 'past' };

  const raceMonday = mondayOf(date);
  const weeksAvailable = Math.round((raceMonday - mondayOf(today)) / WEEK_MS) + 1;
  if (weeksAvailable < race.minWeeks) return { ok: false, error: 'too_soon', minWeeks: race.minWeeks };
  if (weeksAvailable > 52) return { ok: false, error: 'too_far' };

  const runs = clamp(Math.round(Number(runsPerWeek) || 3), race.minRuns, 5);
  const days = Array.isArray(runDays) && new Set(runDays).size === runs ? runDays : defaultRunDays(runs);
  const raceDay = (date.getDay() + 6) % 7;
  const known = Number(weeklyKm) > 0;
  const startKm = Math.max(3, known ? Number(weeklyKm) : race.baseWeeklyKm);
  const peakKm = Math.max(startKm, Math.round(race.peakWeeklyKm * RUNS_SCALE[runs]));
  const pace = clamp(Number(easyPaceSec) || DEFAULT_EASY_PACE, 240, 600);
  const longBase = Number(longestKm) > 0 ? Number(longestKm) : known ? startKm * race.longShare : race.startLong;
  const longStart = clamp(Math.round(longBase), 3, race.peakLong);
  const kmOfSeconds = (sec, speedFactor = 1) => sec / (pace * speedFactor);

  const n = Math.min(race.weeks, weeksAvailable);
  const buildWeeks = n - race.taperWeeks;
  const easyCount = runs - 2;
  /** Teto de uma corrida leve, em minutos (mais alto nas provas longas). [parâmetro] */
  const easyMax = { '5k': 50, '10k': 70, half: 80, marathon: 90 }[race.id];
  const weeks = [];
  let prevVol = startKm;
  let prevLong = longStart;
  let peakVol = 0;
  let peakLong = 0;
  let lastEasyMin = 60;
  let mpNext = true;

  for (let i = 0; i < n; i += 1) {
    const start = new Date(raceMonday.getTime() - (n - 1 - i) * WEEK_MS);
    const isRace = i === n - 1;
    const inTaper = i >= buildWeeks;
    const p = buildWeeks > 1 ? Math.min(1, i / (buildWeeks - 1)) : 1;
    const recovery = !inTaper && i % 4 === 3 && i < buildWeeks - 1;

    if (isRace) {
      const sessions = [session('z2_easy', buildGuidedTarget('z2_easy', { param: 20, variant: 's' }))];
      if (runs >= 4) sessions.push(session('z2_easy', buildGuidedTarget('z2_easy', { param: 20 })));
      sessions.push(session('race', { id: race.targetId, label: tr('running:plan.prova', { label: race.label }), type: 'distance', value: race.km }));
      const km = Math.round(race.km + kmOfSeconds((sessions.length - 1) * 20 * 60));
      weeks.push({ index: i, start, phase: 'race', km, sessions: assignRaceWeek(sessions, days, raceDay) });
      continue;
    }

    let vol;
    let longKm;
    let quality;
    let mp = 0;
    if (inTaper) {
      // Redução: volume e longão a descer, um treino de qualidade curto para manter o ritmo
      const t = i - buildWeeks;
      const volF = race.taperWeeks === 3 ? [0.8, 0.6] : [0.7];
      const longF = race.taperWeeks === 3 ? [0.75, 0.5] : [0.6];
      vol = peakVol * (volF[t] ?? 0.6);
      longKm = Math.max(3, Math.round(peakLong * (longF[t] ?? 0.5)));
      quality = race.id === 'half' || race.id === 'marathon' ? { type: 'tempo', param: 16, variant: 'b8' } : { type: 'intervals', param: 4 };
    } else if (recovery) {
      vol = prevVol * 0.8;
      longKm = Math.max(3, Math.round(prevLong * 0.8));
      quality = qualityFor(race.id, i, p, true);
    } else {
      // Carga: volume e longão sobem em direção ao pico, com teto de subida semanal e longão limitado pelo volume
      vol = i === 0 ? startKm : Math.min(startKm + (peakKm - startKm) * p, prevVol * WEEKLY_GROWTH);
      vol = Math.max(vol, prevVol);
      const longTarget = Math.round(longStart + (race.peakLong - longStart) * p);
      longKm = Math.max(3, Math.min(longTarget, i === 0 ? longStart : prevLong + LONG_STEP_KM, Math.round(vol * race.longShare)));
      if (i > 0) longKm = Math.max(longKm, Math.min(prevLong, Math.round(vol * race.longShare)));
      quality = qualityFor(race.id, i, p, false);
      // Final no ritmo de prova em semanas alternadas da segunda metade; o último longão de carga fica todo leve
      if (race.mpFrom !== undefined && p >= race.mpFrom && i < buildWeeks - 1) {
        if (mpNext) mp = Math.max(3, Math.round(longKm * race.mpShare));
        mpNext = !mpNext;
      }
      prevVol = vol;
      prevLong = longKm;
    }
    peakVol = Math.max(peakVol, vol);

    const qTarget = buildGuidedTarget(quality.type, { param: quality.param, variant: quality.variant });
    const qKm = kmOfSeconds(qTarget.value, 0.92);
    // Corridas leves: o volume que sobra depois do longão e da qualidade, dividido por elas, entre 20 min e o teto
    const perEasyKm = easyCount > 0 ? Math.max(0, vol - longKm - qKm) / easyCount : 0;
    let easyMin = clamp(round5((perEasyKm * pace) / 60), 20, easyMax);
    // Na redução as corridas leves também descem (nunca crescem para compensar o longão mais curto)
    if (inTaper) easyMin = Math.max(20, Math.min(easyMin, round5(lastEasyMin * 0.8)));
    lastEasyMin = easyMin;
    // O longão respeita a fração do volume que a semana realmente prescreve (o teto das leves pode deixá-la abaixo do alvo)
    if (easyCount > 0) {
      const restKm = qKm + kmOfSeconds(easyCount * easyMin * 60);
      const maxLong = Math.max(3, Math.floor((race.longShare * restKm) / (1 - race.longShare)));
      if (longKm > maxLong) {
        longKm = maxLong;
        if (mp) mp = Math.max(3, Math.round(longKm * race.mpShare));
        if (!inTaper && !recovery) prevLong = longKm;
      }
    }
    peakLong = Math.max(peakLong, longKm);
    const sessions = [session(quality.type, qTarget)];
    for (let e = 0; e < easyCount; e += 1) {
      const strides = i > 0 && e === easyCount - 1;
      sessions.push(session('z2_easy', buildGuidedTarget('z2_easy', { param: easyMin, variant: strides ? 's' : null })));
    }
    sessions.push(session('long_run', buildGuidedTarget('long_run', { longRunKm: longKm, variant: mp ? `mp${mp}` : null })));
    const km = Math.round(longKm + qKm + kmOfSeconds(easyCount * easyMin * 60));
    weeks.push({ index: i, start, phase: inTaper ? 'taper' : recovery ? 'recovery' : 'build', km, sessions: assignDays(sessions, days) });
  }

  const meta = {
    runsPerWeek: runs,
    startWeeklyKm: Math.round(startKm),
    peakWeeklyKm: Math.max(...weeks.map((w) => w.km)),
    peakLongKm: peakLong,
    // O longão não chega ao habitual desta distância: por pouca base (volume de partida) ou por poucas corridas
    limitedLong: peakLong < race.peakLong,
    limitedBy: peakLong >= race.peakLong ? null : startKm >= race.peakWeeklyKm * 0.8 && runs < 5 ? 'runs' : 'base',
    knownBaseline: known,
    runDays: [...days].sort((a, b) => a - b)
  };
  return { ok: true, race, weeks, startDate: weeks[0].start, raceDate: date, meta };
}

/** Plano "Começar a correr": 9 semanas de corrida e caminhada, 3 vezes por semana, que acabam nos primeiros 5 km. */
export const START_PLAN = { id: 'start', label: tr('running:plan.comecarACorrer'), km: 5, weeks: RUN_WALK_WEEKS.length - 1, taperWeeks: 0, targetId: '5km', minRuns: 3 };
/** Plano "Manter a forma": ciclos de 4 semanas sem prova (3 de carga e 1 mais leve) que se repetem. */
export const MAINTAIN_PLAN = { id: 'maintain', label: tr('running:plan.manterAForma'), km: null, weeks: 4, taperWeeks: 0, targetId: null, minRuns: 2 };

/** Ritmos assumidos para estimar os km de quem começa: corrida 7:30/km, caminhada rápida 10:30/km. */
const START_RUN_PACE = 450;
const START_WALK_PACE = 630;

export function buildStartPlan({ today = new Date(), runDays = null } = {}) {
  const days = Array.isArray(runDays) && new Set(runDays).size === 3 ? runDays : defaultRunDays(3);
  // Criado de sexta a domingo, a semana 1 começa na segunda seguinte (não se perde a primeira semana)
  const weekday = (new Date(today).getDay() + 6) % 7;
  const first = new Date(mondayOf(today).getTime() + (weekday >= 4 ? WEEK_MS : 0));
  const weeks = [];
  for (let i = 0; i < START_PLAN.weeks; i += 1) {
    const target = buildGuidedTarget('run_walk', { param: i + 1 });
    const runSec = target.steps.filter((st) => st.kind === 'run').reduce((t, st) => t + st.seconds, 0);
    const walkSec = target.value - runSec;
    const sessionKm = runSec / START_RUN_PACE + walkSec / START_WALK_PACE;
    const isLast = i === START_PLAN.weeks - 1;
    const sessions = [session('run_walk', target), session('run_walk', target)];
    // Última semana: a terceira sessão são os primeiros 5 km (pode-se andar um pouco se for preciso)
    sessions.push(isLast ? session('race', { id: START_PLAN.targetId, label: tr('running:plan.primeiros5km'), type: 'distance', value: 5 }) : session('run_walk', target));
    weeks.push({
      index: i,
      start: new Date(first.getTime() + i * WEEK_MS),
      phase: 'build',
      km: Math.round(sessionKm * (isLast ? 2 : 3) + (isLast ? 5 : 0)),
      sessions: assignDays(sessions, days)
    });
  }
  return { ok: true, kind: 'start', race: START_PLAN, weeks, startDate: weeks[0].start, raceDate: null, meta: { runsPerWeek: 3, runDays: [...days].sort((a, b) => a - b) } };
}

/** Treino de qualidade de cada semana do ciclo (alterna entre ciclos pares e ímpares para variar o estímulo). */
const MAINTAIN_QUALITY = [
  [{ type: 'intervals', param: 6 }, { type: 'tempo', param: 20 }, { type: 'intervals', param: 5, variant: 'm3' }, { type: 'intervals', param: 4 }],
  [{ type: 'intervals', param: 8, variant: 'm1' }, { type: 'tempo', param: 30, variant: 'b10' }, { type: 'tempo', param: 25 }, { type: 'tempo', param: 15 }]
];
/** Volume de cada semana do ciclo em relação ao volume habitual. [parâmetro] */
const MAINTAIN_LOAD = [1, 1.05, 1.1, 0.8];
/** Fração do volume no longão e o seu teto (manter não pede longões de prova). [parâmetros] */
const MAINTAIN_LONG_SHARE = 0.35;
const MAINTAIN_LONG_MAX = 16;

export function buildMaintainPlan({ createdAt = Date.now(), now = new Date(), runsPerWeek = 3, weeklyKm = null, easyPaceSec = null, runDays = null } = {}) {
  const runs = clamp(Math.round(Number(runsPerWeek) || 3), MAINTAIN_PLAN.minRuns, 5);
  const days = Array.isArray(runDays) && new Set(runDays).size === runs ? runDays : defaultRunDays(runs);
  const baseKm = Math.max(5, Number(weeklyKm) || 15);
  const pace = clamp(Number(easyPaceSec) || DEFAULT_EASY_PACE, 240, 600);
  const kmOfSeconds = (sec, speedFactor = 1) => sec / (pace * speedFactor);
  const origin = mondayOf(new Date(createdAt));
  const cycle = Math.max(0, Math.floor(Math.round((mondayOf(now) - origin) / WEEK_MS) / 4));
  const easyCount = runs - 2;
  const weeks = MAINTAIN_LOAD.map((load, j) => {
    const vol = baseKm * load;
    const q = MAINTAIN_QUALITY[cycle % 2][j];
    const qTarget = buildGuidedTarget(q.type, { param: q.param, variant: q.variant });
    const qKm = kmOfSeconds(qTarget.value, 0.92);
    const longKm = clamp(Math.round(vol * MAINTAIN_LONG_SHARE), 4, MAINTAIN_LONG_MAX);
    const perEasyKm = easyCount > 0 ? Math.max(0, vol - longKm - qKm) / easyCount : 0;
    const easyMin = clamp(round5((perEasyKm * pace) / 60), 20, 60);
    const sessions = [session(q.type, qTarget)];
    for (let e = 0; e < easyCount; e += 1) {
      sessions.push(session('z2_easy', buildGuidedTarget('z2_easy', { param: easyMin, variant: e === easyCount - 1 ? 's' : null })));
    }
    sessions.push(session('long_run', buildGuidedTarget('long_run', { longRunKm: longKm })));
    return {
      index: j,
      start: new Date(origin.getTime() + (cycle * 4 + j) * WEEK_MS),
      phase: j === 3 ? 'recovery' : 'build',
      km: Math.round(longKm + qKm + kmOfSeconds(easyCount * easyMin * 60)),
      sessions: assignDays(sessions, days)
    };
  });
  return {
    ok: true,
    kind: 'maintain',
    race: MAINTAIN_PLAN,
    cycle: cycle + 1,
    weeks,
    startDate: weeks[0].start,
    raceDate: null,
    meta: { runsPerWeek: runs, startWeeklyKm: Math.round(baseKm), runDays: [...days].sort((a, b) => a - b) }
  };
}

/**
 * Plano a partir da configuração guardada. kind: 'race' (por omissão, planos antigos), 'start' ou 'maintain'.
 * O plano de prova e o de começar ficam fixos à data de criação; o de manter avança de ciclo com `now`.
 */
export function buildPlanFromConfig(config, now = new Date()) {
  if (!config) return null;
  const created = config.createdAt ? new Date(config.createdAt) : null;
  if (config.kind === 'start') return buildStartPlan({ today: created || now, runDays: config.runDays });
  if (config.kind === 'maintain') return buildMaintainPlan({ ...config, createdAt: config.createdAt || now, now });
  return buildRacePlan(created ? { ...config, today: created } : config);
}

/** Índice da semana atual: -1 antes do início, weeks.length depois da semana da prova. */
export function currentWeekIndex(plan, now = new Date()) {
  if (!plan?.ok) return -1;
  const t = new Date(now).getTime();
  if (t < plan.weeks[0].start.getTime()) return -1;
  const i = Math.floor((t - plan.weeks[0].start.getTime()) / WEEK_MS);
  return Math.min(i, plan.weeks.length);
}

function runKind(run, race) {
  const guided = guidedTypeFromTargetId(run?.targetId);
  if (guided) return guided;
  if (run?.targetId && run.targetId === race?.targetId) return 'race';
  return 'free';
}

/**
 * Marca as sessões feitas numa semana a partir das corridas registadas nessa semana.
 * Corrida guiada conta para a primeira sessão do mesmo tipo; corrida livre de 2 km ou mais conta como Z2;
 * a prova conta se a corrida tiver o objetivo da distância da prova ou chegar a 95% dela.
 */
export function weekProgress(week, runs = [], race = null) {
  const start = week.start.getTime();
  const end = start + WEEK_MS;
  const inWeek = (Array.isArray(runs) ? runs : [])
    .filter((r) => {
      const ts = Number(r?.timestamp) || new Date(r?.date || 0).getTime();
      return ts >= start && ts < end;
    })
    .sort((a, b) => (Number(a.timestamp) || 0) - (Number(b.timestamp) || 0));

  const done = week.sessions.map(() => false);
  for (const run of inWeek) {
    let kind = runKind(run, race);
    const km = Number(run?.distanceKm) || 0;
    if (kind === 'free' && race && km >= race.km * 0.95 && week.sessions.some((s) => s.kind === 'race')) kind = 'race';
    if (kind === 'free') {
      if (km < 2) continue;
      // Corrida livre conta como a sessão leve do plano (no plano de começar, a corrida e caminhada)
      kind = week.sessions.some((s) => s.kind === 'z2_easy') || !week.sessions.some((s) => s.kind === 'run_walk') ? 'z2_easy' : 'run_walk';
    }
    const idx = week.sessions.findIndex((s, i) => !done[i] && s.kind === kind);
    if (idx !== -1) done[idx] = true;
  }
  return {
    sessions: week.sessions.map((s, i) => ({ ...s, done: done[i] })),
    doneCount: done.filter(Boolean).length,
    total: week.sessions.length
  };
}

/**
 * Sessão de hoje e a próxima por fazer, para o topo do plano. null fora do plano.
 * @returns {{ weekIndex: number, today: number, todaySession: object|null, next: object|null, nextInNextWeek: boolean }|null}
 */
export function todayInPlan(plan, runs = [], now = new Date()) {
  const idx = currentWeekIndex(plan, now);
  if (idx < 0 || idx >= plan.weeks.length) return null;
  const today = (new Date(now).getDay() + 6) % 7;
  const prog = weekProgress(plan.weeks[idx], runs, plan.race);
  const todaySession = prog.sessions.find((s) => s.day === today) || null;
  let next = prog.sessions.find((s) => !s.done && s.day !== null && s.day > today) || null;
  let nextInNextWeek = false;
  if (!next && idx + 1 < plan.weeks.length) {
    next = plan.weeks[idx + 1].sessions[0] || null;
    nextInNextWeek = Boolean(next);
  }
  return { weekIndex: idx, today, todaySession, next, nextInNextWeek };
}

/** Resumo curto para a pré-visualização ("12 semanas · longão até 19 km · até 42 km por semana · redução nas 2 últimas"). */
export function describePlan(plan) {
  if (!plan?.ok) return '';
  if (plan.kind === 'start') return tr('running:plan.descStart');
  if (plan.kind === 'maintain') return tr('running:plan.descMaintain', { weekly: plan.meta.startWeeklyKm });
  const peak = plan.weeks.reduce((m, w) => {
    const long = w.sessions.find((s) => s.kind === 'long_run');
    return Math.max(m, long?.target?.value || 0);
  }, 0);
  const n = plan.weeks.length;
  const taper = plan.race.taperWeeks;
  const weekly = plan.meta?.peakWeeklyKm || 0;
  return tr('running:plan.semanasLongaoAteKm', { n, peak, weekly, value: taper === 1 ? tr('running:plan.semanaDaProvaMaisLeve') : tr('running:plan.reducaoNasUltimas', { taper }) });
}
