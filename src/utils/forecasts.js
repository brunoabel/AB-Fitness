/**
 * Previsões (PRO): 1RM estimado a 8 semanas e tempo de prova pela fórmula de Riegel. Puras e conservadoras.
 * Nunca prometem: são estimativas com teto (no máximo +10% de 1RM em 8 semanas) e só com dados suficientes.
 */
import { computePersonalRecords } from './runRecords.js';

const DAY = 86400000;
const MAX_GAIN_8W = 0.1;
const MAX_LOSS_8W = -0.05;

/**
 * Projeção do 1RM estimado. `points`: [{ ts, e1rm }] (qualquer ordem).
 * Precisa de 3 sessões em pelo menos 14 dias. Regressão linear sobre as últimas 12 sessões (até 120 dias).
 * @returns {{ current: number, projected: number, gainPct: number, weeks: number }|null}
 */
export function project1RM(points, { weeks = 8, now = Date.now() } = {}) {
  const pts = (Array.isArray(points) ? points : [])
    .filter((p) => Number(p?.ts) > 0 && Number(p?.e1rm) > 0 && now - p.ts <= 120 * DAY)
    .sort((a, b) => a.ts - b.ts)
    .slice(-12);
  if (pts.length < 3 || pts[pts.length - 1].ts - pts[0].ts < 14 * DAY) return null;
  const xs = pts.map((p) => (p.ts - pts[0].ts) / DAY);
  const ys = pts.map((p) => p.e1rm);
  const n = pts.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0) || 1;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / sxx;
  const current = Math.max(...ys.slice(-3));
  const raw = current + slope * weeks * 7;
  const projected = Math.floor(Math.min(current * (1 + MAX_GAIN_8W), Math.max(current * (1 + MAX_LOSS_8W), raw)) * 2) / 2;
  return { current: Math.round(current * 2) / 2, projected, gainPct: Math.round(((projected - current) / current) * 1000) / 10, weeks };
}

/** Riegel: T2 = T1 x (D2 / D1)^1.06. */
export function riegel(seconds, fromKm, toKm, exponent = 1.06) {
  if (!(seconds > 0) || !(fromKm > 0) || !(toKm > 0)) return null;
  return Math.round(seconds * (toKm / fromKm) ** exponent);
}

/**
 * Previsão da meia e da maratona a partir do melhor recorde de 5 ou 10 km (o mais longo disponível).
 * @returns {{ basis: '5k'|'10k', half: number, marathon: number }|null}
 */
export function predictRaces(runs) {
  const rec = computePersonalRecords(runs);
  const base = rec['10k'] ? { id: '10k', km: 10, s: rec['10k'].seconds } : rec['5k'] ? { id: '5k', km: 5, s: rec['5k'].seconds } : null;
  if (!base) return null;
  return { basis: base.id, half: riegel(base.s, base.km, 21.0975), marathon: riegel(base.s, base.km, 42.195) };
}
