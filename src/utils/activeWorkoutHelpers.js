import { getEaseModeToday } from './dailyBriefing.js';
import { getLocalBiometrics, getLocalConnections, computeReadinessIndex } from '../services/wearables/wearableManager.js';
import { getSavedWeights, getWorkoutHistory, getRunsHistory } from './storage.js';
import { applyMesoWeekToSets, addBonusSets } from './mesocycleWeek.js';
import { exerciseTargetsRegion } from '../data/muscleRegions.js';
import { getSubjectiveReadinessToday, combineReadinessScores } from './subjectiveReadiness.js';
import { computeWorkloadACWR } from './workloadAcwr.js';
import { getFootballSessions } from './football.js';
import { tr } from '../i18n/tr.js';
import { exerciseName as localName } from '../i18n/exerciseNames.js';
import {
  e1RM,
  formatDurationSeconds,
  getBestHistorical1RM,
  getBestHistoricalDuration,
  getDefaultDurationSeconds,
  isTimedExercise,
  startingReps
} from './strengthMetrics.js';
import { getExerciseMeta } from '../engine/exerciseMeta.js';
import { incrementFor } from '../engine/prescription.js';

export function createFreeWorkout(now = new Date()) {
  const id = `free_${now.getTime()}`;
  return {
    id,
    dayId: id,
    name: 'Treino Livre',
    title: 'Treino Livre',
    focus: 'Sessão aberta — adiciona exercícios ao ritmo do treino',
    badge: 'Livre',
    duration: 'Livre',
    isFreeWorkout: true,
    isRestDay: false,
    exercises: []
  };
}

/** Carga da 1.ª sessão sem histórico: 0 em peso corporal/elástico; vazio nos outros, para o utilizador pôr a carga real. */
function firstSessionWeight(ex) {
  const loadType = getExerciseMeta(ex)?.loadType;
  return loadType === 'bodyweight' || loadType === 'bands' ? 0 : '';
}

/**
 * Devolve a prontidão atual (0-100) combinando wearable + check-in subjetivo de hoje,
 * e aplica trava de segurança se o ACWR indicar risco elevado de sobrecarga (> 1.5).
 * `applyLoadLock: false` devolve só a prontidão medida (wearable + check-in), sem a trava do ACWR:
 * é o valor que o deload reativo regista, para a carga não contar duas vezes como "prontidão baixa".
 */
export function getCurrentReadinessScore({ applyLoadLock = true } = {}) {
  let wearableScore = null;
  const conns = getLocalConnections();
  if (conns && Object.keys(conns).length > 0) {
    const bios = getLocalBiometrics();
    const readiness = computeReadinessIndex({
      apple_health: conns.apple_health ? bios.apple_health : null,
      whoop: conns.whoop ? bios.whoop : null,
      strava: conns.strava ? bios.strava : null,
      garmin: conns.garmin ? bios.garmin : null
    });
    if (readiness && !readiness.isStale) wearableScore = readiness.score;
  }

  const subjectiveScore = getSubjectiveReadinessToday()?.score ?? null;
  let combined = combineReadinessScores(wearableScore, subjectiveScore);
  if (!applyLoadLock) return combined;

  const acwr = computeWorkloadACWR({
    workouts: getWorkoutHistory(),
    runs: getRunsHistory(),
    football: getFootballSessions()
  });
  if (acwr.lockOverload) {
    combined = combined !== null ? Math.min(combined, 50) : 50;
  }

  return combined;
}

/**
 * Constrói o estado inicial das séries a partir de um rascunho ativo, cargas prévias e briefing diário.
 * `mesoParams` (mesocycleWeek.mesoWeekParams): semana do mesociclo a aplicar; null quando não se aplica.
 */
