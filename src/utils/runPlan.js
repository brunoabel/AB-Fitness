/**
 * runPlan.js — Plano de prova (5K, 10K, meia, maratona) com sessões guiadas.
 * Prática comum de treinadores, não lei científica: ~80% do volume leve, um treino de qualidade por semana,
 * longão a subir com semana de alívio a cada 4, longão máximo de 32 km na maratona e redução nas semanas finais.
 */

import { buildGuidedTarget, guidedTypeFromTargetId } from './runSessions.js';
import { tr } from '../i18n/tr.js';

export const RACES = {
  '5k': { id: '5k', label: '5K', km: 5, weeks: 6, minWeeks: 4, startLong: 5, peakLong: 8, taperWeeks: 1, targetId: '5km' },
  '10k': { id: '10k', label: '10K', km: 10, weeks: 8, minWeeks: 6, startLong: 7, peakLong: 14, taperWeeks: 1, targetId: '10km' },
  half: { id: 'half', label: tr('running:plan.meiaMaratona'), km: 21.0975, weeks: 12, minWeeks: 8, startLong: 9, peakLong: 19, taperWeeks: 2, targetId: '21km' },
  marathon: { id: 'marathon', label: tr('running:plan.maratona'), km: 42.195, weeks: 16, minWeeks: 12, startLong: 14, peakLong: 32, taperWeeks: 3, targetId: '42km' }
};
export const RACE_ORDER = ['5k', '10k', 'half', 'marathon'];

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

function session(kind, target, extra = {}) {
  return { kind, target, label: target?.label || '', ...extra };
}

/**
 * Gera o plano. Devolve { ok: true, race, weeks: [...], startDate, raceDate } ou { ok: false, error, minWeeks }.
 * Cada semana: { index, start, phase: 'build'|'recovery'|'taper'|'race', sessions: [{ kind, target, label }] }.
 */
export function buildRacePlan({ raceId, raceDate, runsPerWeek = 3, today = new Date() } = {}) {
  const race = RACES[raceId];
  const date = parseRaceDate(raceDate);
  if (!race || !date) return { ok: false, error: 'invalid' };
  if (date.getTime() < new Date(today).setHours(0, 0, 0, 0)) return { ok: false, error: 'past' };

  const raceMonday = mondayOf(date);
  const weeksAvailable = Math.round((raceMonday - mondayOf(today)) / WEEK_MS) + 1;
  if (weeksAvailable < race.minWeeks) return { ok: false, error: 'too_soon', minWeeks: race.minWeeks };
  if (weeksAvailable > 52) return { ok: false, error: 'too_far' };

  const n = Math.min(race.weeks, weeksAvailable);
  const buildWeeks = n - race.taperWeeks;
  const extraZ2 = Number(runsPerWeek) >= 4;
  const weeks = [];

  for (let i = 0; i < n; i += 1) {
    const start = new Date(raceMonday.getTime() - (n - 1 - i) * WEEK_MS);
    const isRace = i === n - 1;
    const inTaper = i >= buildWeeks;
    const p = buildWeeks > 1 ? Math.min(1, i / (buildWeeks - 1)) : 1;
    const recovery = !inTaper && i % 4 === 3 && i < buildWeeks - 1;

    if (isRace) {
      const sessions = [session('z2_easy', buildGuidedTarget('z2_easy', { param: 20 }))];
      if (extraZ2) sessions.push(session('z2_easy', buildGuidedTarget('z2_easy', { param: 20 })));
      sessions.push(session('race', { id: race.targetId, label: tr('running:plan.prova', { label: race.label }), type: 'distance', value: race.km }));
      weeks.push({ index: i, start, phase: 'race', sessions });
      continue;
    }

    let longKm;
    let quality;
    let z2Min;
    if (inTaper) {
      // Redução: longão a descer (75% e 50% na maratona, 60% na meia), um único treino de qualidade curto
      const t = i - buildWeeks;
      const factors = race.taperWeeks === 3 ? [0.75, 0.5] : [0.6];
      longKm = Math.max(race.startLong, Math.round(race.peakLong * (factors[t] ?? 0.5)));
      quality = buildGuidedTarget('intervals', { param: 4 });
      z2Min = 30;
    } else {
      longKm = Math.round(race.startLong + (race.peakLong - race.startLong) * p);
      if (recovery) longKm = Math.round(longKm * 0.8);
      quality = i % 2 === 0
        ? buildGuidedTarget('intervals', { param: Math.round(4 + 4 * p) - (recovery ? 1 : 0) })
        : buildGuidedTarget('tempo', { param: round5(15 + 15 * p) - (recovery ? 5 : 0) });
      z2Min = round5(30 + 15 * p);
    }

    const sessions = [
      session(quality.guided, quality),
      session('z2_easy', buildGuidedTarget('z2_easy', { param: z2Min }))
    ];
    if (extraZ2) sessions.push(session('z2_easy', buildGuidedTarget('z2_easy', { param: Math.max(20, z2Min - 10) })));
    sessions.push(session('long_run', buildGuidedTarget('long_run', { longRunKm: longKm })));
    weeks.push({ index: i, start, phase: inTaper ? 'taper' : recovery ? 'recovery' : 'build', sessions });
  }

  return { ok: true, race, weeks, startDate: weeks[0].start, raceDate: date };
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
      kind = 'z2_easy';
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

/** Resumo curto para a pré-visualização ("12 semanas · longão até 19 km · redução nas 2 últimas"). */
export function describePlan(plan) {
  if (!plan?.ok) return '';
  const peak = plan.weeks.reduce((m, w) => {
    const long = w.sessions.find((s) => s.kind === 'long_run');
    return Math.max(m, long?.target?.value || 0);
  }, 0);
  const n = plan.weeks.length;
  const taper = plan.race.taperWeeks;
  return tr('running:plan.semanasLongaoAteKm', { n: n, peak: peak, value: taper === 1 ? 'semana da prova mais leve' : tr('running:plan.reducaoNasUltimas', { taper: taper }) });
}
