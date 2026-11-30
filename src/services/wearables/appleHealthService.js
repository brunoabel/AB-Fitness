/**
 * Serviço de Integração com Apple Health (HealthKit no iOS via plugin nativo).
 * Lê sono, HRV, frequência cardíaca em repouso, peso e passos no mesmo formato normalizado
 * dos restantes wearables, grava treinos/corridas concluídas e gere o consentimento explícito
 * exigido pela App Store Review Guideline 5.1.3 antes de partilhar dados com o AB Coach (IA).
 */
import { registerPlugin } from '@capacitor/core';
import { isNativeApp, platformName } from '../../platform/native.js';
import { localDateKey } from '../../utils/dateKey.js';

export const STORAGE_KEY_AI_CONSENT = 'ab_apple_health_ai_consent_v1';

let appleHealthPlugin = null;
function getPlugin() {
  return appleHealthPlugin || (appleHealthPlugin = registerPlugin('AppleHealth'));
}

export function isAppleHealthPlatform() {
  return isNativeApp() && platformName() === 'ios';
}

function resolveStorage(storage) {
  if (storage) return storage;
  return typeof window !== 'undefined' ? window.localStorage : null;
}

/**
 * Consentimento explícito para partilhar métricas do Apple Health com o AB Coach (Gemini).
 * Por omissão é sempre `false` (Guideline 5.1.3).
 */
export function getAppleHealthCoachConsent(storage) {
  const store = resolveStorage(storage);
  if (!store) return { granted: false, updatedAt: null };
  try {
    const raw = store.getItem(STORAGE_KEY_AI_CONSENT);
    if (!raw) return { granted: false, updatedAt: null };
    const parsed = JSON.parse(raw);
    return {
      granted: parsed?.granted === true,
      updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : null
    };
  } catch {
    return { granted: false, updatedAt: null };
  }
}

export function setAppleHealthCoachConsent(granted, storage) {
  const next = {
    granted: Boolean(granted),
    updatedAt: new Date().toISOString()
  };
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(STORAGE_KEY_AI_CONSENT, JSON.stringify(next));
    } catch {}
  }
  return next;
}

export function hasAppleHealthCoachConsent(storage) {
  return getAppleHealthCoachConsent(storage).granted === true;
}

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

/**
 * Converte leituras brutas do HealthKit para o formato normalizado usado pelo wearableManager.
 */
export function normalizeAppleHealthBiometrics(raw = {}, dateKey = localDateKey()) {
  const hrvRaw = Number(raw?.hrvMs ?? raw?.hrv_ms);
  const hrvMs = Number.isFinite(hrvRaw) && hrvRaw > 0 ? Math.round(hrvRaw * 10) / 10 : null;

  const rhrRaw = Number(raw?.restingHrBpm ?? raw?.resting_hr_bpm);
  const restingHrBpm = Number.isFinite(rhrRaw) && rhrRaw > 0 ? Math.round(rhrRaw) : null;

  const sleepRaw = Number(raw?.sleepDurationSeconds ?? raw?.sleep_duration_seconds);
  const sleepDurationSeconds = Number.isFinite(sleepRaw) && sleepRaw > 0 ? Math.round(sleepRaw) : null;

  const weightRaw = Number(raw?.weightKg ?? raw?.weight_kg);
  const weightKg = Number.isFinite(weightRaw) && weightRaw > 0 ? Math.round(weightRaw * 10) / 10 : null;

  const stepsRaw = Number(raw?.steps);
  const steps = Number.isFinite(stepsRaw) && stepsRaw > 0 ? Math.round(stepsRaw) : null;

  const sleepScore = sleepDurationSeconds !== null
    ? Math.round(clamp((sleepDurationSeconds / 3600 / 8) * 95, 25, 100))
    : null;

  const components = [];
  if (hrvMs !== null) {
    // 20 ms -> 35 %, 110 ms -> 98 %
    const hrvScore = clamp(35 + ((hrvMs - 20) / 90) * 63, 25, 100);
    components.push({ value: hrvScore, weight: 0.45 });
  }
  if (restingHrBpm !== null) {
    // 45 bpm -> 96 %, 80 bpm -> 40 %
    const rhrScore = clamp(96 - ((restingHrBpm - 45) / 35) * 56, 25, 100);
    components.push({ value: rhrScore, weight: 0.25 });
  }
  if (sleepScore !== null) {
    components.push({ value: sleepScore, weight: 0.30 });
  }

  let recoveryScore = null;
  if (components.length > 0) {
    const wSum = components.reduce((acc, c) => acc + c.weight, 0);
    const vSum = components.reduce((acc, c) => acc + c.value * c.weight, 0);
    recoveryScore = Math.round(clamp(vSum / wSum, 0, 100));
  }

  const hasAnySignal = recoveryScore !== null || sleepScore !== null || steps !== null || weightKg !== null;

  return {
    provider: 'apple_health',
    date: dateKey,
    recovery_score: recoveryScore,
    hrv_ms: hrvMs,
    resting_hr_bpm: restingHrBpm,
    sleep_score: sleepScore,
    sleep_duration_seconds: sleepDurationSeconds,
    weight_kg: weightKg,
    steps,
    day_strain: null,
    calories_burned: null,
    is_stale: !hasAnySignal || recoveryScore === null,
    is_simulated: false,
    last_synced_at: new Date().toISOString()
  };
}

export async function isAppleHealthAvailable() {
  if (!isAppleHealthPlatform()) return false;
  try {
    const res = await getPlugin().isAvailable();
    return Boolean(res?.available);
  } catch {
    return false;
  }
}

export async function requestAppleHealthAuthorization() {
  if (!isAppleHealthPlatform()) {
    return { authorized: false, error: 'Apple Health só está disponível na app iOS.' };
  }
  try {
    const res = await getPlugin().requestAuthorization();
    return {
      authorized: Boolean(res?.authorized),
      error: res?.error || null
    };
  } catch (err) {
    return { authorized: false, error: err?.message || 'Falha ao autorizar Apple Health.' };
  }
}

export async function fetchLiveAppleHealthBiometrics(dateKey = localDateKey()) {
  if (!isAppleHealthPlatform()) {
    throw new Error('Apple Health indisponível fora da app iOS.');
  }
  const raw = await getPlugin().readBiometrics();
  return normalizeAppleHealthBiometrics(raw, dateKey);
}

export async function pushActivityToAppleHealth({
  sportType = 'WeightTraining',
  startDateIso,
  endDateIso,
  elapsedSeconds,
  distanceMeters = 0,
  calories = 0
} = {}) {
  if (!isAppleHealthPlatform()) {
    return { pushed: false, reason: 'not_ios' };
  }
  try {
    const res = await getPlugin().saveWorkout({
      sportType,
      startDateIso,
      endDateIso,
      elapsedSeconds,
      distanceMeters,
      calories
    });
    return { pushed: Boolean(res?.saved), error: res?.error || null };
  } catch (err) {
    return { pushed: false, error: err?.message || 'apple_health_save_failed' };
  }
}
