/**
 * Ritmos que recalibram (PRO): zonas de ritmo pessoais a partir do melhor esforço recente de 5 ou 10 km
 * (últimos 90 dias), recalculadas a cada corrida e aliviadas em dias de prontidão baixa. Pura.
 * Referência prática: o limiar anda perto do ritmo de prova de ~1 hora (Riegel a partir do 10 km).
 */
import { computePersonalRecords } from './runRecords.js';
import { parseSessionTime } from './sessionTime.js';
import { riegel } from './forecasts.js';
import { tr } from '../i18n/tr.js';

const DAY = 86400000;

/** Segundos por km para "4:55". */
export function formatPace(secPerKm) {
  const s = Math.round(Number(secPerKm) || 0);
  if (s <= 0) return '';
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * @returns {{ basis: '5k'|'10k', zones: { easy: [number, number], threshold: [number, number], intervals: [number, number], long: [number, number] }, eased: boolean }|null}
 */
export function paceZones(runs = [], { readiness = null, now = Date.now() } = {}) {
  const recent = (Array.isArray(runs) ? runs : []).filter((r) => now - parseSessionTime(r) <= 90 * DAY);
  const rec = computePersonalRecords(recent);
  const base = rec['10k'] ? { id: '10k', km: 10, s: rec['10k'].seconds } : rec['5k'] ? { id: '5k', km: 5, s: rec['5k'].seconds } : null;
  if (!base) return null;
  // Ritmo de ~15 km (próximo do limiar) e de 5 km (intervalados) pela mesma curva
  const thresholdPace = riegel(base.s, base.km, 15) / 15;
  const fiveKPace = riegel(base.s, base.km, 5) / 5;
  const eased = Number.isFinite(Number(readiness)) && readiness !== null && Number(readiness) < 50;
  const k = eased ? 1.03 : 1;
  const band = (lo, hi) => [Math.round(lo * k), Math.round(hi * k)];
  return {
    basis: base.id,
    eased,
    zones: {
      easy: band(thresholdPace * 1.2, thresholdPace * 1.32),
      threshold: band(thresholdPace * 0.99, thresholdPace * 1.03),
      intervals: band(fiveKPace * 0.97, fiveKPace * 1.01),
      long: band(thresholdPace * 1.18, thresholdPace * 1.3)
    }
  };
}

/** Linha para uma sessão guiada: "Limiar a 4:55 a 5:05/km, pelas tuas corridas recentes." */
export function paceLineFor(guidedType, zonesResult) {
  if (!zonesResult) return '';
  const key = { z2_easy: 'easy', tempo: 'threshold', intervals: 'intervals', long_run: 'long' }[guidedType];
  const z = zonesResult.zones[key];
  if (!z) return '';
  const label = { easy: tr('running:sessions.ritmoLeve'), threshold: tr('running:sessions.limiar'), intervals: tr('running:recal.tiros'), long: tr('running:recal.longao') }[key];
  return tr('running:recal.zona', { label, from: formatPace(z[0]), to: formatPace(z[1]), eased: zonesResult.eased ? tr('running:recal.eAliviadoPelaProntidao') : '' });
}
