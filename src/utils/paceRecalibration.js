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

/** "25:30" ou "1:02:10" -> segundos; null se o formato não servir. */
export function parseTimeInput(text) {
  const m = String(text || '').trim().match(/^(?:(\d{1,2}):)?(\d{1,3}):(\d{2})$/);
  if (!m || Number(m[3]) >= 60 || (m[1] !== undefined && Number(m[2]) >= 60)) return null;
  return (Number(m[1] || 0) * 3600) + Number(m[2]) * 60 + Number(m[3]);
}

/** Limites plausíveis de um tempo de referência escrito pelo atleta, em segundos. */
const MANUAL_LIMITS = { 5: [12 * 60, 60 * 60], 10: [25 * 60, 120 * 60] };

/** Tempo de referência escrito pelo atleta ({ km: 5|10, seconds }); null se não for plausível. */
export function normalizeManualRef(ref) {
  const km = Number(ref?.km);
  const seconds = Math.round(Number(ref?.seconds) || 0);
  const lim = MANUAL_LIMITS[km];
  return lim && seconds >= lim[0] && seconds <= lim[1] ? { km, seconds } : null;
}

/**
 * Zonas pelo melhor 5/10 km dos últimos 90 dias; sem ele, pelo tempo de referência escrito pelo atleta (`manual`).
 * @returns {{ basis: '5k'|'10k', manual: boolean, base: { km: number, seconds: number }, zones: { easy: [number, number], threshold: [number, number], intervals: [number, number], long: [number, number] }, eased: boolean }|null}
 */
export function paceZones(runs = [], { readiness = null, now = Date.now(), manual = null } = {}) {
  const recent = (Array.isArray(runs) ? runs : []).filter((r) => now - parseSessionTime(r) <= 90 * DAY);
  const rec = computePersonalRecords(recent);
  const typed = normalizeManualRef(manual);
  const base = rec['10k'] ? { id: '10k', km: 10, s: rec['10k'].seconds }
    : rec['5k'] ? { id: '5k', km: 5, s: rec['5k'].seconds }
      : typed ? { id: typed.km === 10 ? '10k' : '5k', km: typed.km, s: typed.seconds, manual: true } : null;
  if (!base) return null;
  // Ritmo de ~15 km (próximo do limiar) e de 5 km (intervalados) pela mesma curva
  const thresholdPace = riegel(base.s, base.km, 15) / 15;
  const fiveKPace = riegel(base.s, base.km, 5) / 5;
  const eased = Number.isFinite(Number(readiness)) && readiness !== null && Number(readiness) < 50;
  const k = eased ? 1.03 : 1;
  const band = (lo, hi) => [Math.round(lo * k), Math.round(hi * k)];
  return {
    basis: base.id,
    manual: Boolean(base.manual),
    base: { km: base.km, seconds: base.s },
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
  return tr(zonesResult.manual ? 'running:recal.zonaManual' : 'running:recal.zona', { label, from: formatPace(z[0]), to: formatPace(z[1]), eased: zonesResult.eased ? tr('running:recal.eAliviadoPelaProntidao') : '' });
}

/** Ritmo de prova (s/km) para uma distância, pela mesma curva das zonas; 0 sem base. */
export function racePaceSec(zonesResult, raceKm) {
  const base = zonesResult?.base;
  if (!base || !(Number(raceKm) > 0)) return 0;
  return Math.round(riegel(base.seconds, base.km, Number(raceKm)) / Number(raceKm));
}

const STEP_ZONE = { warmup: 'easy', easy: 'easy', cooldown: 'easy', tempo: 'threshold', hard: 'intervals', long: 'long' };
/** Fases em que só se avisa quem vai rápido demais (ir mais devagar num treino leve nunca é problema). */
const EASY_KINDS = new Set(['warmup', 'easy', 'cooldown', 'long']);

/** Zona de ritmo [rápido, lento] de um passo de sessão guiada; null em recuperações e acelerações. */
export function zoneForStep(step, zonesResult, raceKm = null) {
  if (!zonesResult || !step) return null;
  if (step.kind === 'race_pace') {
    const rp = racePaceSec(zonesResult, raceKm);
    return rp ? [Math.round(rp * 0.99), Math.round(rp * 1.02)] : null;
  }
  const key = STEP_ZONE[step.kind];
  return key ? zonesResult.zones[key] : null;
}

/** 'fast' | 'slow' | null: ritmo atual fora da zona por mais do que a tolerância. */
export function paceAdvice(paceSec, zone, tolerance = 0.03) {
  const p = Number(paceSec) || 0;
  if (!zone || p <= 0) return null;
  if (p < zone[0] * (1 - tolerance)) return 'fast';
  if (p > zone[1] * (1 + tolerance)) return 'slow';
  return null;
}

/** Ritmo por extenso para a voz ("4 e 55"). */
function spokenPace(sec) {
  const s = Math.round(Number(sec) || 0);
  return tr('running:recal.ritmoFalado', { min: Math.floor(s / 60), sec: String(s % 60).padStart(2, '0') });
}

/** Fala do alvo, para juntar à fala do passo: "Alvo: 4 e 55 a 5 e 05 por quilómetro." */
export function paceTargetCue(zone) {
  return zone ? tr('running:recal.cueAlvo', { from: spokenPace(zone[0]), to: spokenPace(zone[1]) }) : '';
}

/** Intervalo mínimo entre avisos de ritmo e tempo de estabilização no início de cada passo, em segundos. [parâmetros] */
export const PACE_ADVICE_GAP_SEC = 90;
export const PACE_SETTLE_SEC = 45;

/**
 * Aviso de ritmo durante a corrida, ou null. Só depois de o atleta estabilizar no passo e com um intervalo mínimo
 * entre avisos; nas fases leves só avisa quem vai rápido demais.
 */
export function livePaceCue({ step, zone, paceSec, secondsInStep, secondsSinceLastCue }) {
  if (!step || !zone) return null;
  if (secondsInStep < PACE_SETTLE_SEC || secondsSinceLastCue < PACE_ADVICE_GAP_SEC) return null;
  const advice = paceAdvice(paceSec, zone);
  if (!advice || (advice === 'slow' && EASY_KINDS.has(step.kind))) return null;
  const vars = { from: spokenPace(zone[0]), to: spokenPace(zone[1]) };
  return advice === 'fast' ? tr('running:recal.rapidoDemais', vars) : tr('running:recal.lentoDemais', vars);
}

/** Linha do alvo no ecrã da corrida ("Alvo 4:55 a 5:05/km"). */
export function zoneLine(zone) {
  return zone ? tr('running:recal.alvoLinha', { from: formatPace(zone[0]), to: formatPace(zone[1]) }) : '';
}
