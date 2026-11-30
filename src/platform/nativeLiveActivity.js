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
  nextSetInfo
} = {}) {
  const cleanExercise = typeof exerciseName === 'string' ? exerciseName.trim().slice(0, 60) : '';
  const cleanNextSet = typeof nextSetInfo === 'string' ? nextSetInfo.trim().slice(0, 80) : '';
  const safeTotal = Math.max(1, Math.round(Number(totalSeconds) || 60));

  if (Number.isFinite(pausedRemainingSeconds) && pausedRemainingSeconds > 0) {
    const paused = Math.round(pausedRemainingSeconds);
    return {
      totalSeconds: Math.max(safeTotal, paused),
      pausedRemainingSeconds: paused,
      exerciseName: cleanExercise,
      nextSetInfo: cleanNextSet
    };
  }

  if (Number.isFinite(endAt) && endAt > 0) {
    return {
      endAt: Math.round(endAt),
      totalSeconds: safeTotal,
      exerciseName: cleanExercise,
      nextSetInfo: cleanNextSet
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
