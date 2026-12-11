import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Trans } from 'react-i18next';
import { AnimatePresence } from 'motion/react';
import { Dumbbell, Layers, Plus, Users, X, Zap } from 'lucide-react';
import RestTimer from './RestTimer';
import WorkoutHeader from './workout/WorkoutHeader';
import SetInputToolbar from './workout/SetInputToolbar';
import ExerciseListView from './workout/ExerciseListView';
import ExercisePillsBar from './workout/ExercisePillsBar';
import FocusExerciseCard from './workout/FocusExerciseCard';
import PostWorkoutModals from './workout/PostWorkoutModals';
import LiveBuddySheet from './workout/LiveBuddySheet';
import ExercisePickerOverlay from './custom-workout/ExercisePickerOverlay';
import {
  joinLiveWorkoutRoom,
  broadcastLiveUpdate,
  leaveLiveWorkoutRoom
} from '../services/realtimeSessionService';
import useWorkoutTimer from '../hooks/useWorkoutTimer';
import useWorkoutDraft from '../hooks/useWorkoutDraft';
import useKeyboardOpen from '../hooks/useKeyboardOpen';
import { isNativeApp } from '../platform/native.js';
import { registerSessionAndCheckDue } from '../utils/sessionCheckin';
import { getHomeAlternative, hasExerciseVideo as hasVerifiedExerciseVideo } from '../data/exerciseMedia';
import { useWakeLock } from '../hooks/useWakeLock';
import { sound, triggerHaptic } from '../utils/audio';
import { cancelRestEndNotification, cancelStreakReminders, requestNotificationPermissionAfterFirstWorkout } from '../platform/nativeNotifications.js';
import { endRestLiveActivity, endStreakLiveActivity } from '../platform/nativeLiveActivity.js';
import { syncAppHydrationReminders } from '../platform/nativeReminders.js';
import {
  getSavedWeights,
  saveExerciseWeights,
  markDayCompleted,
  saveActiveDraft,
  getActiveDraft,
  getWorkoutHistory,
  addWorkoutToHistory,
  getCompletedDays,
  getRunsHistory
} from '../utils/storage';
import { recordWorkoutCompletion, newSessionId, getLocalCustomPlan } from '../services/workoutService';
import { evaluateAndUnlockBadges } from '../utils/badgeService';
import { computeStreak } from '../utils/streak';
import { WEEKLY_SCHEDULE } from '../data/workouts';
import { exerciseTargetsRegion } from '../data/muscleRegions';
import { getStreakMilestoneInfo, shouldShowStreakCelebration, markStreakCelebrated } from '../utils/streakMilestones';
import {
  buildPrevIndex,
  isTimedExercise,
  getDefaultDurationSeconds,
  calculateNextSessionPrescription
} from '../utils/strengthMetrics';
import {
  buildInitialExercisesData,
  computeWorkoutProgress,
  detectSessionPRs,
  getCurrentReadinessScore,
  computeNextUpForRest
} from '../utils/activeWorkoutHelpers';
import { buildWorkoutInsights, fetchCoachNarrative } from '../services/abCoach/coachInsightsService';
import { pushWorkoutToConnectedWearables } from '../services/wearables/wearableManager';
import { useAuth } from '../context';
import { canAccessFeature } from '../utils/userVerification';
import { getLocalFitnessProfile } from '../services/fitnessProfileService';
import { progressionConfigFor } from '../engine/progressionConfig';
import { nextSessionPreview } from '../utils/nextSessionPreview';
import { postWorkoutForecast } from '../utils/postWorkoutForecast';
import { applyMesoWeekToHint, applyTodayAdjustmentToHint, mesoWeekLabel } from '../utils/mesocycleWeek';
import { applyPlateauToHint, detectPlateau } from '../utils/plateauDetection';
import { currentMesoParams } from '../utils/mesocycleState';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { tr } from '../i18n/tr.js';
import { exerciseName, planText } from '../i18n/exerciseNames.js';