export function buildInitialExercisesData(workout, activeDraft, mesoParams = null) {
  if (activeDraft && activeDraft.exercisesData) {
    // Rascunhos antigos guardavam o alvo do plano ("6-10") como repetições: o campo numérico ficava vazio
    const data = {};
    for (const [id, sets] of Object.entries(activeDraft.exercisesData)) {
      data[id] = Array.isArray(sets)
        ? sets.map((st) => (typeof st?.reps === 'string' && /\d\s*(-|–|a)\s*\d/.test(st.reps) && st.seconds === undefined
          ? { ...st, reps: startingReps(st.reps) }
          : st))
        : sets;
    }
    return data;
  }

  const saved = getSavedWeights();
  const initial = {};
  const exercisesList = Array.isArray(workout?.exercises) ? workout.exercises : [];
  const easeMuscleId = getEaseModeToday();
  const targetsEasedMuscle = (ex) =>
    Boolean(easeMuscleId) && (easeMuscleId === 'all' || exerciseTargetsRegion(ex, easeMuscleId));

  exercisesList.forEach((ex) => {
    const isTimed = isTimedExercise(ex, ex.id);
    const defaultDuration = isTimed ? getDefaultDurationSeconds(ex, ex.id) : 10;
    const prevSets = saved[ex.id];
    if (prevSets && prevSets.length > 0) {
      let mappedSets = prevSets.map((s) => ({
        weight: s.weight ?? (isTimed ? 0 : (ex.suggestedWeight ?? firstSessionWeight(ex))),
        reps: s.reps ?? (isTimed ? defaultDuration : startingReps(ex.suggestedReps)),
        seconds: s.seconds ?? (isTimed ? (Number(s.reps) || defaultDuration) : undefined),
        type: s.type || 'N',
        rpe: s.rpe || null,
        completed: false,
        done: false
      }));
      if (targetsEasedMuscle(ex)) {
        const workingCount = mappedSets.filter((s) => s.type !== 'W').length;
        if (workingCount > 2) {
          let lastWorkingIdx = -1;
          for (let i = mappedSets.length - 1; i >= 0; i--) {
            if (mappedSets[i].type !== 'W') {
              lastWorkingIdx = i;
              break;
            }
          }
          if (lastWorkingIdx >= 0) {
            mappedSets = mappedSets.filter((_, idx) => idx !== lastWorkingIdx);
          }
        }
      }
      initial[ex.id] = mappedSets;
    } else {
      const baseSetsCount = ex.defaultSets || 3;
      const setsCount = targetsEasedMuscle(ex) ? Math.max(2, baseSetsCount - 1) : baseSetsCount;
      initial[ex.id] = Array.from({ length: setsCount }, () => ({
        weight: isTimed ? 0 : (ex.suggestedWeight ?? firstSessionWeight(ex)),
        reps: isTimed ? defaultDuration : startingReps(ex.suggestedReps),
        seconds: isTimed ? defaultDuration : undefined,
        type: 'N',
        rpe: null,
        completed: false,
        done: false
      }));
    }
  });

  if (mesoParams) {
    exercisesList.forEach((ex, idx) => {
      initial[ex.id] = applyMesoWeekToSets(initial[ex.id], idx, mesoParams, {
        isTimed: isTimedExercise(ex, ex.id),
        loadStep: incrementFor(getExerciseMeta(ex)?.loadType).step
      });
      // Progressão de volume por músculo (src/engine/muscleVolume.js): séries extra desta semana
      const bonus = mesoParams.isDeload ? 0 : Number(mesoParams.setBonus?.[workout?.dayId]?.[ex.id]) || 0;
      if (bonus) initial[ex.id] = addBonusSets(initial[ex.id], bonus);
    });
  }

  return initial;
}

/** Calcula séries de trabalho totais/concluídas, volume efetivo (kg) e percentagem de conclusão. */
export function computeWorkoutProgress(exercisesList, exercisesData) {
  let totalWorkingSetsCount = 0;
  let completedWorkingSetsCount = 0;
  let totalVolumeKg = 0;

  exercisesList.forEach((ex) => {
    const sets = exercisesData[ex.id] || [];
    const isTimed = isTimedExercise(ex, ex.id);
    sets.forEach((s) => {
      const isDone = Boolean(s.completed || s.done);
      if (s.type !== 'W') {
        totalWorkingSetsCount++;
        if (isDone) {
          completedWorkingSetsCount++;
          if (!isTimed) {
            totalVolumeKg += (Number(s.weight) || 0) * (Number(s.reps) || 0);
          }
        }
      }
    });
  });

  const completionPercentage = totalWorkingSetsCount > 0
    ? Math.round((completedWorkingSetsCount / totalWorkingSetsCount) * 100)
    : 0;

  return {
    totalWorkingSetsCount,
    completedWorkingSetsCount,
    totalVolumeKg,
    completionPercentage
  };
}

