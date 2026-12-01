/**
 * Ponte JS para Live Activity & Dynamic Island do descanso (ActivityKit no iOS 16.2+).
 * Na web é um no-op seguro que devolve false sem tocar no bundle.
 */
import { registerPlugin } from '@capacitor/core';
import { isNativeApp } from './native.js';

let liveActivityPlugin = null;
function getPlugin() {
  return liveActivityPlugin || (liveActivityPlugin = registerPlugin('RestLiveActivity'));
}

export function buildRestLiveActivityPayload({
  endAt,
  totalSeconds,
  pausedRemainingSeconds,
  exerciseName,
  nextSetInfo,
  nextSetShort
} = {}) {
  const cleanExercise = typeof exerciseName === 'string' ? exerciseName.trim().slice(0, 60) : '';
  const cleanNextSet = typeof nextSetInfo === 'string' ? nextSetInfo.trim().slice(0, 80) : '';
  const cleanNextShort = typeof nextSetShort === 'string' ? nextSetShort.trim().slice(0, 32) : '';
  const safeTotal = Math.max(1, Math.round(Number(totalSeconds) || 60));

  if (Number.isFinite(pausedRemainingSeconds) && pausedRemainingSeconds > 0) {
    const paused = Math.round(pausedRemainingSeconds);
    return {
      totalSeconds: Math.max(safeTotal, paused),
      pausedRemainingSeconds: paused,
      exerciseName: cleanExercise,
      nextSetInfo: cleanNextSet,
      nextSetShort: cleanNextShort
    };
  }

  if (Number.isFinite(endAt) && endAt > 0) {
    return {
      endAt: Math.round(endAt),
      totalSeconds: safeTotal,
      exerciseName: cleanExercise,
      nextSetInfo: cleanNextSet,
      nextSetShort: cleanNextShort
    };
  }

  return null;
}

export function syncRestLiveActivity(params = {}) {
  if (!isNativeApp()) return false;
  const payload = buildRestLiveActivityPayload(params);
  if (!payload) {
    endRestLiveActivity({ immediate: true });
    return false;
  }
  try {
    getPlugin().startOrUpdate(payload).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export function endRestLiveActivity({ immediate = true } = {}) {
  if (!isNativeApp()) return false;
  try {
    getPlugin().end({ immediate }).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

/**
 * Ouve ações interativas vindas da Live Activity (+15s e Saltar no iOS 17+) e devolve
 * função de limpeza. Verifica também ações pendentes quando a app volta ao primeiro plano.
 */
export function onRestAction(callback) {
  if (!isNativeApp() || typeof callback !== 'function') return () => {};
  const plugin = getPlugin();
  const seenActionIds = new Set();
  let handle = null;
  let removed = false;

  const dispatchOnce = (data) => {
    if (!data || !data.action) return;
    if (data.actionId) {
      if (seenActionIds.has(data.actionId)) return;
      seenActionIds.add(data.actionId);
      if (seenActionIds.size > 40) {
        const first = seenActionIds.values().next().value;
        seenActionIds.delete(first);
      }
    }
    callback(data);
  };

  const checkPending = () => {
    if (removed) return;
    try {
      plugin.consumePendingAction?.().then((res) => {
        if (!removed && res?.action) dispatchOnce(res.action);
      }).catch(() => {});
    } catch {}
  };

  try {
    Promise.resolve(plugin.addListener('restAction', (data) => {
      if (!removed) dispatchOnce(data);
    })).then((listenerHandle) => {
      if (removed) {
        listenerHandle?.remove?.().catch?.(() => {});
        return;
      }
      handle = listenerHandle;
    }).catch(() => {});
  } catch {}

  checkPending();
  const onVis = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      checkPending();
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVis);
  }

  return () => {
    removed = true;
    handle?.remove?.().catch?.(() => {});
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVis);
    }
  };
}

export function buildStreakLiveActivityPayload({ midnightAt, streakDays } = {}) {
  const days = Math.floor(Number(streakDays) || 0);
  if (!(days > 0) || !Number.isFinite(midnightAt) || midnightAt <= 0) return null;
  return {
    midnightAt: Math.round(midnightAt),
    streakDays: days
  };
}

export function syncStreakLiveActivity(params = {}) {
  if (!isNativeApp()) return false;
  const payload = buildStreakLiveActivityPayload(params);
  if (!payload) {
    endStreakLiveActivity({ immediate: true });
    return false;
  }
  try {
    getPlugin().startOrUpdateStreak(payload).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export function endStreakLiveActivity({ immediate = true } = {}) {
  if (!isNativeApp()) return false;
  try {
    getPlugin().endStreak({ immediate }).catch(() => {});
    return true;
  } catch {
    return false;
  }
}
