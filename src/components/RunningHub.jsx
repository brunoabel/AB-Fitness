import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useReducedMotion } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  DEFAULT_TRACKING_CONFIG,
  GpsKalmanFilter2D,
  advanceSplitState,
  calculateRollingPace,
  createSplitState,
  haversine,
  initSplitStateFromPoints,
  simplifyRoute
} from '../utils/runningService';
import { getLocalCustomPlan } from '../services/workoutService';
import {
  getRunsHistory,
  saveRunRecord,
  updateRunRecord,
  getActiveRunDraft,
  saveActiveRunDraft,
  saveActiveRunDraftSync,
  clearActiveRunDraft,
  getRunDraftFromIDB,
  getCompletedDays
} from '../utils/storage';
import { computeStreak } from '../utils/streak';
import { WEEKLY_SCHEDULE } from '../data/workouts';
import { getStreakMilestoneInfo, shouldShowStreakCelebration, markStreakCelebrated } from '../utils/streakMilestones';
import { sound, triggerHaptic } from '../utils/audio';
import {
  announceSplit,
  announceStart,
  announcePause,
  announceResume,
  announceFinish,
  unlockSpeechIOS,
  speakText
} from '../utils/speech';
import { syncRunToSupabase } from '../services/runningSyncService';
import {
  isNativeBackgroundLocationAvailable,
  stopNativeRunLocationWatch,
  clearNativeLocationBuffer
} from '../platform/nativeLocation.js';
import { pushWorkoutToConnectedWearables } from '../services/wearables/wearableManager';
import { evaluateAndUnlockBadges } from '../utils/badgeService';
import { useAuth } from '../context';
import { useWakeLock } from '../hooks/useWakeLock';
import useRunPreferences from '../hooks/useRunPreferences';
import useRunGpsWatch from '../hooks/useRunGpsWatch';
import useLiveShareUpdates from '../hooks/useLiveShareUpdates';
import { PERMISSION_EXPLAINED_KEY, readPaceRef } from './running/runPrefs';
import { computeTargetProgress } from '../utils/runGoals';
import { buildStepCue, isTimeGuided, longRunMilestoneCue, resolveGuidedStep } from '../utils/runSessions';
import { livePaceCue, paceTargetCue, paceZones, zoneForStep, zoneLine } from '../utils/paceRecalibration';
import { RACES } from '../utils/runPlan';
import { detectNewRecords } from '../utils/runRecords';
import { cancelStreakReminders } from '../platform/nativeNotifications.js';
import { endStreakLiveActivity } from '../platform/nativeLiveActivity.js';
import { selectGhostReference, evaluateGhostPacer } from '../utils/ghostPacer';
import {
  advancePointTelemetry,
  buildCompletedRunRecord,
  getGpsSignalBadge
} from '../utils/runSessionHelpers';
import RunHeader from './running/RunHeader';
import RunOverlays from './running/RunOverlays';
import RunLiveHud from './running/RunLiveHud';
import RunSummary from './running/RunSummary';
import RunHome from './running/RunHome';
import { tr } from '../i18n/tr.js';

