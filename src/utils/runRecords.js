import { tr } from '../i18n/tr.js';
/**
 * runRecords.js — Recordes pessoais automáticos (melhor esforço) a partir dos parciais por km.
 * 1, 5 e 10 km: melhor janela de parciais consecutivos. Meia e maratona: melhor janela de 21/42 parciais
 * mais a fração final ao ritmo dessa janela (erro de segundos).
 */

export const RECORD_DISTANCES = [
  { id: '1k', km: 1, label: tr('running:records.t1Km') },
  { id: '5k', km: 5, label: tr('running:records.t5Km') },
  { id: '10k', km: 10, label: tr('running:records.t10Km') },
  { id: 'half', km: 21.0975, label: tr('running:records.meia') },
  { id: 'marathon', km: 42.195, label: tr('running:records.maratona') }
];

function splitSeconds(run) {
  const splits = Array.isArray(run?.splits) ? run.splits : [];
  return splits
    .slice()
    .sort((a, b) => (Number(a?.km) || 0) - (Number(b?.km) || 0))
    .map((s) => Number(s?.durationSeconds) || 0);
}

/** Melhor tempo (s) para `km` dentro de uma corrida, ou null se a corrida não chega à distância. */
export function bestEffortSeconds(run, km) {
  if (!run || run.isSimulation) return null;
  const dist = Number(run.distanceKm) || 0;
  if (dist + 1e-6 < km) return null;
  const secs = splitSeconds(run);
  const whole = Math.floor(km);
  if (whole < 1 || secs.length < whole) return null;
  // Parcial absurdo (GPS parado ou salto) invalida a janela: 1 km entre 2 e 20 min
  const valid = (s) => s >= 120 && s <= 1200;

  let best = null;
  let windowSum = 0;
  let invalidInWindow = 0;
  for (let i = 0; i < secs.length; i += 1) {
    windowSum += secs[i];
    if (!valid(secs[i])) invalidInWindow += 1;
    if (i >= whole) {
      windowSum -= secs[i - whole];
      if (!valid(secs[i - whole])) invalidInWindow -= 1;
    }
    if (i >= whole - 1 && invalidInWindow === 0 && (best === null || windowSum < best)) best = windowSum;
  }
  if (best === null) return null;

  const frac = km - whole;
  return Math.round(best + frac * (best / whole));
}

/** Recordes pessoais no histórico: { [id]: { seconds, runId, date } }. */
export function computePersonalRecords(runs = []) {
  const records = {};
  for (const run of Array.isArray(runs) ? runs : []) {
    for (const d of RECORD_DISTANCES) {
      const s = bestEffortSeconds(run, d.km);
      if (s === null) continue;
      if (!records[d.id] || s < records[d.id].seconds) {
        records[d.id] = { seconds: s, runId: run.id, date: run.date || run.timestamp || null };
      }
    }
  }
  return records;
}

/**
 * Recordes que esta corrida bate face ao resto do histórico.
 * Devolve [{ id, label, seconds, previousSeconds|null }] (previousSeconds null = primeira vez na distância).
 */
export function detectNewRecords(run, history = []) {
  if (!run || run.isSimulation) return [];
  const previous = computePersonalRecords((Array.isArray(history) ? history : []).filter((r) => r && r.id !== run.id));
  const out = [];
  for (const d of RECORD_DISTANCES) {
    const s = bestEffortSeconds(run, d.km);
    if (s === null) continue;
    const prev = previous[d.id]?.seconds ?? null;
    if (prev === null || s < prev) out.push({ id: d.id, label: d.label, seconds: s, previousSeconds: prev });
  }
  return out;
}

/** "24:31" ou "1:42:05". */
export function formatRecordTime(totalSeconds) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
