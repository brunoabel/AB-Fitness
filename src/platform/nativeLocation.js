/**
 * Ponte JS para GPS nativo em segundo plano no iOS (CoreLocation via BackgroundLocationPlugin).
 * Na web devolve no-ops seguros para que navigator.geolocation continue intacto.
 */
import { registerPlugin } from '@capacitor/core';
import { isNativeApp, platformName } from './native.js';
import { tr } from '../i18n/tr.js';

let bgLocationPlugin = null;
function getPlugin() {
  return bgLocationPlugin || (bgLocationPlugin = registerPlugin('BackgroundLocation'));
}

export function isNativeBackgroundLocationAvailable() {
  return isNativeApp() && platformName() === 'ios';
}

export function normalizeNativeLocation(loc) {
  if (!loc || typeof loc !== 'object') return null;
  const latitude = Number(loc.latitude);
  const longitude = Number(loc.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  const accuracy = Number.isFinite(Number(loc.accuracy)) ? Number(loc.accuracy) : 10;
  const altitude = Number.isFinite(Number(loc.altitude)) ? Number(loc.altitude) : 0;
  const speed = loc.speed !== null && loc.speed !== undefined && Number.isFinite(Number(loc.speed)) && Number(loc.speed) >= 0
    ? Number(loc.speed)
    : null;
  const timestamp = Number.isFinite(Number(loc.timestamp)) && Number(loc.timestamp) > 0
    ? Number(loc.timestamp)
    : Date.now();

  return {
    coords: {
      latitude,
      longitude,
      accuracy,
      altitude,
      speed
    },
    timestamp
  };
}

export function mapNativeLocationError(err) {
  const rawCode = Number(err?.code);
  const code = rawCode === 1 || rawCode === 2 || rawCode === 3 ? rawCode : 2;
  const message = typeof err?.message === 'string' && err.message ? err.message : tr('running:location.erroDeLocalizacaoNativa');
  return { code, message };
}

export async function getNativeLocationPermission() {
  if (!isNativeBackgroundLocationAvailable()) return { state: 'unsupported', always: false, accurate: true };
  try {
    const res = await getPlugin().checkPermissions();
    return {
      state: res?.state || 'prompt',
      always: Boolean(res?.always),
      accurate: res?.accurate !== false
    };
  } catch {
    return { state: 'prompt', always: false, accurate: true };
  }
}

export async function requestNativeLocationPermission({ background = true } = {}) {
  if (!isNativeBackgroundLocationAvailable()) return { state: 'unsupported', always: false, accurate: true };
  try {
    const res = await getPlugin().requestPermissions({ background });
    return {
      state: res?.state || 'prompt',
      always: Boolean(res?.always),
      accurate: res?.accurate !== false
    };
  } catch {
    return { state: 'denied', always: false, accurate: false };
  }
}

export async function getNativeCurrentPosition() {
  if (!isNativeBackgroundLocationAvailable()) {
    throw mapNativeLocationError({ code: 2, message: tr('running:location.localizacaoNativaIndisponivel') });
  }
  try {
    const raw = await getPlugin().getCurrentPosition();
    const normalized = normalizeNativeLocation(raw);
    if (!normalized) throw mapNativeLocationError({ code: 2, message: tr('running:location.coordenadasInvalidas') });
    return normalized;
  } catch (err) {
    throw mapNativeLocationError(err);
  }
}

/**
 * Pontos que o plugin gravou em disco depois de `since` (ms). Recupera o percurso quando o iOS suspendeu ou matou
 * a webview a meio da corrida. Devolve-os ordenados e já normalizados.
 */
export async function getNativeBufferedLocations(since = 0) {
  if (!isNativeBackgroundLocationAvailable()) return [];
  try {
    const res = await getPlugin().getBufferedLocations({ since: Number(since) || 0 });
    const list = Array.isArray(res?.locations) ? res.locations : [];
    return list
      .map(normalizeNativeLocation)
      .filter(Boolean)
      .sort((a, b) => a.timestamp - b.timestamp);
  } catch {
    return [];
  }
}

export async function clearNativeLocationBuffer() {
  if (!isNativeBackgroundLocationAvailable()) return;
  try {
    await getPlugin().clearBuffer();
  } catch {}
}

export async function stopNativeRunLocationWatch() {
  if (!isNativeBackgroundLocationAvailable()) return;
  activeWatchToken += 1; // um arranque ainda pendente já não liga o GPS
  try {
    await getPlugin().stopTracking();
  } catch {}
}

// Sessão de GPS mais recente: um stop atrasado de uma sessão antiga (ex.: o arranque ainda à espera da permissão
// quando a contagem acabou) não pode desligar o GPS de uma sessão nova.
let activeWatchToken = 0;

export async function startNativeRunLocationWatch({ onPosition, onError, onPermission, resetBuffer = false } = {}) {
  if (!isNativeBackgroundLocationAvailable()) return () => {};
  const plugin = getPlugin();
  const token = ++activeWatchToken;
  let stopped = false;

  const locHandle = await plugin.addListener('location', (loc) => {
    if (stopped) return;
    const normalized = normalizeNativeLocation(loc);
    if (normalized) onPosition?.(normalized);
  });

  const errHandle = await plugin.addListener('locationError', (err) => {
    if (stopped) return;
    onError?.(mapNativeLocationError(err));
  });

  try {
    let perm = await getNativeLocationPermission();
    if (perm.state !== 'granted') {
      perm = await requestNativeLocationPermission({ background: true });
    }
    if (!stopped && token === activeWatchToken) {
      onPermission?.(perm);
      await plugin.startTracking({ resetBuffer: Boolean(resetBuffer) });
    }
  } catch (err) {
    if (!stopped) onError?.(mapNativeLocationError(err));
  }

  return async () => {
    if (stopped) return;
    stopped = true;
    await Promise.all([
      locHandle?.remove?.().catch(() => {}),
      errHandle?.remove?.().catch(() => {}),
      token === activeWatchToken ? plugin.stopTracking().catch(() => {}) : Promise.resolve()
    ]);
  };
}
