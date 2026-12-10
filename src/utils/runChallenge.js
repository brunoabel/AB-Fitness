/**
 * runChallenge.js — Desafio mensal de km do Clube: níveis, progresso pessoal e rótulos.
 */
import { tr } from '../i18n/tr.js';


export const CHALLENGE_TIERS = [25, 50, 100, 200];
/** Abaixo disto o total da comunidade não aparece (um total pequeno desmotiva em vez de puxar). */
export const COMMUNITY_MIN_ATHLETES = 5;

export function monthStart(now = new Date()) {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
}

export function monthLabel(now = new Date()) {
  return new Date(now).toLocaleDateString(tr('common:localeTag'), { month: 'long' });
}

/** Km do mês civil local, sem simulações (o mesmo critério do servidor). */
export function computeMonthKm(runs = [], now = new Date()) {
  const start = monthStart(now).getTime();
  const end = new Date(new Date(start).setMonth(new Date(start).getMonth() + 1)).getTime();
  let km = 0;
  for (const r of Array.isArray(runs) ? runs : []) {
    if (!r || r.isSimulation) continue;
    const ts = Number(r.timestamp) || new Date(r.date || 0).getTime();
    if (ts >= start && ts < end) km += Math.max(0, Number(r.distanceKm) || 0);
  }
  return Number(km.toFixed(1));
}

/** Nível atingido, próximo nível e percentagem até ele. */
export function challengeProgress(km = 0) {
  const v = Math.max(0, Number(km) || 0);
  const reached = CHALLENGE_TIERS.filter((t) => v >= t);
  const next = CHALLENGE_TIERS.find((t) => v < t) || null;
  const prev = reached.length ? reached[reached.length - 1] : 0;
  const pct = next ? Math.min(100, Math.round(((v - prev) / (next - prev)) * 100)) : 100;
  return {
    km: Number(v.toFixed(1)),
    tier: prev || null,
    next,
    pct,
    remaining: next ? Number((next - v).toFixed(1)) : 0
  };
}

export const fmtKm1 = (v) => `${(Number(v) || 0).toLocaleString(tr('common:localeTag'), { maximumFractionDigits: 1 })} km`;