/** Deteta recordes pessoais (e1RM ou duração em isometria) face ao histórico anterior. */
export function detectSessionPRs(exercisesList, exercisesData, pastHistory) {
  const detectedPRs = [];

  exercisesList.forEach((ex) => {
    const sets = exercisesData[ex.id] || [];
    const isTimed = isTimedExercise(ex, ex.id);

    if (isTimed) {
      const bestHistoricalDur = getBestHistoricalDuration(ex.id, pastHistory);
      let sessionBestDur = 0;
      let sessionBestSet = null;

      sets.forEach((s) => {
        if ((s.completed || s.done) && s.type !== 'W') {
          const dur = Number(s.seconds !== undefined ? s.seconds : s.reps) || 0;
          if (dur > sessionBestDur) {
            sessionBestDur = dur;
            sessionBestSet = s;
          }
        }
      });

      if (sessionBestDur > 0 && bestHistoricalDur && sessionBestDur > bestHistoricalDur) {
        detectedPRs.push({
          exerciseId: ex.id,
          exerciseName: ex.name,
          isTimed: true,
          duration: sessionBestDur,
          previousDuration: bestHistoricalDur,
          weight: sessionBestSet?.weight,
          reps: sessionBestDur
        });
      }
      return;
    }

    const bestHistorical = getBestHistorical1RM(ex.id, pastHistory);
    let sessionBestE1RM = 0;
    let sessionBestSet = null;

    sets.forEach((s) => {
      if ((s.completed || s.done) && s.type !== 'W') {
        const calc1RM = e1RM(s.weight, s.reps, s.rpe ? 10 - s.rpe : 0);
        if (calc1RM && calc1RM > sessionBestE1RM) {
          sessionBestE1RM = calc1RM;
          sessionBestSet = s;
        }
      }
    });

    if (sessionBestE1RM > 0 && bestHistorical && sessionBestE1RM > bestHistorical) {
      detectedPRs.push({
        exerciseId: ex.id,
        exerciseName: ex.name,
        e1RM: sessionBestE1RM,
        previous1RM: bestHistorical,
        weight: sessionBestSet?.weight,
        reps: sessionBestSet?.reps
      });
    }
  });

  return detectedPRs;
}

/**
 * Determina o próximo exercício e próxima série por realizar durante um descanso.
 * Quando o exercício atual terminou a última série, avança automaticamente para o exercício seguinte
 * com séries pendentes (para a Live Activity mostrar o que vem "A SEGUIR").
 */