export default function ActiveWorkout({ workout, onBackToDashboard }) {
  const { user, isPro, isTrialActive, trialEndsAt } = useAuth();
  const [newlyUnlockedBadge, setNewlyUnlockedBadge] = useState(null);
  const [streakInfo, setStreakInfo] = useState(null);

  useWakeLock(true);

  const currentWorkoutDayId = workout?.dayId || workout?.id;
  const [activeDraft] = useState(() => {
    const draft = getActiveDraft();
    return draft && draft.workoutDayId === currentWorkoutDayId ? draft : null;
  });

  const [pastHistory] = useState(() => getWorkoutHistory());
  // Primeiro treino de sempre: lembrete de saúde (App Store 1.4.1), fecha com um toque
  const [showHealthNote, setShowHealthNote] = useState(() => !pastHistory?.length);
  const prevIndex = useMemo(() => buildPrevIndex(pastHistory), [pastHistory]);
  const [readinessScore] = useState(() => getCurrentReadinessScore());
  const canLiftingVoice = canAccessFeature('lifting_voice', { is_pro: isPro, trial_ends_at: isTrialActive ? trialEndsAt : null });
  const canDetectPlateau = canAccessFeature('plateau_detection', { is_pro: isPro, trial_ends_at: isTrialActive ? trialEndsAt : null });

  // Semana do mesociclo: só PRO/teste com perfil de onboarding e só nos treinos do plano semanal
  // (dayId 0-6). Programas do PT e treinos personalizados ficam como foram prescritos.
  const [mesoParams] = useState(() => {
    const isPlanWorkout = Number.isInteger(workout?.dayId) && !workout?.assignedProgramId;
    const canUse = canAccessFeature('mesocycles', { is_pro: isPro, trial_ends_at: isTrialActive ? trialEndsAt : null });
    if (!isPlanWorkout || !canUse || !getLocalFitnessProfile()) return null;
    // Semana do mesociclo pelo calendário (avança sozinha; deload reativo incluído)
    return currentMesoParams();
  });

  // Perfil local: objetivo e nível completam a faixa de reps e o RIR de exercícios sem prescrição (treinos personalizados)
  const [localProfile] = useState(() => getLocalFitnessProfile());

  const [homeSwaps, setHomeSwaps] = useState(() => activeDraft?.homeSwaps || {});
  const [swappingExercise, setSwappingExercise] = useState(null);
  const [liveSwaps, setLiveSwaps] = useState(() => activeDraft?.liveSwaps || {});
  const [addedExercises, setAddedExercises] = useState(() => activeDraft?.addedExercises || []);
  const [isAddExerciseOpen, setIsAddExerciseOpen] = useState(false);
  const [isExpressMode, setIsExpressMode] = useState(() => Boolean(activeDraft?.isExpressMode));
  const [restTimerState, setRestTimerState] = useState(() => activeDraft?.restTimerState || null);

  const baseExercises = useMemo(() => (Array.isArray(workout?.exercises) ? workout.exercises : []), [workout?.exercises]);
  const currentExercisesList = useMemo(
    () => [
      ...baseExercises.map((ex) => liveSwaps[ex.id] || homeSwaps[ex.id] || ex),
      ...addedExercises
    ],
    [baseExercises, liveSwaps, homeSwaps, addedExercises]
  );

  const progressionHints = useMemo(() => {
    const hints = {};
    currentExercisesList.forEach((ex) => {
      const prevSets = prevIndex.get(ex.id);
      if (!prevSets) return;
      const config = progressionConfigFor(ex, localProfile);
      const hint = calculateNextSessionPrescription(prevSets, config, readinessScore);
      if (!hint) return;
      const lastWorking = prevSets.find((s) => (s.completed || s.done) && s.type !== 'W' && Number(s.weight) > 0);
      const adjusted = applyTodayAdjustmentToHint(applyMesoWeekToHint(hint, mesoParams, lastWorking?.weight, config.increment?.step), ex, config.increment?.step);
      // Deteção de platô (PRO): 3 sessões sem progresso juntam a correção à sugestão
      hints[ex.id] = canDetectPlateau ? applyPlateauToHint(adjusted, detectPlateau(ex.id, pastHistory)) : adjusted;
    });
    return hints;
  }, [prevIndex, currentExercisesList, readinessScore, mesoParams, localProfile, canDetectPlateau, pastHistory]);

  const [isFocusMode, setIsFocusMode] = useState(() => activeDraft?.isFocusMode ?? true);
  const [exercisesData, setExercisesData] = useState(() => buildInitialExercisesData(workout, activeDraft, mesoParams));
  const [pastWeights] = useState(() => getSavedWeights());

  const { isTimerRunning, setIsTimerRunning, computeElapsed, timerRef } = useWorkoutTimer(activeDraft);
  const [finalDurationMinutes, setFinalDurationMinutes] = useState(1);

  const [restTimerTrigger, setRestTimerTrigger] = useState(0);
  const [currentRestDefault, setCurrentRestDefault] = useState(60);

  const keyboard = useKeyboardOpen();
  const [restCompactState, setRestCompactState] = useState(null);
  const [restForceExpanded, setRestForceExpanded] = useState(false);
  const [focusedFieldMeta, setFocusedFieldMeta] = useState(null);
  const fieldBlurTimerRef = useRef(null);

  useEffect(() => {
    if (!keyboard.open) {
      setRestForceExpanded(false);
    }
  }, [keyboard.open]);

  useEffect(() => () => {
    if (fieldBlurTimerRef.current) clearTimeout(fieldBlurTimerRef.current);
  }, []);

  const dismissKeyboard = () => {
    if (fieldBlurTimerRef.current) {
      clearTimeout(fieldBlurTimerRef.current);
      fieldBlurTimerRef.current = null;
    }
    setFocusedFieldMeta(null);
    if (typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    if (isNativeApp()) {
      import('@capacitor/keyboard').then(({ Keyboard }) => Keyboard.hide()).catch(() => {});
    }
  };

  const handleFieldFocus = (meta) => {
    if (fieldBlurTimerRef.current) {
      clearTimeout(fieldBlurTimerRef.current);
      fieldBlurTimerRef.current = null;
    }
    setRestForceExpanded(false);
    setFocusedFieldMeta(meta);
  };

  const handleFieldBlur = () => {
    if (fieldBlurTimerRef.current) clearTimeout(fieldBlurTimerRef.current);
    fieldBlurTimerRef.current = setTimeout(() => {
      fieldBlurTimerRef.current = null;
      const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
      if (!activeEl || typeof activeEl.matches !== 'function' || !activeEl.matches('input, textarea, select')) {
        setFocusedFieldMeta(null);
      }
    }, 120);
  };

  const [selectedExerciseForModal, setSelectedExerciseForModal] = useState(null);
  const [plateCalcWeight, setPlateCalcWeight] = useState(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [checkin, setCheckin] = useState(null);
  const [checkinSessionId, setCheckinSessionId] = useState(null);

  const [fatigueWarning, setFatigueWarning] = useState(null);
  const [fatigueDismissed, setFatigueDismissed] = useState(false);
  const [showContextSheet, setShowContextSheet] = useState(false);

  // Sessão partilhada em tempo real (Supabase Realtime Presence + Broadcast)
  const [showLiveBuddySheet, setShowLiveBuddySheet] = useState(false);
  const [liveRoomCode, setLiveRoomCode] = useState('');
  const [liveMembers, setLiveMembers] = useState([]);
  const [liveEvents, setLiveEvents] = useState([]);
  const liveChannelRef = useRef(null);
  const canUseRealtime = Boolean(user?.id && user.id !== 'guest-local-user' && isSupabaseConfigured());
  const athleteDisplayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || tr('system:ui.athlete');

  const handleJoinLiveRoom = (code) => {
    if (!canUseRealtime) return;
    if (liveChannelRef.current) leaveLiveWorkoutRoom(liveChannelRef.current);
    const ch = joinLiveWorkoutRoom({
      roomCode: code,
      userId: user.id,
      displayName: athleteDisplayName,
      activityType: 'workout',
      onPresenceChange: setLiveMembers,
      onEvent: (ev) => setLiveEvents((prev) => [ev, ...prev].slice(0, 20))
    });
    liveChannelRef.current = ch;
    if (!ch) return; // código inválido (menos de 8 caracteres) ou sem Supabase
    setLiveRoomCode(code);
    setLiveEvents([]);
  };

  const handleLeaveLiveRoom = () => {
    if (liveChannelRef.current) {
      leaveLiveWorkoutRoom(liveChannelRef.current);
      liveChannelRef.current = null;
    }
    setLiveRoomCode('');
    setLiveMembers([]);
    setLiveEvents([]);
  };

  useEffect(() => () => {
    if (liveChannelRef.current) {
      leaveLiveWorkoutRoom(liveChannelRef.current);
      liveChannelRef.current = null;
    }
  }, []);
  useEffect(() => {
    if (!showContextSheet) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') setShowContextSheet(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showContextSheet]);
  useEffect(() => {
    let active = true;
    if (!user?.id || user.id === 'guest-local-user' || !isSupabaseConfigured() || !supabase) return undefined;
    supabase.rpc('get_muscle_fatigue').then(({ data }) => {
      if (!active || !Array.isArray(data)) return;
      const fatigued = data.filter((m) => Number(m.fatigue) >= 75);
      if (fatigued.length === 0) return;
      const exercisesList = Array.isArray(workout?.exercises) ? workout.exercises : [];
      const hit = fatigued.find((m) =>
        exercisesList.some((ex) => exerciseTargetsRegion(ex, m.muscle_id))
      );
      if (hit) setFatigueWarning(hit);
    }).catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const [sessionNewPRs, setSessionNewPRs] = useState([]);
  const [sessionForecast, setSessionForecast] = useState(null);
  const [nextSession, setNextSession] = useState([]);
  const [sessionFacts, setSessionFacts] = useState(null);
  const [coachNarrative, setCoachNarrative] = useState(null);

  const finishingRef = useRef(false);
  const [isFinishing, setIsFinishing] = useState(false);

  const [focusedExerciseId, setFocusedExerciseId] = useState(() => {
    const candidate = activeDraft?.focusedExerciseId;
    if (candidate && currentExercisesList.some((e) => e.id === candidate)) return candidate;
    return currentExercisesList[0]?.id || null;
  });

  const draftDataRef = useWorkoutDraft({
    workoutDayId: currentWorkoutDayId,
    exercisesData,
    homeSwaps,
    liveSwaps,
    addedExercises,
    focusedExerciseId,
    isFocusMode,
    isExpressMode,
    restTimerState,
    workoutSnapshot: workout || undefined /* treino base: trocas e exercícios acrescentados vêm de liveSwaps e addedExercises */,
    computeElapsed,
    timerRef,
    finishingRef
  });

  const handleAddLiveExercise = (pickedEx) => {
    if (!pickedEx) return;
    const usedIds = new Set(currentExercisesList.map((e) => e.id));
    let finalId = pickedEx.id || `ex_${Date.now()}`;
    if (usedIds.has(finalId)) {
      let n = 2;
      while (usedIds.has(`${finalId}_${n}`)) n += 1;
      finalId = `${finalId}_${n}`;
    }
    const added = { ...pickedEx, id: finalId };
    const isTimed = isTimedExercise(added, added.id);
    const defaultDuration = isTimed ? getDefaultDurationSeconds(added, added.id) : 10;
    const histSets = prevIndex.get(added.id) || pastWeights[added.id] || [];
    const setsCount = Math.max(1, Number(added.defaultSets) || histSets.length || 3);

    setExercisesData((prev) => ({
      ...prev,
      [added.id]: Array.from({ length: setsCount }, (_, idx) => {
        const hist = histSets[idx] || histSets[0] || null;
        return {
          weight: isTimed ? 0 : (hist?.weight ?? added.suggestedWeight ?? ''),
          reps: isTimed ? (hist?.seconds ?? hist?.reps ?? defaultDuration) : (hist?.reps ?? added.suggestedReps ?? 10),
          seconds: isTimed ? (hist?.seconds ?? hist?.reps ?? defaultDuration) : undefined,
          type: 'N',
          rpe: null,
          completed: false,
          done: false
        };
      })
    }));
    setAddedExercises((prev) => [...prev, added]);
    setFocusedExerciseId(added.id);
    setIsAddExerciseOpen(false);
    triggerHaptic(15);
  };

  const handleSwapExercise = (originalEx, substitute) => {
    if (!originalEx || !substitute) return;
    const subHistory = prevIndex.get(substitute.id) || pastWeights[substitute.id] || [];
    const fallbackWeight = substitute.suggestedWeight ?? '';
    setExercisesData((prev) => {
      const existing = prev[originalEx.id] || [];
      const setsCount = Math.max(1, existing.length || 3);
      const nextSubSets = Array.from({ length: setsCount }, (_, idx) => {
        const histSet = subHistory[idx] || subHistory[0] || null;
        return {
          ...existing[idx],
          set: idx + 1,
          weight: histSet?.weight ?? fallbackWeight,
          reps: histSet?.reps ?? existing[idx]?.reps ?? 10,
          type: existing[idx]?.type || 'N',
          rpe: null,
          done: false,
          completed: false
        };
      });
      const nextState = { ...prev, [substitute.id]: nextSubSets };
      if (!existing.some((s) => s.completed || s.done)) {
        delete nextState[originalEx.id];
      }
      return nextState;
    });
    // A chave de liveSwaps é sempre o id do exercício do plano: na segunda troca do mesmo slot (ou depois do
    // Modo Casa) `originalEx` já é um substituto e o seu id não existe em baseExercises.
    const baseEx = baseExercises.find(
      (b) => b.id === originalEx.id || (liveSwaps[b.id] || homeSwaps[b.id])?.id === originalEx.id
    );
    const slotId = baseEx?.id ?? originalEx.id;
    setLiveSwaps((prev) => {
      const next = { ...prev };
      if (substitute.id === slotId) delete next[slotId];
      else next[slotId] = substitute;
      return next;
    });
    if (homeSwaps[slotId]) {
      setHomeSwaps(({ [slotId]: _removed, ...rest }) => rest);
    }
    setFocusedExerciseId(substitute.id);
    setSwappingExercise(null);
    triggerHaptic(20);
    try { sound.playSuccess(); } catch {}
  };

  const currentFocusedIndex = currentExercisesList.findIndex((e) => e.id === focusedExerciseId);
  const activeExercise = currentExercisesList[currentFocusedIndex] || currentExercisesList[0];
  // O botão de descanso parado mostra o descanso do exercício em foco (antes ficava nos 60 s iniciais)
  const activeRestTime = activeExercise?.restTime;
  useEffect(() => {
    setCurrentRestDefault(isExpressMode ? 45 : (activeRestTime || 60));
  }, [activeRestTime, isExpressMode]);

  const toggleExpressMode = () => {
    const next = !isExpressMode;
    setIsExpressMode(next);
    setCurrentRestDefault(next ? 45 : (activeExercise?.restTime || 60));
    triggerHaptic(15);
  };

  const toggleHomeMode = (exercise) => {
    const originalId = exercise.homeAlternativeOf;
    if (originalId) {
      setHomeSwaps(({ [originalId]: _removed, ...rest }) => rest);
      setFocusedExerciseId(originalId);
      return;
    }
    const alt = getHomeAlternative(exercise);
    if (!alt) return;
    setExercisesData((prev) => {
      if (prev[alt.id]) return prev;
      const source = prev[exercise.id] || [];
      return { ...prev, [alt.id]: source.map((s) => ({ ...s, weight: alt.suggestedWeight, done: false, completed: false })) };
    });
    setHomeSwaps((prev) => ({ ...prev, [exercise.id]: alt }));
    setFocusedExerciseId(alt.id);
  };

  const handleSetUpdate = (exId, setIdx, updates) => {
    const normalized = { ...updates };
    if ('done' in updates && !('completed' in updates)) normalized.completed = updates.done;
    if ('completed' in updates && !('done' in updates)) normalized.done = updates.completed;

    const currentSets = draftDataRef.current.exercisesData[exId] || [];
    const prevSet = currentSets[setIdx] || {};
    const nextSets = [...currentSets];
    nextSets[setIdx] = { ...prevSet, ...normalized };

    const wasCompleted = Boolean(prevSet.completed || prevSet.done);
    const isNowCompleted = Boolean(nextSets[setIdx].completed || nextSets[setIdx].done);
    // Série concluída com carga: as seguintes ainda sem carga herdam carga e repetições (menos toques por série)
    const carryForward = !wasCompleted && isNowCompleted && nextSets[setIdx].type !== 'W' && Number(nextSets[setIdx].weight) > 0;

    setExercisesData((prev) => {
      const sets = [...(prev[exId] || [])];
      sets[setIdx] = { ...sets[setIdx], ...normalized };
      if (carryForward) {
        const { weight, reps } = sets[setIdx];
        for (let i = setIdx + 1; i < sets.length; i++) {
          const s = sets[i];
          if (!s || s.completed || s.done || s.type === 'W' || s.type === 'D') continue;
          if (s.weight === '' || s.weight === null || s.weight === undefined) sets[i] = { ...s, weight, reps };
        }
      }
      return { ...prev, [exId]: sets };
    });
    if (!wasCompleted && isNowCompleted) {
      sound.playTick();
      const ex = currentExercisesList.find((e) => e.id === exId);
      if (liveChannelRef.current && ex) {
        broadcastLiveUpdate(liveChannelRef.current, {
          type: 'set_done',
          displayName: athleteDisplayName,
          exerciseName: ex.name,
          weight: Number(nextSets[setIdx]?.weight) || 0,
          reps: Number(nextSets[setIdx]?.reps) || 0
        });
      }
      const groupId = ex?.supersetGroupId;
      if (groupId) {
        const groupMembers = currentExercisesList.filter((e) => e.supersetGroupId === groupId);
        if (groupMembers.length > 1) {
          const memberIdx = groupMembers.findIndex((e) => e.id === exId);
          const nextPartner = groupMembers[(memberIdx + 1) % groupMembers.length];
          const partnerSets = draftDataRef.current.exercisesData[nextPartner.id] || [];
          const partnerSetDone = Boolean(partnerSets[setIdx]?.completed || partnerSets[setIdx]?.done);
          if (!partnerSetDone) {
            setFocusedExerciseId(nextPartner.id);
            return;
          }
          setFocusedExerciseId(groupMembers[0].id);
        }
      }
      setCurrentRestDefault(isExpressMode ? 45 : (ex?.restTime || 60));
      setRestTimerTrigger(Date.now());
    }
  };

  const handleAddSet = (exId) => {
    const ex = currentExercisesList.find((e) => e.id === exId);
    const isTimed = isTimedExercise(ex, exId);
    const defaultDuration = isTimed ? getDefaultDurationSeconds(ex, exId) : 10;

    setExercisesData((prev) => {
      const current = prev[exId] || [];
      const lastSet = current[current.length - 1];
      const newSet = {
        weight: lastSet ? (lastSet.weight ?? 0) : (isTimed ? 0 : 10),
        reps: lastSet ? (lastSet.seconds ?? lastSet.reps ?? defaultDuration) : (isTimed ? defaultDuration : 10),
        seconds: isTimed ? (lastSet?.seconds ?? lastSet?.reps ?? defaultDuration) : undefined,
        type: 'N',
        completed: false,
        done: false
      };
      return { ...prev, [exId]: [...current, newSet] };
    });
    triggerHaptic(10);
  };

  const handleRemoveSet = (exId, setIndex) => {
    setExercisesData((prev) => {
      const current = prev[exId] || [];
      if (current.length <= 1) return prev;
      return { ...prev, [exId]: current.filter((_, idx) => idx !== setIndex) };
    });
    triggerHaptic(10);
  };

  const savedSetsRef = useRef(exercisesData);
  const saveWeightsTimerRef = useRef(null);

  const flushSavedWeights = (data) => {
    if (saveWeightsTimerRef.current) {
      clearTimeout(saveWeightsTimerRef.current);
      saveWeightsTimerRef.current = null;
    }
    if (!data) return;
    Object.entries(data).forEach(([exId, sets]) => {
      if (savedSetsRef.current[exId] !== sets) saveExerciseWeights(exId, sets);
    });
    savedSetsRef.current = data;
  };

  useEffect(() => {
    saveWeightsTimerRef.current = setTimeout(() => {
      saveWeightsTimerRef.current = null;
      Object.entries(exercisesData).forEach(([exId, sets]) => {
        if (savedSetsRef.current[exId] !== sets) saveExerciseWeights(exId, sets);
      });
      savedSetsRef.current = exercisesData;
    }, 400);
    return () => {
      if (saveWeightsTimerRef.current) {
        clearTimeout(saveWeightsTimerRef.current);
        saveWeightsTimerRef.current = null;
      }
    };
  }, [exercisesData]);

  const {
    totalWorkingSetsCount,
    completedWorkingSetsCount,
    totalVolumeKg,
    completionPercentage
  } = computeWorkoutProgress(currentExercisesList, exercisesData);

  const handleFinishWorkout = () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    dismissKeyboard();
    setIsFinishing(true);
    setIsTimerRunning(false);
    flushSavedWeights(exercisesData);
    cancelRestEndNotification();
    endRestLiveActivity({ immediate: true });
    cancelStreakReminders();
    endStreakLiveActivity({ immediate: true });
    setRestTimerState(null);
    triggerHaptic([30, 80, 30]);
    requestNotificationPermissionAfterFirstWorkout().then((perm) => {
      if (perm === 'granted') {
        syncAppHydrationReminders({ fullName: user?.user_metadata?.full_name || '' }).catch(() => {});
      }
    }).catch(() => {});

    const runsForStreak = getRunsHistory();
    const activeSchedule = getLocalCustomPlan() || WEEKLY_SCHEDULE;
    const prevStreak = computeStreak(getCompletedDays(), activeSchedule, runsForStreak);
    markDayCompleted(currentWorkoutDayId);
    const nextStreak = computeStreak(getCompletedDays(), activeSchedule, runsForStreak);
    const info = getStreakMilestoneInfo(nextStreak, prevStreak);
    if (info.advanced && shouldShowStreakCelebration(nextStreak)) {
      setStreakInfo(info);
      markStreakCelebrated(nextStreak);
    }

    const activeIds = new Set(currentExercisesList.map((e) => e.id));
    const cleanedExercisesData = Object.fromEntries(
      Object.entries(exercisesData).filter(([exId, sets]) =>
        activeIds.has(exId) || (Array.isArray(sets) && sets.some((s) => s.completed || s.done))
      )
    );

    setSessionNewPRs(detectSessionPRs(currentExercisesList, cleanedExercisesData, pastHistory));
    setNextSession(nextSessionPreview(currentExercisesList, cleanedExercisesData, (ex) => progressionConfigFor(ex, localProfile)));
    setSessionForecast(postWorkoutForecast(pastHistory, currentExercisesList, cleanedExercisesData));

    const finalSeconds = computeElapsed();
    const computedMinutes = Math.max(1, Math.round(finalSeconds / 60));
    setFinalDurationMinutes(computedMinutes);
    const now = new Date();
    const workoutTitle = workout?.title || workout?.name || tr('workout:active.treinoConcluido');
    // Mesmo id local e na nuvem: o histórico hidratado do servidor faz merge sem duplicar
    const pendingSessionId = newSessionId();
    const workoutRecord = {
      id: `workout_${Date.now()}`,
      sessionId: pendingSessionId,
      timestamp: Date.now(),
      completedAt: now.toISOString(),
      date: now.toLocaleDateString(tr('common:localeTag'), { day: '2-digit', month: 'short' }),
      workoutDayId: currentWorkoutDayId,
      dayName: workout?.name || workout?.shortName || 'Treino',
      dayTitle: workoutTitle,
      title: workoutTitle,
      workoutTitle,
      durationMinutes: computedMinutes,
      durationSeconds: finalSeconds,
      totalSets: completedWorkingSetsCount,
      totalSetsCompleted: completedWorkingSetsCount,
      exerciseCount: currentExercisesList.length,
      totalVolumeKg,
      exercisesData: cleanedExercisesData,
      targetGroup: workout?.focus || 'Geral',
      assignedProgramId: workout?.assignedProgramId || null
    };
    // Só apaga o rascunho depois de o histórico ficar gravado: se o aparelho estiver sem espaço,
    // o treino continua recuperável em "Retomar" em vez de se perder.
    const savedLocally = addWorkoutToHistory(workoutRecord).length > 0;
    if (savedLocally) saveActiveDraft(null);
    else console.warn('Sem espaço para gravar o histórico; o rascunho do treino foi mantido.');

    const facts = buildWorkoutInsights(workoutRecord, pastHistory);
    setSessionFacts(facts);
    fetchCoachNarrative(facts, workout?.title || 'Treino', { ai: Boolean(isPro || isTrialActive) }).then((narrative) => {
      if (narrative) setCoachNarrative(narrative);
    }).catch(() => {});

    try {
      const unlocked = evaluateAndUnlockBadges('workout') || [];
      if (unlocked.length > 0) setNewlyUnlockedBadge(unlocked[0]);
    } catch (badgeErr) {
      console.warn('Erro ao avaliar conquistas no treino:', badgeErr);
    }

    setShowCelebration(true);
    const isAssigned = Boolean(workout?.assignedProgramId);
    if (isAssigned) setCheckin('assigned');
    else if (registerSessionAndCheckDue()) setCheckin('due');

    if (user?.id) {
      if (isAssigned) setCheckinSessionId(pendingSessionId);
      recordWorkoutCompletion({
        userId: user.id,
        workout: { ...workout, exercises: currentExercisesList },
        durationSeconds: finalSeconds,
        exercisesData: cleanedExercisesData,
        assignedProgramId: workout?.assignedProgramId || null,
        sessionId: pendingSessionId,
        persistLocally: false
      }).then((res) => {
        if (!res.synced && res.error) console.warn('Treino guardado só localmente:', res.error);
      });
    }

    pushWorkoutToConnectedWearables({
      name: workoutTitle,
      sportType: 'WeightTraining',
      startDateIso: new Date(Date.now() - finalSeconds * 1000).toISOString(),
      endDateIso: now.toISOString(),
      elapsedSeconds: finalSeconds,
      description: tr('workout:active.seriesKgAbFitness', { completedWorkingSetsCount: completedWorkingSetsCount, value: Math.round(totalVolumeKg) })
    }, user?.id).catch(() => {});
  };

  const handlePauseAndExit = () => {
    flushSavedWeights(exercisesData);
    const pausedAt = computeElapsed();
    saveActiveDraft({
      workoutDayId: currentWorkoutDayId,
      elapsedSeconds: pausedAt,
      timerBaseSeconds: pausedAt,
      timerRunningSince: null,
      exercisesData,
      homeSwaps,
      liveSwaps,
      addedExercises,
      focusedExerciseId,
      isFocusMode,
      isExpressMode,
      restTimerState,
      workoutSnapshot: workout || undefined /* treino base: trocas e exercícios acrescentados vêm de liveSwaps e addedExercises */
    });
    triggerHaptic(15);
    onBackToDashboard();
  };

  const restNextUp = useMemo(
    () => computeNextUpForRest(currentExercisesList, exercisesData, focusedExerciseId, prevIndex, pastWeights),
    [currentExercisesList, exercisesData, focusedExerciseId, prevIndex, pastWeights]
  );
  const nextSetInfo = restNextUp.nextSetInfo || undefined;
  const hasFatigueAlert = Boolean(fatigueWarning && !fatigueDismissed);
  const contextItemCount = (hasFatigueAlert ? 1 : 0) + (mesoParams ? 1 : 0) + (workout?.coachNotes ? 1 : 0) + (workout?.latestCoachReply?.coach_reply ? 1 : 0);

  const advancePostCelebration = () => {
    if (checkin === 'due') setCheckin('open');
    else if (checkin === 'assigned') setCheckin('open-assigned');
    else onBackToDashboard();
  };

  return (
    <div className="min-h-dvh bg-app text-zinc-100 pb-36">
      <WorkoutHeader
        workoutTitle={planText(workout?.title || workout?.name)}
        computeElapsed={computeElapsed}
        isTimerRunning={isTimerRunning}
        completionPercentage={completionPercentage}
        completedWorkingSetsCount={completedWorkingSetsCount}
        totalWorkingSetsCount={totalWorkingSetsCount}
        onOpenSessionMenu={() => setShowContextSheet(true)}
        sessionMenuDot={liveRoomCode ? 'live' : contextItemCount > 0 ? 'alert' : false}
        onPause={handlePauseAndExit}
        onFinish={handleFinishWorkout}
        isFinishing={isFinishing}
        restCompact={keyboard.open && !restForceExpanded ? restCompactState : null}
        onExpandRest={() => {
          dismissKeyboard();
          setRestForceExpanded(true);
        }}
      />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-3 pb-36 space-y-5">
        {showHealthNote && (
          <div role="note" className="flex items-center gap-2 -mt-1 -mr-2.5">
            <p className="flex-1 text-[13px] text-zinc-400 leading-snug">
              <Trans i18nKey="workout:active.primeiroTreinoComecaLeve" values={{ tr: tr('workout:active.avisoMedico') }} components={{ c0: <a href="/aviso-medico" className="underline underline-offset-2 text-zinc-200" /> }} />
            </p>
            <button
              type="button"
              onClick={() => setShowHealthNote(false)}
              aria-label={tr('workout:active.fecharAviso')}
              className="shrink-0 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-zinc-500 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
        {canUseRealtime && liveRoomCode && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setShowLiveBuddySheet(true);
                triggerHaptic(8);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-medium active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 stroke-[1.75]" />
              <span>{tr('workout:active.aoVivo', { value: Math.max(1, liveMembers.length) })}</span>
            </button>
          </div>
        )}

        <ExercisePillsBar
          exercises={currentExercisesList}
          exercisesData={exercisesData}
          focusedExerciseId={focusedExerciseId}
          isExpressMode={isExpressMode}
          isFocusMode={isFocusMode}
          onSelectExercise={setFocusedExerciseId}
          onAddExercise={() => setIsAddExerciseOpen(true)}
        />

        {currentExercisesList.length === 0 && (
          <div className="rounded-3xl bg-surface-2/60 border border-white/[0.08] p-8 text-center space-y-4">
            <span className="mx-auto w-12 h-12 rounded-full bg-white/[0.06] flex items-center justify-center text-white">
              <Dumbbell className="w-5 h-5" strokeWidth={1.85} />
            </span>
            <div className="space-y-1.5">
              <h2 className="font-heading text-xl font-bold text-white">{tr('workout:active.treinoLivrePronto')}</h2>
              <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                {tr('workout:active.adicionaOPrimeiroExercicio')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(12);
                setIsAddExerciseOpen(true);
              }}
              className="min-h-[48px] px-6 rounded-full bg-primary hover:bg-zinc-200 text-app text-xs font-semibold inline-flex items-center gap-2 active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.25]" />
              <span>{tr('workout:active.adicionarExercicio')}</span>
            </button>
          </div>
        )}

        {isFocusMode && activeExercise && (
          <div className="space-y-4">
            <FocusExerciseCard
              key={activeExercise.id}
              exercise={activeExercise}
              index={currentFocusedIndex}
              total={currentExercisesList.length}
              sets={exercisesData[activeExercise.id] || []}
              pastHistory={pastHistory}
              prevIndex={prevIndex}
              pastWeights={pastWeights}
              onOpenPlates={setPlateCalcWeight}
              onOpenGuide={setSelectedExerciseForModal}
              onOpenSwap={setSwappingExercise}
              onToggleHome={toggleHomeMode}
              onSetUpdate={handleSetUpdate}
              onRemoveSet={handleRemoveSet}
              onAddSet={handleAddSet}
              isExpressMode={isExpressMode}
              onToggleExpressMode={toggleExpressMode}
              onNextExercise={() => {
                if (currentFocusedIndex < currentExercisesList.length - 1) {
                  setFocusedExerciseId(currentExercisesList[currentFocusedIndex + 1].id);
                } else {
                  handleFinishWorkout();
                }
              }}
              progressionHint={progressionHints[activeExercise.id]}
              onApplyProgressionHint={(hint) => {
                (exercisesData[activeExercise.id] || []).forEach((_, idx) => {
                  handleSetUpdate(activeExercise.id, idx, { weight: hint.suggestedWeight, reps: hint.suggestedReps });
                });
              }}
              onFieldFocus={handleFieldFocus}
              onFieldBlur={handleFieldBlur}
            />
          </div>
        )}

        {!isFocusMode && (
          <ExerciseListView
            exercises={currentExercisesList}
            exercisesData={exercisesData}
            expandedId={focusedExerciseId}
            onToggle={setFocusedExerciseId}
            pastHistory={pastHistory}
            prevIndex={prevIndex}
            pastWeights={pastWeights}
            hasVideo={hasVerifiedExerciseVideo}
            onOpenGuide={setSelectedExerciseForModal}
            onOpenSwap={setSwappingExercise}
            onSetUpdate={handleSetUpdate}
            onRemoveSet={handleRemoveSet}
            onAddSet={handleAddSet}
            onFieldFocus={handleFieldFocus}
            onFieldBlur={handleFieldBlur}
          />
        )}

      </main>

      {!isFinishing && (
        <RestTimer
          initialTime={currentRestDefault}
          autoStartTrigger={restTimerTrigger}
          exerciseName={restNextUp.exerciseName || exerciseName(activeExercise?.name)}
          nextSetInfo={nextSetInfo}
          nextSetShort={restNextUp.nextSetShort}
          voiceCue={restNextUp.voice || null}
          coachVoice={canLiftingVoice}
          initialRestState={activeDraft?.restTimerState || null}
          onRestStateChange={setRestTimerState}
          compactInHeader={keyboard.open && !restForceExpanded}
          onCompactStateChange={setRestCompactState}
        />
      )}

      <AnimatePresence initial={false}>
        {keyboard.open && focusedFieldMeta && (
          <SetInputToolbar
            key={focusedFieldMeta.field}
            field={focusedFieldMeta.field}
            step={focusedFieldMeta.getStep?.() ?? focusedFieldMeta.step}
            isTimed={focusedFieldMeta.isTimed}
            bottomOffset={keyboard.bottomOffset}
            onAdjust={(delta) => focusedFieldMeta.adjust?.(delta)}
            onSwitchToReps={() => focusedFieldMeta.switchToReps?.()}
            onCompleteSet={() => {
              const completed = focusedFieldMeta.completeSet?.();
              if (completed !== false) {
                dismissKeyboard();
              }
            }}
            onDone={dismissKeyboard}
          />
        )}
      </AnimatePresence>

      {isAddExerciseOpen && (
        <div className="fixed inset-0 z-50 bg-app pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
          <div className="relative h-full w-full">
            <ExercisePickerOverlay
              createTempId={() => `ex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`}
              onAddExercise={handleAddLiveExercise}
              onClose={() => setIsAddExerciseOpen(false)}
            />
          </div>
        </div>
      )}

      {showContextSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowContextSheet(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={tr('workout:active.opcoesDaSessao')}
            className="bg-surface border-t sm:border border-white/[0.1] rounded-t-3xl sm:rounded-3xl w-full max-w-md max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] overflow-y-auto overscroll-contain p-5 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider block truncate">
                  {planText(workout?.title || workout?.name) || tr('workout:active.sessaoDeTreino')}
                </span>
                <h3 className="text-base font-bold text-white">{tr('workout:active.opcoesDaSessao')}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowContextSheet(false)}
                aria-label={tr('workout:active.fecharOpcoesDaSessao')}
                className="p-2 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
              </button>
            </div>

            {hasFatigueAlert && (
              <div className="p-3.5 rounded-2xl bg-surface-2/80 border-l-2 border-accent-hover flex items-center justify-between gap-3 text-xs">
                <p className="text-zinc-200 leading-relaxed">
                  <Trans i18nKey="workout:active.c0C0TreinaCom" values={{ tr: tr('workout:active.musculoEmRecuperacao') }} components={{ c0: <strong className="text-white font-semibold" /> }} />
                </p>
                <button
                  type="button"
                  onClick={() => setFatigueDismissed(true)}
                  className="min-h-[44px] min-w-[44px] text-[11px] font-semibold text-white bg-accent border border-accent-hover px-3.5 py-1.5 rounded-full shrink-0 cursor-pointer"
                >
                  {tr('workout:active.ok')}
                </button>
              </div>
            )}

            {mesoParams && (
              <div className="p-3.5 rounded-2xl bg-surface-2/60 border-l-2 border-accent-hover text-xs text-zinc-200 leading-relaxed">
                <strong className="text-white font-semibold">{tr('workout:active.mesociclo')}</strong> {mesoWeekLabel(mesoParams)}
              </div>
            )}

            {workout?.coachNotes && (
              <div className="p-3.5 rounded-2xl bg-surface-2/60 border-l-2 border-accent-hover text-xs text-zinc-200 leading-relaxed">
                <strong className="text-white font-semibold">
                  {tr('workout:active.instrucoesDe', { value: workout.trainerName || tr('workout:active.oTeuPt') })}
                </strong>{' '}
                {workout.coachNotes}
              </div>
            )}

            {workout?.latestCoachReply?.coach_reply && (
              <div className="p-3.5 rounded-2xl bg-surface-2/60 border-l-2 border-emerald-400/70 text-xs text-zinc-200 leading-relaxed">
                <strong className="text-white font-semibold">
                  {tr('workout:active.respostaDe', { value: workout.trainerName || tr('workout:active.oTeuPt') })}
                </strong>{' '}
                "{workout.latestCoachReply.coach_reply}"
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  setIsFocusMode(!isFocusMode);
                  setShowContextSheet(false);
                }}
                className="w-full px-4 py-3 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-white/[0.06] text-left flex items-center justify-between gap-3 text-sm font-medium text-white cursor-pointer active:scale-[0.98] transition-[background-color,transform] duration-150"
              >
                <span className="flex items-center gap-3">
                  <Layers className="w-4 h-4 text-zinc-300 stroke-[1.75] shrink-0" />
                  <span>{isFocusMode ? tr('workout:active.verListaCompleta') : tr('workout:active.voltarAoModoFoco')}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  toggleExpressMode();
                  setShowContextSheet(false);
                }}
                className={`w-full px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 text-sm font-medium cursor-pointer active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ${
                  isExpressMode
                    ? 'bg-accent/60 border-accent-hover text-white'
                    : 'bg-surface-2 hover:bg-surface-3 border-white/[0.06] text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Zap className="w-4 h-4 text-zinc-300 stroke-[1.75] shrink-0" />
                  <span>{tr('workout:active.modoExpress30m45s')}</span>
                </span>
                <span className="text-[11px] font-semibold text-zinc-300">
                  {isExpressMode ? tr('workout:active.ativo') : tr('workout:active.desativado')}
                </span>
              </button>

              {canUseRealtime && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    setShowContextSheet(false);
                    setShowLiveBuddySheet(true);
                  }}
                  className="w-full px-4 py-3 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-white/[0.06] text-left flex items-center justify-between gap-3 text-sm font-medium text-white cursor-pointer active:scale-[0.98] transition-[background-color,transform] duration-150"
                >
                  <span className="flex items-center gap-3">
                    <Users className="w-4 h-4 text-zinc-300 stroke-[1.75] shrink-0" />
                    <span>{liveRoomCode ? tr('workout:active.salaEmDuplaAo') : tr('workout:active.treinarEmDupla')}</span>
                  </span>
                  {liveRoomCode && (
                    <span className="text-[11px] font-semibold text-emerald-400 tabular-nums">
                      {tr('workout:active.ativoS', { value: Math.max(1, liveMembers.length) })}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  setShowContextSheet(false);
                  setIsAddExerciseOpen(true);
                }}
                className="w-full px-4 py-3 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-white/[0.06] text-left flex items-center gap-3 text-sm font-medium text-white cursor-pointer active:scale-[0.98] transition-[background-color,transform] duration-150"
              >
                <Plus className="w-4 h-4 text-zinc-300 stroke-[1.75] shrink-0" />
                <span>{tr('workout:active.adicionarExercicioASessao')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <LiveBuddySheet
        isOpen={showLiveBuddySheet}
        onClose={() => setShowLiveBuddySheet(false)}
        roomCode={liveRoomCode}
        members={liveMembers}
        events={liveEvents}
        canUseRealtime={canUseRealtime}
        onJoinRoom={handleJoinLiveRoom}
        onLeaveRoom={handleLeaveLiveRoom}
      />

      <PostWorkoutModals
        checkin={checkin}
        checkinSessionId={checkinSessionId}
        coachNarrative={coachNarrative}
        completedWorkingSetsCount={completedWorkingSetsCount}
        finalDurationMinutes={finalDurationMinutes}
        newlyUnlockedBadge={newlyUnlockedBadge}
        onClearBadge={() => {
          setNewlyUnlockedBadge(null);
          if (!streakInfo) advancePostCelebration();
        }}
        onClearStreak={() => {
          setStreakInfo(null);
          advancePostCelebration();
        }}
        onCloseCelebration={() => {
          setShowCelebration(false);
          if (!newlyUnlockedBadge && !streakInfo) advancePostCelebration();
        }}
        onCloseExerciseGuide={() => setSelectedExerciseForModal(null)}
        onClosePlates={() => setPlateCalcWeight(null)}
        onCloseSwap={() => setSwappingExercise(null)}
        onDoneCheckin={() => {
          setCheckin(null);
          onBackToDashboard();
        }}
        onSelectSubstitute={handleSwapExercise}
        pastWeights={pastWeights}
        plateCalcWeight={plateCalcWeight}
        prevIndex={prevIndex}
        selectedExerciseForModal={selectedExerciseForModal}
        sessionFacts={sessionFacts}
        sessionNewPRs={sessionNewPRs}
        sessionForecast={sessionForecast}
        sessionsLogged={(pastHistory?.length || 0) + 1}
        nextSession={nextSession}
        showCelebration={showCelebration}
        streakInfo={streakInfo}
        swapExcludeIds={currentExercisesList.map((e) => e.id)}
        swappingExercise={swappingExercise}
        totalVolumeKg={totalVolumeKg}
        workout={workout}
      />
    </div>
  );
}
