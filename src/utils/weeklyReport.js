/**
 * Relatório semanal na app (puro). Grátis: 3 números da semana. PRO: "o que fazer na próxima semana"
 * a partir do mesociclo, da carga (ACWR) e dos músculos com menos volume.
 */
import { parseSessionTime } from './muscleFatigue.js';
import { mesoWeekParams } from './mesocycleWeek.js';

const DAY = 86400000;

function mondayStart(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

function tonnage(session) {
  let kg = 0;
  for (const sets of Object.values(session?.exercisesData || {})) {
    for (const s of Array.isArray(sets) ? sets : []) {
      if ((s.done || s.completed) && s.type !== 'W') kg += (Number(s.weight) || 0) * (Number(s.reps) || 0);
    }
  }
  return kg;
}

/** Semana anterior completa (segunda a domingo) ou a semana em curso ao domingo. */
export function reportWeekRange(now = Date.now()) {
  const isSunday = new Date(now).getDay() === 0;
  const start = isSunday ? mondayStart(now) : mondayStart(now) - 7 * DAY;
  return { start, end: start + 7 * DAY };
}

export function computeWeekSummary({ workouts = [], runs = [], now = Date.now() } = {}) {
  const { start, end } = reportWeekRange(now);
  const inWeek = (s, a = start, b = end) => {
    const t = parseSessionTime(s);
    return t >= a && t < b;
  };
  const w = workouts.filter((s) => inWeek(s));
  const r = runs.filter((s) => inWeek(s) && !s.isSimulation);
  const prevW = workouts.filter((s) => inWeek(s, start - 7 * DAY, start));
  return {
    start,
    sessions: w.length + r.length,
    workouts: w.length,
    tonnageKg: Math.round(w.reduce((a, s) => a + tonnage(s), 0)),
    runKm: Math.round(r.reduce((a, s) => a + (Number(s.distanceKm) || 0), 0) * 10) / 10,
    prevTonnageKg: Math.round(prevW.reduce((a, s) => a + tonnage(s), 0))
  };
}

/** Linhas de "próxima semana" (PRO). */
export function nextWeekAdvice({ summary, mesoWeek = 1, mesoTotal = 5, acwrStatus = null, lowMuscles = [] } = {}) {
  const lines = [];
  const next = mesoWeekParams(Math.min(mesoWeek + 1, mesoTotal), mesoTotal);
  if (mesoWeek >= mesoTotal) lines.push('Começa um mesociclo novo: volta ao RIR 3 com cargas acima das do ciclo anterior.');
  else if (next.isDeload) lines.push(`Semana ${next.weekNumber} é de deload: menos 40% de séries e carga a 90% para recuperares.`);
  else lines.push(`Semana ${next.weekNumber}: RIR ${next.targetRir} e cerca de ${Math.round((next.loadMultiplier - 1) * 1000) / 10}% mais carga nos compostos.`);
  if (acwrStatus === 'high_risk') lines.push('A tua carga subiu depressa: mantém o volume desta semana em vez de o aumentar.');
  else if (summary?.sessions === 0) lines.push('Recomeça com duas sessões curtas para recuperares o ritmo sem pressa.');
  if (lowMuscles.length) lines.push(`Junta 2 a 3 séries para ${lowMuscles.slice(0, 2).join(' e ')}, os músculos com menos volume.`);
  return lines;
}