export default function RunningHub({ isDark = true, onActiveChange }) {
  const { user, hasProAccess } = useAuth();
  const userId = user?.id;
  const reduceMotion = useReducedMotion();

  const {
    voiceEnabled,
    setVoiceEnabled,
    voiceEnabledRef,
    autoPauseEnabled,
    setAutoPauseEnabled,
    weeklyGoalKm,
    setWeeklyGoalKm,
    selectedTarget,
    setSelectedTarget,
    shareWithClub,
    setShareWithClub,
    racePlanConfig,
    setRacePlanConfig,
    runsHistory,
    reloadHistory,
    handleDeleteRun,
    totalKmsAccumulated
  } = useRunPreferences(userId);

  const [isAutoPaused, setIsAutoPaused] = useState(false);
  const [newlyUnlockedBadge, setNewlyUnlockedBadge] = useState(null);
  const [streakInfo, setStreakInfo] = useState(null);
  const targetReachedNotifiedRef = useRef(false);
  const guidedStepIndexRef = useRef(null);
  const longRunPrevKmRef = useRef(0);
  const lastPaceCueAtRef = useRef(-9999);
  const mpStartElapsedRef = useRef(null);

  const initialDraft = useMemo(() => getActiveRunDraft(), []);

  const [sessionStatus, setSessionStatus] = useState(() => (
    initialDraft && (initialDraft.sessionStatus === 'running' || initialDraft.sessionStatus === 'paused')
      ? 'paused'
      : 'idle'
  ));
  const sessionStatusRef = useRef(sessionStatus);
  useEffect(() => {
    sessionStatusRef.current = sessionStatus;
  }, [sessionStatus]);

  useWakeLock(sessionStatus === 'running' || sessionStatus === 'countdown');

  const [countdown, setCountdown] = useState(3);
  const [isSimulation, setIsSimulation] = useState(() => initialDraft?.isSimulation ?? false);
  const [simulationMode, setSimulationMode] = useState('normal');

  const [distanceKm, setDistanceKm] = useState(() => initialDraft?.distanceKm ?? 0);
  const [elapsedSeconds, setElapsedSeconds] = useState(() => initialDraft?.elapsedSeconds ?? 0);
  const [currentPaceSeconds, setCurrentPaceSeconds] = useState(0);
  const [avgPaceSeconds, setAvgPaceSeconds] = useState(() => initialDraft?.avgPaceSeconds ?? 0);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [calories, setCalories] = useState(() => initialDraft?.calories ?? 0);
  const [elevationGainM, setElevationGainM] = useState(() => initialDraft?.elevationGainM ?? 0);
  const [coordinates, setCoordinates] = useState(() => (Array.isArray(initialDraft?.coordinates) ? [...initialDraft.coordinates] : []));
  const [coordsVersion, setCoordsVersion] = useState(0);
  const [splits, setSplits] = useState(() => initialDraft?.splits ?? []);

  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [selectedRunForShare, setSelectedRunForShare] = useState(null);
  const [lastCompletedRun, setLastCompletedRun] = useState(null);

  const timerIntervalRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const lastCoordRef = useRef(null);
  const coordinatesRef = useRef(coordinates);
  // Localização ao vivo por segurança (grátis): posição a cada 30 s enquanto corre; o link fecha no fim
  useLiveShareUpdates({ sessionStatus: isSimulation ? 'idle' : sessionStatus, coordinates, distanceKm, elapsedSeconds });
  const distanceKmRef = useRef(initialDraft?.distanceKm ?? 0);
  const splitsRef = useRef(initialDraft?.splits ?? []);
  const splitStateRef = useRef(null);
  const elevationRef = useRef(initialDraft?.elevationGainM ?? 0);
  const lastAltitudeAnchorRef = useRef(null);
  const kalmanFilterRef = useRef(new GpsKalmanFilter2D(3.0));
  const lastValidMoveTimestampRef = useRef(0);
  const isAutoPausedRef = useRef(false);

  const startTimestampRef = useRef(null);
  const accumulatedPausedMsRef = useRef(0);
  const pauseStartedAtRef = useRef(null);
  const pausedIntervalsRef = useRef(Array.isArray(initialDraft?.pausedIntervals) ? initialDraft.pausedIntervals : []);
  const lowSpeedSinceRef = useRef(null);
  const latestDraftPayloadRef = useRef(null);
  const elapsedSecondsRef = useRef(initialDraft?.elapsedSeconds ?? 0);
  const currentPaceRef = useRef(0);
  const lastDraftSaveTimeRef = useRef(0);
  const justResumedRef = useRef(false);
  // App em segundo plano no iOS: os pontos podem chegar em atraso, por isso o temporizador não decide a auto-pausa
  // até o buffer nativo ser drenado (senão pausava a corrida no regresso por falta de pontos recentes)
  const gpsCatchUpRef = useRef(false);
  const timeGuidedRef = useRef(false);

  useEffect(() => {
    elapsedSecondsRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  const processAcceptedPoint = useCallback((rawPoint, gnssSpeedMs = null, meta = null) => {
    const now = rawPoint.timestamp || Date.now();
    const quiet = Boolean(meta?.quiet);

    // Pontos que chegaram em atraso: o GPS nativo só grava com movimento, por isso um intervalo maior que o atraso
    // da auto-pausa foi uma paragem. Fecha-a de forma retroativa, como o temporizador teria feito em direto.
    if (
      meta?.gapPause &&
      autoPauseEnabled &&
      !isSimulation &&
      !timeGuidedRef.current &&
      !isAutoPausedRef.current &&
      distanceKmRef.current >= 0.02 &&
      lastValidMoveTimestampRef.current > 0 &&
      now - lastValidMoveTimestampRef.current > DEFAULT_TRACKING_CONFIG.autoPauseDelayMs
    ) {
      isAutoPausedRef.current = true;
      pauseStartedAtRef.current = lastValidMoveTimestampRef.current + DEFAULT_TRACKING_CONFIG.autoPauseDelayMs;
    }
    let instSpeedMs = gnssSpeedMs !== null && gnssSpeedMs !== undefined && gnssSpeedMs >= 0 ? gnssSpeedMs : null;
    if (instSpeedMs === null && lastCoordRef.current && now > (lastCoordRef.current.timestamp || 0)) {
      const dtSec = (now - lastCoordRef.current.timestamp) / 1000;
      if (dtSec > 0) instSpeedMs = haversine(lastCoordRef.current, rawPoint) / dtSec;
    }

    if (autoPauseEnabled && !isSimulation && distanceKmRef.current >= 0.02 && instSpeedMs !== null) {
      if (instSpeedMs < DEFAULT_TRACKING_CONFIG.autoPauseSpeedMs) {
        if (!lowSpeedSinceRef.current) lowSpeedSinceRef.current = now;
        if (!isAutoPausedRef.current && now - lowSpeedSinceRef.current >= DEFAULT_TRACKING_CONFIG.autoPauseDelayMs) {
          isAutoPausedRef.current = true;
          setIsAutoPaused(true);
          pauseStartedAtRef.current = now;
          setSpeedKmh(0);
          setCurrentPaceSeconds(0);
          currentPaceRef.current = 0;
          return;
        }
        if (isAutoPausedRef.current) return;
      } else if (instSpeedMs >= DEFAULT_TRACKING_CONFIG.autoPauseSpeedMs + 0.3) {
        lowSpeedSinceRef.current = null;
        lastValidMoveTimestampRef.current = now;
      } else if (isAutoPausedRef.current) {
        // Histerese: em pausa, só retoma acima de limiar + 0,3 m/s (o jitter do GPS parado fica nesta faixa)
        return;
      }
    } else {
      lowSpeedSinceRef.current = null;
      lastValidMoveTimestampRef.current = now;
    }

    if (isAutoPausedRef.current) {
      if (pauseStartedAtRef.current) {
        pausedIntervalsRef.current = [...pausedIntervalsRef.current, { start: pauseStartedAtRef.current, end: now }];
        accumulatedPausedMsRef.current += Math.max(0, now - pauseStartedAtRef.current);
        pauseStartedAtRef.current = null;
      }
      isAutoPausedRef.current = false;
      setIsAutoPaused(false);
      kalmanFilterRef.current.Reset();
      const smoothedAnchor = kalmanFilterRef.current.process(rawPoint);
      const resumedPoint = { ...smoothedAnchor, segmentBreak: true };
      lastCoordRef.current = resumedPoint;
      coordinatesRef.current.push(resumedPoint);
      setCoordsVersion((v) => v + 1);
      return;
    }

    if (justResumedRef.current) {
      justResumedRef.current = false;
      const smoothedAnchor = kalmanFilterRef.current.process(rawPoint);
      const resumedPoint = { ...smoothedAnchor, segmentBreak: true };
      lastCoordRef.current = resumedPoint;
      coordinatesRef.current.push(resumedPoint);
      setCoordsVersion((v) => v + 1);
      return;
    }

    const smoothedPoint = kalmanFilterRef.current.process(rawPoint);
    const telemetry = advancePointTelemetry({
      smoothedPoint,
      prevPoint: lastCoordRef.current,
      distanceKm: distanceKmRef.current,
      elevationGainM: elevationRef.current,
      lastAltitudeAnchor: lastAltitudeAnchorRef.current
    });

    if (telemetry.nextDistanceKm !== distanceKmRef.current) {
      distanceKmRef.current = telemetry.nextDistanceKm;
      setDistanceKm(telemetry.nextDistanceKm);
      if (telemetry.nextCalories !== null) setCalories(telemetry.nextCalories);
      if (telemetry.nextElevationGainM !== elevationRef.current) {
        elevationRef.current = telemetry.nextElevationGainM;
        setElevationGainM(telemetry.nextElevationGainM);
      }
    }
    lastAltitudeAnchorRef.current = telemetry.nextAltitudeAnchor;

    const prevSplitPoint = coordinatesRef.current[coordinatesRef.current.length - 1] || lastCoordRef.current;
    lastCoordRef.current = smoothedPoint;
    coordinatesRef.current.push(smoothedPoint);
    setCoordsVersion((v) => v + 1);

    if (!splitStateRef.current) {
      splitStateRef.current = initSplitStateFromPoints(
        prevSplitPoint ? [prevSplitPoint] : [smoothedPoint],
        pausedIntervalsRef.current
      );
    }
    if (prevSplitPoint && advanceSplitState(splitStateRef.current, prevSplitPoint, smoothedPoint, pausedIntervalsRef.current)) {
      const updatedSplits = splitStateRef.current.splits.slice();
      const latestSplit = updatedSplits[updatedSplits.length - 1];
      const prevSplit = updatedSplits.length >= 2 ? updatedSplits[updatedSplits.length - 2] : null;
      splitsRef.current = updatedSplits;
      setSplits(updatedSplits);

      if (!quiet) {
        try { sound.playSuccess(); } catch {}
        try { triggerHaptic(25); } catch {}
      }
      if (!quiet && voiceEnabledRef.current && latestSplit) {
        try {
          announceSplit(
            latestSplit.km,
            latestSplit.durationSeconds,
            latestSplit.paceStr || latestSplit.pace,
            prevSplit?.durationSeconds || null
          );
        } catch {}
      }
    }

    const rollingPaceSec = calculateRollingPace({
      points: coordinatesRef.current.slice(-25),
      nowTimestamp: now,
      gnssSpeedMs,
      previousPaceSec: currentPaceRef.current
    });

    currentPaceRef.current = rollingPaceSec;
    setCurrentPaceSeconds(rollingPaceSec);

    if (gnssSpeedMs !== null && gnssSpeedMs !== undefined && gnssSpeedMs >= 0.45) {
      setSpeedKmh(Number((gnssSpeedMs * 3.6).toFixed(1)));
    } else if (rollingPaceSec > 0) {
      setSpeedKmh(Number((3600 / rollingPaceSec).toFixed(1)));
    } else {
      setSpeedKmh(0);
    }
  }, [voiceEnabledRef, autoPauseEnabled, isSimulation]);

  const {
    permissionState,
    gpsAccuracy,
    gpsError,
    gpsErrorCode,
    currentFix,
    setCurrentFix,
    isGpsWarmedUp,
    handlePrewarmGps,
    stopSensors,
    resetCounters,
    drainNativeGpsBacklog
  } = useRunGpsWatch({
    sessionStatus,
    isSimulation,
    simulationMode,
    lastCoordRef,
    coordinatesRef,
    kalmanFilterRef,
    setCoordinates,
    setCoordsVersion,
    setSpeedKmh,
    onAcceptedPoint: processAcceptedPoint
  });

  const computeCurrentElapsedSeconds = useCallback((now = Date.now()) => {
    if (!startTimestampRef.current) return elapsedSecondsRef.current;
    const ongoingPauseMs = pauseStartedAtRef.current ? Math.max(0, now - pauseStartedAtRef.current) : 0;
    return Math.floor(Math.max(0, now - startTimestampRef.current - accumulatedPausedMsRef.current - ongoingPauseMs) / 1000);
  }, []);

  const hydrateFromDraft = useCallback((draft) => {
    if (!draft || (draft.sessionStatus !== 'running' && draft.sessionStatus !== 'paused')) return;

    setSessionStatus('paused');
    setIsAutoPaused(false);
    isAutoPausedRef.current = false;

    const restoredDist = draft.distanceKm ?? 0;
    const restoredElapsed = draft.elapsedSeconds ?? 0;
    const restoredCoords = Array.isArray(draft.coordinates) ? [...draft.coordinates] : [];
    const restoredSplits = Array.isArray(draft.splits) ? draft.splits : [];
    const restoredElev = draft.elevationGainM ?? 0;

    setDistanceKm(restoredDist);
    distanceKmRef.current = restoredDist;
    setElapsedSeconds(restoredElapsed);
    elapsedSecondsRef.current = restoredElapsed;

    const now = Date.now();
    startTimestampRef.current = now - restoredElapsed * 1000;
    accumulatedPausedMsRef.current = 0;
    pauseStartedAtRef.current = now;
    pausedIntervalsRef.current = Array.isArray(draft.pausedIntervals) ? draft.pausedIntervals : [];
    lowSpeedSinceRef.current = null;

    setAvgPaceSeconds(draft.avgPaceSeconds ?? 0);
    setCalories(draft.calories ?? 0);
    setElevationGainM(restoredElev);
    elevationRef.current = restoredElev;
    setCoordinates(restoredCoords);
    coordinatesRef.current = restoredCoords;
    setCoordsVersion((v) => v + 1);
    splitStateRef.current = initSplitStateFromPoints(restoredCoords, pausedIntervalsRef.current);
    setSplits(restoredSplits);
    splitsRef.current = restoredSplits;
    setIsSimulation(draft.isSimulation ?? false);

    if (restoredCoords.length > 0) {
      const lastPt = restoredCoords[restoredCoords.length - 1];
      lastCoordRef.current = lastPt;
      lastAltitudeAnchorRef.current = lastPt.altitude || null;
      setCurrentFix(lastPt);
    }
    resetCounters(restoredCoords.length);
  }, [resetCounters, setCurrentFix]);

  /**
   * A webview recarregou a meio da corrida (o iOS matou-a em segundo plano): o GPS nativo continuou a gravar no
   * buffer. Repõe esses pontos depois do rascunho e conta o tempo até ao último deles; a corrida fica em pausa.
   */
  const recoverNativeGpsGap = useCallback(async (draft) => {
    if (!isNativeBackgroundLocationAvailable() || !draft || draft.isSimulation || draft.sessionStatus !== 'running') return;
    // Só enquanto a corrida restaurada está parada à espera do atleta (o IndexedDB pode chegar antes do render)
    const userMovedOn = () => ['running', 'countdown', 'completed'].includes(sessionStatusRef.current);
    if (userMovedOn()) return;
    await stopNativeRunLocationWatch();
    const coords = coordinatesRef.current;
    const since = coords.length ? Number(coords[coords.length - 1].timestamp) || 0 : 0;
    const savedAt = Number(draft.timestamp) || Date.now();
    const restoredElapsed = draft.elapsedSeconds ?? 0;

    const fed = await drainNativeGpsBacklog({
      since,
      meta: { quiet: true, gapPause: true },
      beforeFeed: () => {
        if (userMovedOn()) return false;
        startTimestampRef.current = savedAt - restoredElapsed * 1000;
        accumulatedPausedMsRef.current = 0;
        pauseStartedAtRef.current = null;
        lowSpeedSinceRef.current = null;
        // O tempo até ao rascunho já está em restoredElapsed: as paragens só contam a partir daí
        lastValidMoveTimestampRef.current = Math.max(since, savedAt);
        return true;
      }
    });
    if (!fed) return;

    const lastPt = coordinatesRef.current[coordinatesRef.current.length - 1];
    const pauseAt = isAutoPausedRef.current && pauseStartedAtRef.current
      ? pauseStartedAtRef.current
      : Math.max(Number(lastPt?.timestamp) || 0, savedAt);
    isAutoPausedRef.current = false;
    setIsAutoPaused(false);
    pauseStartedAtRef.current = pauseAt;
    const elapsed = computeCurrentElapsedSeconds();
    elapsedSecondsRef.current = elapsed;
    setElapsedSeconds(elapsed);
    setCoordsVersion((v) => v + 1);
  }, [drainNativeGpsBacklog, computeCurrentElapsedSeconds]);

  useEffect(() => {
    const isLive = (d) => Boolean(d && (d.sessionStatus === 'running' || d.sessionStatus === 'paused'));
    // Cópia síncrona (gravada ao ir para segundo plano) já restaurada de imediato; o IndexedDB pode ter uma mais recente
    const local = isLive(initialDraft) ? initialDraft : null;
    if (local) queueMicrotask(() => hydrateFromDraft(local));

    getRunDraftFromIDB().then((draft) => {
      let chosen = local;
      if (isLive(draft)) {
        if (local) {
          if ((draft.timestamp || 0) > (local.timestamp || 0) && sessionStatusRef.current === 'paused') {
            hydrateFromDraft(draft);
            chosen = draft;
          }
        } else if (sessionStatusRef.current === 'idle') {
          // A leitura do IndexedDB é assíncrona: se entretanto o atleta já começou uma corrida nova, não a substituir
          hydrateFromDraft(draft);
          chosen = draft;
        }
      }
      if (chosen) recoverNativeGpsGap(chosen);
    }).catch(() => {
      if (local) recoverNativeGpsGap(local);
    });
  }, [initialDraft, hydrateFromDraft, recoverNativeGpsGap]);

  useEffect(() => {
    return () => {
      // Ao desmontar com corrida em curso grava o estado mais recente (as gravações periódicas são de 5 em 5 s)
      if (latestDraftPayloadRef.current) {
        const now = Date.now();
        const liveElapsed = computeCurrentElapsedSeconds(now);
        const dist = distanceKmRef.current;
        const liveAvg = dist > 0.03 && liveElapsed > 0
          ? Math.round(liveElapsed / dist)
          : latestDraftPayloadRef.current.avgPaceSeconds;
        saveActiveRunDraft({
          ...latestDraftPayloadRef.current,
          elapsedSeconds: liveElapsed,
          avgPaceSeconds: liveAvg,
          timestamp: now
        });
      }
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      stopSensors();
    };
  }, [stopSensors, computeCurrentElapsedSeconds]);

  // Avisa a App de que há corrida em curso: ela mantém este ecrã montado (escondido) noutros separadores,
  // para o GPS e o cronómetro não pararem quando o atleta muda de separador.
  useEffect(() => {
    onActiveChange?.(sessionStatus === 'countdown' || sessionStatus === 'running' || sessionStatus === 'paused');
  }, [sessionStatus, onActiveChange]);

  useEffect(() => {
    if (sessionStatus !== 'running' || targetReachedNotifiedRef.current) return;
    const prog = computeTargetProgress(selectedTarget, distanceKm, elapsedSeconds);
    if (prog?.reached) {
      targetReachedNotifiedRef.current = true;
      try { triggerHaptic([20, 40, 20]); } catch {}
      try { sound.playVictory(); } catch {}
    }
  }, [sessionStatus, selectedTarget, distanceKm, elapsedSeconds]);

  // Sessão guiada por tempo: anuncia cada passo (aquecimento, séries, recuperação, volta à calma)
  const guidedStep = useMemo(
    () => (isTimeGuided(selectedTarget) ? resolveGuidedStep(selectedTarget, elapsedSeconds) : null),
    [selectedTarget, elapsedSeconds]
  );

  // Ritmos-alvo (PRO): zonas pelo melhor 5/10 km recente ou pelo tempo de referência; recalculadas ao mudar de estado
  const liveZones = useMemo(
    () => (hasProAccess ? paceZones(runsHistory, { manual: readPaceRef() }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hasProAccess, runsHistory, sessionStatus]
  );
  const planRaceKm = racePlanConfig ? RACES[racePlanConfig.raceId]?.km || null : null;

  useEffect(() => {
    if (sessionStatus !== 'running' || !guidedStep) return;
    if (guidedStepIndexRef.current === guidedStep.index) return;
    // O primeiro passo espera a saudação de arranque terminar (a fala nova cortaria a anterior)
    if (guidedStepIndexRef.current === null && guidedStep.index === 0 && elapsedSeconds < 4) return;
    const isFirst = guidedStepIndexRef.current === null;
    guidedStepIndexRef.current = guidedStep.index;
    if (!isFirst) {
      try { triggerHaptic(['hard', 'run'].includes(guidedStep.step?.kind) ? [30, 60, 30] : 25); } catch {}
      try { sound.playSuccess(); } catch {}
    }
    if (voiceEnabledRef.current) {
      // PRO: o ritmo-alvo do passo vem logo a seguir à fala do passo
      const target = paceTargetCue(zoneForStep(guidedStep.step, liveZones, planRaceKm));
      try { speakText(target ? `${buildStepCue(guidedStep.step)} ${target}` : buildStepCue(guidedStep.step)); } catch {}
    }
  }, [sessionStatus, guidedStep, elapsedSeconds, voiceEnabledRef, liveZones, planRaceKm]);

  useEffect(() => {
    if (sessionStatus !== 'running' || selectedTarget?.guided !== 'long_run') return;
    const prevKm = longRunPrevKmRef.current;
    const cue = longRunMilestoneCue(selectedTarget, prevKm, distanceKm);
    longRunPrevKmRef.current = distanceKm;
    const mpStartKm = selectedTarget.mp ? selectedTarget.value - selectedTarget.mp : null;
    const enteringMp = mpStartKm !== null && prevKm < mpStartKm && distanceKm >= mpStartKm;
    if (enteringMp) mpStartElapsedRef.current = elapsedSeconds;
    if (cue && voiceEnabledRef.current) {
      const target = enteringMp ? paceTargetCue(zoneForStep({ kind: 'race_pace' }, liveZones, planRaceKm)) : '';
      try { speakText(target ? `${cue} ${target}` : cue); } catch {}
    }
  }, [sessionStatus, selectedTarget, distanceKm, elapsedSeconds, voiceEnabledRef, liveZones, planRaceKm]);

  // PRO: passo atual com a sua zona de ritmo (sessões por tempo e longão, com o final no ritmo de prova)
  const paceStep = useMemo(() => {
    if (!liveZones) return null;
    if (guidedStep && !guidedStep.done) {
      return { step: guidedStep.step, secondsInStep: (guidedStep.step.seconds || 0) - guidedStep.remainingSec };
    }
    if (selectedTarget?.guided !== 'long_run') return null;
    const mp = Number(selectedTarget.mp) || 0;
    const inMp = mp > 0 && distanceKm >= selectedTarget.value - mp;
    return { step: { kind: inMp ? 'race_pace' : 'long' }, secondsInStep: inMp ? elapsedSeconds - (mpStartElapsedRef.current ?? elapsedSeconds) : elapsedSeconds };
  }, [liveZones, guidedStep, selectedTarget, distanceKm, elapsedSeconds]);
  const paceZone = paceStep ? zoneForStep(paceStep.step, liveZones, planRaceKm) : null;

  // Aviso de ritmo fora da zona, depois de estabilizar no passo e no máximo a cada 90 s
  useEffect(() => {
    if (sessionStatus !== 'running' || isAutoPaused || !paceStep || !paceZone) return;
    const cue = livePaceCue({
      step: paceStep.step,
      zone: paceZone,
      paceSec: currentPaceRef.current,
      secondsInStep: paceStep.secondsInStep,
      secondsSinceLastCue: elapsedSeconds - lastPaceCueAtRef.current
    });
    if (!cue) return;
    lastPaceCueAtRef.current = elapsedSeconds;
    if (voiceEnabledRef.current) {
      try { speakText(cue); } catch {}
    }
  }, [sessionStatus, isAutoPaused, paceStep, paceZone, elapsedSeconds, voiceEnabledRef]);

  useEffect(() => {
    timeGuidedRef.current = isTimeGuided(selectedTarget);
  }, [selectedTarget]);

  const syncElapsedTime = useCallback(() => {
    if (sessionStatus !== 'running' || isAutoPausedRef.current) return;
    if (!startTimestampRef.current) {
      startTimestampRef.current = Date.now() - elapsedSecondsRef.current * 1000;
    }
    const now = Date.now();
    const effectiveMs = Math.max(0, now - startTimestampRef.current - accumulatedPausedMsRef.current);
    const nextSec = Math.floor(effectiveMs / 1000);
    setElapsedSeconds(nextSec);
    elapsedSecondsRef.current = nextSec;

    if (
      autoPauseEnabled &&
      !isSimulation &&
      // Nos tiros o atleta pode parar a recuperar: o relógio da sessão guiada não pode congelar
      !isTimeGuided(selectedTarget) &&
      !gpsCatchUpRef.current &&
      distanceKmRef.current >= 0.02 &&
      now - lastValidMoveTimestampRef.current > DEFAULT_TRACKING_CONFIG.autoPauseDelayMs
    ) {
      isAutoPausedRef.current = true;
      setIsAutoPaused(true);
      // A paragem começou no fim do atraso da auto-pausa, não agora (no regresso de segundo plano a diferença conta)
      pauseStartedAtRef.current = lastValidMoveTimestampRef.current > 0
        ? Math.min(now, lastValidMoveTimestampRef.current + DEFAULT_TRACKING_CONFIG.autoPauseDelayMs)
        : now;
      const pausedElapsed = computeCurrentElapsedSeconds(now);
      setElapsedSeconds(pausedElapsed);
      elapsedSecondsRef.current = pausedElapsed;
      setSpeedKmh(0);
      setCurrentPaceSeconds(0);
      currentPaceRef.current = 0;
    }
  }, [sessionStatus, autoPauseEnabled, isSimulation, selectedTarget, computeCurrentElapsedSeconds]);

  useEffect(() => {
    if (sessionStatus === 'running') {
      if (!startTimestampRef.current) {
        startTimestampRef.current = Date.now() - elapsedSecondsRef.current * 1000;
      }
      if (pauseStartedAtRef.current && !isAutoPausedRef.current) {
        const now = Date.now();
        pausedIntervalsRef.current = [...pausedIntervalsRef.current, { start: pauseStartedAtRef.current, end: now }];
        accumulatedPausedMsRef.current += Math.max(0, now - pauseStartedAtRef.current);
        pauseStartedAtRef.current = null;
      }
      timerIntervalRef.current = setInterval(syncElapsedTime, 1000);
    } else if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
    };
  }, [sessionStatus, syncElapsedTime]);

  useEffect(() => {
    const nativeGps = isNativeBackgroundLocationAvailable() && !isSimulation;
    gpsCatchUpRef.current = nativeGps && sessionStatus === 'running' && document.visibilityState === 'hidden';
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') {
        if (nativeGps && sessionStatus === 'running') gpsCatchUpRef.current = true;
        return;
      }
      if (sessionStatus !== 'running') return;
      if (!nativeGps || !gpsCatchUpRef.current) {
        syncElapsedTime();
        return;
      }
      // Primeiro os pontos que o iOS guardou com a webview parada, depois o relógio e a auto-pausa
      drainNativeGpsBacklog()
        .catch(() => 0)
        .finally(() => {
          gpsCatchUpRef.current = false;
          syncElapsedTime();
        });
    };
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [sessionStatus, syncElapsedTime, isSimulation, drainNativeGpsBacklog]);

  const livePaceSeconds = distanceKm > 0.03 && elapsedSeconds > 0 ? Math.round(elapsedSeconds / distanceKm) : avgPaceSeconds;

  const ghostReference = useMemo(
    () => selectGhostReference(runsHistory, selectedTarget),
    [runsHistory, selectedTarget]
  );

  const ghostStatus = useMemo(() => {
    if (sessionStatus !== 'running' && sessionStatus !== 'paused') return null;
    return evaluateGhostPacer({ distanceKm, elapsedSeconds, ghostRun: ghostReference });
  }, [sessionStatus, distanceKm, elapsedSeconds, ghostReference]);

  useEffect(() => {
    if (sessionStatus === 'running' || sessionStatus === 'paused') {
      const now = Date.now();
      const liveElapsed = computeCurrentElapsedSeconds(now);
      const liveAvgPace = distanceKm > 0.03 && liveElapsed > 0 ? Math.round(liveElapsed / distanceKm) : livePaceSeconds;
      const payload = {
        sessionStatus,
        distanceKm,
        elapsedSeconds: liveElapsed,
        avgPaceSeconds: liveAvgPace,
        calories,
        elevationGainM,
        coordinates,
        splits,
        pausedIntervals: pausedIntervalsRef.current,
        isSimulation,
        timestamp: now
      };
      latestDraftPayloadRef.current = payload;
      const isStateTransition = sessionStatus === 'paused' || coordinates.length <= 2;
      if (isStateTransition || now - lastDraftSaveTimeRef.current >= 5000) {
        lastDraftSaveTimeRef.current = now;
        saveActiveRunDraft(payload);
      }
    } else {
      latestDraftPayloadRef.current = null;
    }
  }, [sessionStatus, distanceKm, elapsedSeconds, livePaceSeconds, calories, elevationGainM, coordinates, coordsVersion, splits, isSimulation, computeCurrentElapsedSeconds]);

  useEffect(() => {
    const flushRunDraft = () => {
      if (latestDraftPayloadRef.current) {
        const now = Date.now();
        const liveElapsed = computeCurrentElapsedSeconds(now);
        const dist = distanceKmRef.current;
        const liveAvg = dist > 0.03 && liveElapsed > 0
          ? Math.round(liveElapsed / dist)
          : latestDraftPayloadRef.current.avgPaceSeconds;
        const payload = {
          ...latestDraftPayloadRef.current,
          elapsedSeconds: liveElapsed,
          avgPaceSeconds: liveAvg,
          timestamp: now
        };
        saveActiveRunDraft(payload);
        saveActiveRunDraftSync(payload);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushRunDraft();
    };
    window.addEventListener('pagehide', flushRunDraft);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushRunDraft);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [computeCurrentElapsedSeconds]);

  const resetMetricsState = useCallback(() => {
    targetReachedNotifiedRef.current = false;
    guidedStepIndexRef.current = null;
    longRunPrevKmRef.current = 0;
    lastPaceCueAtRef.current = -9999;
    mpStartElapsedRef.current = null;
    setDistanceKm(0);
    distanceKmRef.current = 0;
    setElapsedSeconds(0);
    elapsedSecondsRef.current = 0;
    setCurrentPaceSeconds(0);
    currentPaceRef.current = 0;
    setAvgPaceSeconds(0);
    setSpeedKmh(0);
    setCalories(0);
    setElevationGainM(0);
    elevationRef.current = 0;
    lastAltitudeAnchorRef.current = null;
    const emptyCoords = [];
    setCoordinates(emptyCoords);
    coordinatesRef.current = emptyCoords;
    setCoordsVersion(0);
    splitStateRef.current = createSplitState();
    setSplits([]);
    splitsRef.current = [];
    lastCoordRef.current = null;
    kalmanFilterRef.current.Reset();
    resetCounters(0);
    justResumedRef.current = false;
    isAutoPausedRef.current = false;
    setIsAutoPaused(false);
    startTimestampRef.current = null;
    accumulatedPausedMsRef.current = 0;
    pauseStartedAtRef.current = null;
    pausedIntervalsRef.current = [];
    lowSpeedSinceRef.current = null;
    latestDraftPayloadRef.current = null;
  }, [resetCounters]);

  const handleStartCountdown = useCallback(() => {
    setShowPermissionModal(false);
    try {
      localStorage.setItem(PERMISSION_EXPLAINED_KEY, 'true');
    } catch {}
    clearActiveRunDraft();
    resetMetricsState();

    setSessionStatus('countdown');
    setCountdown(3);
    try { unlockSpeechIOS(); } catch {}
    try { sound.playTap(); } catch {}
    try { triggerHaptic(15); } catch {}

    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    let count = 3;
    countdownIntervalRef.current = setInterval(() => {
      count -= 1;
      if (count > 0) {
        setCountdown(count);
        try { sound.playTap(); } catch {}
        try { triggerHaptic(15); } catch {}
      } else {
        if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
        startTimestampRef.current = Date.now();
        lastValidMoveTimestampRef.current = Date.now();
        setSessionStatus('running');
        try { sound.playStart(); } catch {}
        try { triggerHaptic(40); } catch {}
        if (voiceEnabledRef.current) {
          try { announceStart(); } catch {}
        }
      }
    }, 1000);
  }, [resetMetricsState, voiceEnabledRef]);

  const handleRequestStartRun = useCallback(() => {
    if (!isSimulation && permissionState === 'prompt') {
      let alreadyExplained = false;
      try {
        alreadyExplained = localStorage.getItem(PERMISSION_EXPLAINED_KEY) === 'true';
      } catch {}
      if (!alreadyExplained) {
        setShowPermissionModal(true);
        return;
      }
    }
    handleStartCountdown();
  }, [isSimulation, permissionState, handleStartCountdown]);

  const handleSkipCountdown = useCallback(() => {
    try { unlockSpeechIOS(); } catch {}
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    startTimestampRef.current = Date.now();
    lastValidMoveTimestampRef.current = Date.now();
    setSessionStatus('running');
    try { sound.playStart(); } catch {}
    try { triggerHaptic(40); } catch {}
    if (voiceEnabledRef.current) {
      try { announceStart(); } catch {}
    }
  }, [voiceEnabledRef]);

  const handlePause = useCallback(() => {
    // Já em auto-pausa: a pausa começou nessa altura; reescrever o início perdia esse intervalo e o tempo saltava
    if (!(isAutoPausedRef.current && pauseStartedAtRef.current)) {
      pauseStartedAtRef.current = Date.now();
    }
    isAutoPausedRef.current = false;
    setIsAutoPaused(false);
    setSessionStatus('paused');
    setSpeedKmh(0);
    setCurrentPaceSeconds(0);
    currentPaceRef.current = 0;
    try { sound.playTap(); } catch {}
    try { triggerHaptic(15); } catch {}
    if (voiceEnabledRef.current) {
      try { announcePause(); } catch {}
    }
  }, [voiceEnabledRef]);

  const handleResume = useCallback(() => {
    if (pauseStartedAtRef.current) {
      const now = Date.now();
      pausedIntervalsRef.current = [...pausedIntervalsRef.current, { start: pauseStartedAtRef.current, end: now }];
      accumulatedPausedMsRef.current += Math.max(0, now - pauseStartedAtRef.current);
      pauseStartedAtRef.current = null;
    }
    lowSpeedSinceRef.current = null;
    lastValidMoveTimestampRef.current = Date.now();
    isAutoPausedRef.current = false;
    setIsAutoPaused(false);
    kalmanFilterRef.current.Reset();
    justResumedRef.current = true;
    setSessionStatus('running');
    try { sound.playTap(); } catch {}
    try { triggerHaptic(15); } catch {}
    if (voiceEnabledRef.current) {
      try { announceResume(); } catch {}
    }
  }, [voiceEnabledRef]);

  const handleFinishRun = useCallback(() => {
    try { triggerHaptic(50); } catch {}
    try { sound.playVictory(); } catch {}

    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    stopSensors();

    if (!reduceMotion) {
      try {
        confetti({ particleCount: 50, spread: 70, origin: { y: 0.6 }, ticks: 110, colors: ['#ffffff', '#c9d3e6'], disableForReducedMotion: true });
      } catch {}
    }

    const finalDistance = Number(distanceKmRef.current.toFixed(2));
    const finalSeconds = computeCurrentElapsedSeconds();
    const finalLivePaceSeconds = finalDistance > 0.03 && finalSeconds > 0
      ? Math.round(finalSeconds / finalDistance)
      : livePaceSeconds;

    const targetId = selectedTarget?.id;
    const runRecord = buildCompletedRunRecord({
      finalDistance,
      finalSeconds,
      livePaceSeconds: finalLivePaceSeconds,
      calories,
      elevationGainM: elevationRef.current,
      splits: splitsRef.current,
      coordinates: simplifyRoute(coordinatesRef.current, 600, 2.0),
      targetId,
      isSimulation,
      isShared: shareWithClub && Boolean(userId && userId !== 'guest-local-user')
    });

    if (voiceEnabledRef.current) {
      // Recordes calculados antes de gravar: o histórico ainda não tem esta corrida
      const records = detectNewRecords(runRecord, getRunsHistory()).filter((r) => r.previousSeconds !== null);
      const recordCue = records.length > 0
        ? tr('running:hub.novoRecorde', { list: records.map((r) => r.label).join(', ') })
        : '';
      try { announceFinish(finalDistance, finalSeconds, recordCue); } catch {}
    }

    const completedDaysForStreak = getCompletedDays();
    const activeSchedule = getLocalCustomPlan() || WEEKLY_SCHEDULE;
    const prevStreak = computeStreak(completedDaysForStreak, activeSchedule, getRunsHistory());

    // O rascunho só sai depois de a corrida ficar gravada: sem espaço no aparelho, continua recuperável
    const savedRun = saveRunRecord(runRecord).length > 0;
    latestDraftPayloadRef.current = null;
    if (savedRun) {
      clearActiveRunDraft();
      clearNativeLocationBuffer();
    } else console.warn('Sem espaço para gravar a corrida; o rascunho foi mantido.');
    reloadHistory();
    cancelStreakReminders();
    endStreakLiveActivity({ immediate: true });

    const nextStreak = computeStreak(completedDaysForStreak, activeSchedule, getRunsHistory());
    const streakInfoResult = getStreakMilestoneInfo(nextStreak, prevStreak);
    if (streakInfoResult.advanced && shouldShowStreakCelebration(nextStreak)) {
      setStreakInfo(streakInfoResult);
      markStreakCelebrated(nextStreak);
    }

    if (userId && userId !== 'guest-local-user') {
      syncRunToSupabase(runRecord, userId).catch((err) => {
        console.warn('Erro ao guardar corrida na nuvem:', err);
      });
    }

    if (!isSimulation && finalDistance >= 0.2) {
      pushWorkoutToConnectedWearables({
        name: tr('running:hub.corridaAbFitnessKm', { value: finalDistance.toFixed(2) }),
        sportType: 'Run',
        // Início e fim reais da corrida (com pausas pelo meio), não "agora menos o tempo em movimento"
        startDateIso: new Date(startTimestampRef.current || Date.now() - finalSeconds * 1000).toISOString(),
        endDateIso: new Date().toISOString(),
        elapsedSeconds: finalSeconds,
        distanceMeters: Math.round(finalDistance * 1000),
        description: tr('running:hub.paceMedioMAb', { avgPace: runRecord.avgPace, value: Math.round(elevationRef.current) })
      }, userId).catch(() => {});
    }

    try {
      const unlocked = evaluateAndUnlockBadges('run');
      if (unlocked && unlocked.length > 0) setNewlyUnlockedBadge(unlocked[0]);
    } catch (badgeErr) {
      console.warn('Erro ao avaliar conquistas:', badgeErr);
    }

    setLastCompletedRun(runRecord);
    setSelectedRunForShare(runRecord);
    setSessionStatus('completed');
  }, [calories, computeCurrentElapsedSeconds, isSimulation, livePaceSeconds, reduceMotion, reloadHistory, selectedTarget, shareWithClub, stopSensors, userId, voiceEnabledRef]);

  const handleToggleRunShare = useCallback((next) => {
    if (!lastCompletedRun || lastCompletedRun.isSimulation || !userId || userId === 'guest-local-user') return;
    const updated = updateRunRecord(lastCompletedRun.id, { isShared: next }) || { ...lastCompletedRun, isShared: next };
    setLastCompletedRun(updated);
    setShareWithClub(next);
    reloadHistory();
    syncRunToSupabase(updated, userId).catch(() => {});
  }, [lastCompletedRun, reloadHistory, setShareWithClub, userId]);

  const handleResetSession = useCallback(() => {
    clearActiveRunDraft();
    clearNativeLocationBuffer();
    setSessionStatus('idle');
    setLastCompletedRun(null);
    resetMetricsState();
  }, [resetMetricsState]);

  const signalBadge = useMemo(
    () => getGpsSignalBadge({ isSimulation, gpsErrorCode, permissionState, gpsAccuracy }),
    [isSimulation, gpsErrorCode, permissionState, gpsAccuracy]
  );

  return (
    <div className="max-w-5xl xl:max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-6 animate-fadeIn">
      <RunHeader
        {...{
          gpsAccuracy,
          gpsErrorCode,
          handlePrewarmGps,
          isGpsWarmedUp,
          isSimulation,
          permissionState,
          sessionStatus,
          setVoiceEnabled,
          voiceEnabled
        }}
      />

      <RunLiveHud
        {...{
          isDark,
          autoPauseEnabled,
          avgPaceSeconds: livePaceSeconds,
          calories,
          coordinates,
          coordsVersion,
          currentFix,
          currentPaceSeconds,
          distanceKm,
          elapsedSeconds,
          elevationGainM,
          ghostStatus,
          guidedStep,
          paceZoneText: zoneLine(paceZone),
          gpsError,
          gpsErrorCode,
          handleFinishRun,
          handlePause,
          handleResetSession,
          handleResume,
          isAutoPaused,
          isAutoPausedRef,
          isSimulation,
          livePaceSeconds,
          selectedTarget,
          sessionStatus,
          setAutoPauseEnabled,
          setVoiceEnabled,
          signalBadge,
          speedKmh,
          splits,
          voiceEnabled
        }}
      />
      <RunSummary
        {...{
          isDark,
          handleResetSession,
          lastCompletedRun,
          canShareWithClub: Boolean(userId && userId !== 'guest-local-user'),
          onToggleShare: handleToggleRunShare,
          runsHistory,
          sessionStatus,
          setSelectedRunForShare
        }}
      />
      <RunHome
        {...{
          racePlanConfig,
          setRacePlanConfig,
          gpsError,
          handleDeleteRun,
          handleRequestStartRun,
          isSimulation,
          permissionState,
          runsHistory,
          selectedTarget,
          sessionStatus,
          setIsSimulation,
          setSelectedRunForShare,
          setSelectedTarget,
          setSimulationMode,
          setWeeklyGoalKm,
          simulationMode,
          totalKmsAccumulated,
          weeklyGoalKm
        }}
      />

      <RunOverlays
        countdown={countdown}
        handleSkipCountdown={handleSkipCountdown}
        handleStartCountdown={handleStartCountdown}
        newlyUnlockedBadge={newlyUnlockedBadge}
        onClearBadge={() => setNewlyUnlockedBadge(null)}
        onClearShare={() => setSelectedRunForShare(null)}
        onClearStreak={() => setStreakInfo(null)}
        selectedRunForShare={selectedRunForShare}
        sessionStatus={sessionStatus}
        setShowPermissionModal={setShowPermissionModal}
        showPermissionModal={showPermissionModal}
        streakInfo={streakInfo}
      />
    </div>
  );
}