export function computeNextUpForRest(
  exercisesList = [],
  exercisesData = {},
  focusedExerciseId = null,
  prevIndex = null,
  pastWeights = {}
) {
  const list = Array.isArray(exercisesList) ? exercisesList : [];
  if (list.length === 0) {
    return { exerciseName: '', nextSetInfo: '', nextSetShort: '' };
  }

  const startIdx = Math.max(0, list.findIndex((ex) => ex?.id === focusedExerciseId));
  let targetEx = null;
  let targetSetIdx = -1;

  for (let offset = 0; offset < list.length; offset += 1) {
    const ex = list[(startIdx + offset) % list.length];
    const sets = exercisesData?.[ex?.id] || [];
    const pendingIdx = sets.findIndex((s) => !(s?.completed || s?.done));
    if (pendingIdx >= 0) {
      targetEx = ex;
      targetSetIdx = pendingIdx;
      break;
    }
  }

  if (!targetEx || targetSetIdx < 0) {
    const fallbackEx = list[startIdx] || list[0];
    return {
      exerciseName: localName(fallbackEx?.name || fallbackEx?.nome || ''),
      nextSetInfo: '',
      nextSetShort: ''
    };
  }

  const sets = exercisesData?.[targetEx.id] || [];
  const pendingSet = sets[targetSetIdx] || {};
  const isWarmup = pendingSet.type === 'W';

  let workingCountBefore = 0;
  let totalWorkingSets = 0;
  sets.forEach((s, i) => {
    if (s?.type !== 'W') {
      totalWorkingSets += 1;
      if (i <= targetSetIdx) workingCountBefore += 1;
    }
  });
  const totalLabel = totalWorkingSets > 0 ? totalWorkingSets : sets.length;
  const setOrder = isWarmup ? tr('workout:nextSet.warmupShort') : tr('workout:nextSet.setOf', { n: Math.max(1, workingCountBefore), total: totalLabel });
  const nextSetShort = isWarmup ? tr('workout:nextSet.warmupSet') : tr('workout:nextSet.set', { n: Math.max(1, workingCountBefore) });

  const prevSets = prevIndex instanceof Map ? prevIndex.get(targetEx.id) : prevIndex?.[targetEx.id];
  const prevSet = prevSets?.[targetSetIdx] || (targetSetIdx === 0 ? pastWeights?.[targetEx.id]?.[0] : null);

  let metric = '';
  const voice = {
    exerciseName: localName(targetEx.name || targetEx.nome || ''),
    changedExercise: !sets.some((s) => s?.completed || s?.done),
    isWarmup,
    setNumber: isWarmup ? 0 : Math.max(1, workingCountBefore),
    totalSets: totalLabel,
    weight: null,
    reps: '',
    seconds: 0,
    deltaKg: 0
  };
  if (isTimedExercise(targetEx, targetEx.id)) {
    const rawSec = pendingSet.seconds !== undefined ? pendingSet.seconds : pendingSet.reps;
    const sec = Number(rawSec) || Number(prevSet?.seconds ?? prevSet?.reps) || getDefaultDurationSeconds(targetEx, targetEx.id);
    const durLabel = formatDurationSeconds(sec);
    const rawWeight = pendingSet.weight !== '' && pendingSet.weight !== null && pendingSet.weight !== undefined
      ? Number(pendingSet.weight)
      : Number(prevSet?.weight) || 0;
    metric = rawWeight > 0 ? `${durLabel} · +${rawWeight} kg` : durLabel;
    voice.seconds = sec;
    voice.weight = rawWeight > 0 ? rawWeight : null;
  } else {
    const rawWeight = pendingSet.weight !== '' && pendingSet.weight !== null && pendingSet.weight !== undefined
      ? Number(pendingSet.weight)
      : Number(prevSet?.weight);
    const hasWeight = Number.isFinite(rawWeight) && rawWeight > 0;
    const rawReps = pendingSet.reps !== '' && pendingSet.reps !== null && pendingSet.reps !== undefined
      ? pendingSet.reps
      : (prevSet?.reps ?? targetEx.suggestedReps ?? '');
    const repsStr = rawReps !== '' && rawReps !== null && rawReps !== undefined ? String(rawReps) : '';

    voice.weight = hasWeight ? rawWeight : null;
    voice.reps = repsStr;
    const prevKg = Number(prevSet?.weight);
    if (hasWeight && Number.isFinite(prevKg) && prevKg > 0 && rawWeight > prevKg) {
      voice.deltaKg = Math.round((rawWeight - prevKg) * 100) / 100;
    }

    if (hasWeight && repsStr) metric = `${rawWeight} kg × ${repsStr}`;
    else if (hasWeight) metric = `${rawWeight} kg`;
    else if (repsStr) metric = tr('workout:nextSet.reps', { reps: repsStr });
  }

  return {
    exerciseName: localName(targetEx.name || targetEx.nome || ''),
    nextSetInfo: metric ? `${setOrder} · ${metric}` : setOrder,
    nextSetShort,
    voice
  };
}
