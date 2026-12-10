import React, { useEffect, useRef, useState } from 'react';
import { Trans } from 'react-i18next';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Dumbbell,
  Minus,
  MoreHorizontal,
  Play,
  Plus,
  Shuffle,
  Square,
  Trash2,
  Trophy,
  X,
  Zap
} from 'lucide-react';
import ExerciseVideoPlayer from '../video/ExerciseVideoPlayer';
import { workingSetLabels } from './ExerciseListView';
import RirPicker, { rirFromSet, rpeFromRir } from './RirPicker';
import {
  SET_TYPES,
  SET_TYPE_ORDER,
  allowsAdditionalWeight,
  e1RM,
  effectiveLoadStep,
  equipmentStepFor,
  formatDurationSeconds,
  getBestHistorical1RM,
  getBestHistoricalDuration,
  getDefaultDurationSeconds,
  isTimedExercise,
  parseRepTarget,
  reduceToEquipment
} from '../../utils/strengthMetrics';
import { getHomeAlternative } from '../../data/exerciseMedia';
import { triggerHaptic } from '../../utils/audio';
import { getLocalFitnessProfile } from '../../services/fitnessProfileService';
import { isBeginnerProfile } from '../onboarding/profileSchema';

import { displayLabel } from '../../utils/displayLabel.js';
import { useOverlay } from '../../hooks/useOverlay';
import { tr, decimalMark } from '../../i18n/tr.js';
import { exerciseName, planText } from '../../i18n/exerciseNames.js';
const HUMAN_HINT_LABEL = {
  OVERLOAD: tr('workout:focus.metaDeHojeSubir'),
  REP_BUMP: tr('workout:focus.metaDeHoje1'),
  MAINTAIN: tr('workout:focus.metaDeHojeConsolidar'),
  DELOAD: tr('system:hint.deloadShort'),
  MESO_DELOAD: tr('workout:focus.semanaDeDeloadCarga')
};

const isEmpty = (v) => v === '' || v === null || v === undefined || Number.isNaN(Number(v));
const formatRest = (sec) => {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function firePrConfetti(targetEl) {
  try {
    const rect = targetEl?.getBoundingClientRect?.();
    confetti({
      particleCount: 36,
      spread: 55,
      startVelocity: 32,
      ticks: 90,
      colors: ['#ffffff', '#ffffff', '#c9d3e6'],
      origin: rect
        ? {
            x: (rect.left + rect.width / 2) / window.innerWidth,
            y: (rect.top + rect.height / 2) / window.innerHeight
          }
        : { x: 0.5, y: 0.65 },
      disableForReducedMotion: true
    });
  } catch {}
}

export default function FocusExerciseCard({
  exercise,
  index,
  total,
  sets,
  pastHistory,
  prevIndex,
  pastWeights,
  onOpenPlates,
  onOpenGuide,
  onToggleHome,
  onOpenSwap,
  onSetUpdate,
  onRemoveSet,
  onAddSet,
  progressionHint,
  onApplyProgressionHint,
  isExpressMode = false,
  onToggleExpressMode = null,
  onNextExercise = null,
  onFieldFocus = null,
  onFieldBlur = null
}) {
  const reducedMotion = useReducedMotion();
  const [showVideo, setShowVideo] = useState(false);
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  // Folha de ferramentas: fundo parado e voltar fecha-a
  useOverlay(() => setShowMoreSheet(false), { enabled: showMoreSheet });
  const [selectedSetIdx, setSelectedSetIdx] = useState(null);
  const [invalidWeight, setInvalidWeight] = useState(false);
  const [rirExpandedForIdx, setRirExpandedForIdx] = useState(null);

  // Cronómetro ao vivo de isometria baseado no relógio (não congela em segundo plano)
  const [isHoldingTimer, setIsHoldingTimer] = useState(false);
  const [holdTimerSeconds, setHoldTimerSeconds] = useState(0);
  const holdStartedAtRef = useRef(null);
  const lastReportedHoldSecRef = useRef(-1);
  const holdTargetRef = useRef({ exId: null, setIdx: null });
  const onSetUpdateRef = useRef(onSetUpdate);
  useEffect(() => {
    onSetUpdateRef.current = onSetUpdate;
  }, [onSetUpdate]);
  const weightInputRef = useRef(null);
  const repsInputRef = useRef(null);
  const durationInputRef = useRef(null);
  const toolbarActionsRef = useRef({});

  const isSimpleMode = isBeginnerProfile(getLocalFitnessProfile());
  const isTimed = isTimedExercise(exercise, exercise.id);
  const allowsWeight = isTimed ? allowsAdditionalWeight(exercise, exercise.id) : true;
  const defaultDuration = isTimed ? getDefaultDurationSeconds(exercise, exercise.id) : 10;
  const best1RM = !isTimed ? getBestHistorical1RM(exercise.id, pastHistory) : null;
  const bestDuration = isTimed ? getBestHistoricalDuration(exercise.id, pastHistory) : null;
  const labels = workingSetLabels(sets);
  // Última série de trabalho concluída sem registo de falha: pede quantas reps ficaram em reserva
  const rirSetIdx = isTimed
    ? -1
    : sets.reduce((last, s, i) => ((s.done || s.completed) && s.type !== 'W' && s.type !== 'F' ? i : last), -1);
  const latestWeight = sets.find((s) => s.weight > 0)?.weight || exercise.suggestedWeight || 60;
  // Alvo do plano ("6-10"): fica à vista junto às repetições, o número começa no mínimo
  const repTarget = !isTimed ? parseRepTarget(exercise.suggestedReps) : null;
  const repTargetLabel = repTarget ? (repTarget.min === repTarget.max ? `${repTarget.min}` : `${repTarget.min}-${repTarget.max}`) : '';
  const isLastExercise = index >= total - 1;

  // Mantém o cronómetro de isometria certo mesmo com o ecrã bloqueado
  useEffect(() => {
    if (!isHoldingTimer) return undefined;
    const syncHold = () => {
      if (!holdStartedAtRef.current) return;
      const nextSec = Math.max(0, Math.floor((Date.now() - holdStartedAtRef.current) / 1000));
      if (nextSec !== lastReportedHoldSecRef.current) {
        lastReportedHoldSecRef.current = nextSec;
        setHoldTimerSeconds(nextSec);
        const { exId, setIdx } = holdTargetRef.current;
        if (exId !== null && setIdx !== null) {
          onSetUpdateRef.current(exId, setIdx, { seconds: nextSec, reps: nextSec });
        }
      }
    };
    syncHold();
    const id = setInterval(syncHold, 250);
    const onVis = () => {
      if (document.visibilityState === 'visible') syncHold();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [isHoldingTimer]);

  // Fecha menu (...) com Escape
  useEffect(() => {
    if (!showMoreSheet) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') setShowMoreSheet(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showMoreSheet]);

  const firstPendingIdx = sets.findIndex((s) => !(s.completed || s.done));
  const isAllDone = sets.length > 0 && firstPendingIdx === -1;
  const activeIdx =
    selectedSetIdx !== null && sets[selectedSetIdx]
      ? selectedSetIdx
      : firstPendingIdx >= 0
        ? firstPendingIdx
        : Math.max(0, sets.length - 1);

  const activeSet = sets[activeIdx] || null;
  const activeIsDone = Boolean(activeSet && (activeSet.completed || activeSet.done));
  const activeType = activeSet?.type || 'N';
  const activeTypeConfig = SET_TYPES[activeType] || SET_TYPES.N;

  const prevSetsForExercise = prevIndex instanceof Map ? prevIndex.get(exercise.id) : prevIndex?.[exercise.id];
  const getPrevForSet = (idx) =>
    prevSetsForExercise?.[idx] || (idx === 0 ? pastWeights[exercise.id]?.[0] : null);

  const activePrev = getPrevForSet(activeIdx);
  const baseEquipmentStep = equipmentStepFor(exercise);
  const weightStep = effectiveLoadStep(Number(activeSet?.weight) || Number(activePrev?.weight) || 0, baseEquipmentStep);

  const formatPrevLabel = (prev) => {
    if (!prev) return null;
    if (isTimed) {
      const dur = formatDurationSeconds(prev.seconds ?? prev.reps);
      return allowsWeight && Number(prev.weight) > 0 ? `${dur} +${prev.weight}kg` : dur;
    }
    return `${prev.weight}×${prev.reps}`;
  };

  const stopHoldTimer = () => {
    if (holdStartedAtRef.current) {
      const nextSec = Math.max(0, Math.floor((Date.now() - holdStartedAtRef.current) / 1000));
      if (nextSec !== lastReportedHoldSecRef.current) {
        lastReportedHoldSecRef.current = nextSec;
        setHoldTimerSeconds(nextSec);
        const { exId, setIdx } = holdTargetRef.current;
        if (exId !== null && setIdx !== null) {
          onSetUpdateRef.current(exId, setIdx, { seconds: nextSec, reps: nextSec });
        }
      }
    }
    holdStartedAtRef.current = null;
    lastReportedHoldSecRef.current = -1;
    holdTargetRef.current = { exId: null, setIdx: null };
    setIsHoldingTimer(false);
  };

  const toggleHoldTimer = () => {
    if (!activeSet || activeIsDone) return;
    if (isHoldingTimer) {
      stopHoldTimer();
      triggerHaptic(15);
      return;
    }
    triggerHaptic(15);
    holdStartedAtRef.current = Date.now();
    lastReportedHoldSecRef.current = 0;
    holdTargetRef.current = { exId: exercise.id, setIdx: activeIdx };
    setHoldTimerSeconds(0);
    setIsHoldingTimer(true);
  };

  const adjustWeight = (delta) => {
    if (!activeSet || activeIsDone) return;
    triggerHaptic(8);
    setInvalidWeight(false);
    const curr = Number(activeSet.weight) || (Number(activePrev?.weight) || 0);
    const nextVal = Math.max(0, Math.round((curr + delta) * 100) / 100);
    onSetUpdate(exercise.id, activeIdx, { weight: nextVal });
  };

  const adjustReps = (delta) => {
    if (!activeSet || activeIsDone) return;
    triggerHaptic(8);
    const curr = Number(activeSet.reps) || (Number(activePrev?.reps) || 0);
    onSetUpdate(exercise.id, activeIdx, { reps: Math.max(1, curr + delta) });
  };

  const adjustDuration = (delta) => {
    if (!activeSet || activeIsDone) return;
    triggerHaptic(8);
    const rawVal = activeSet.seconds !== undefined ? activeSet.seconds : activeSet.reps;
    const curr = Number(rawVal) || (Number(activePrev?.seconds ?? activePrev?.reps) || defaultDuration);
    const nextVal = Math.max(5, curr + delta);
    onSetUpdate(exercise.id, activeIdx, { seconds: nextVal, reps: nextVal });
  };

  const cycleSetType = () => {
    if (!activeSet || activeIsDone) return;
    triggerHaptic(12);
    const nextIdx = (SET_TYPE_ORDER.indexOf(activeType) + 1) % SET_TYPE_ORDER.length;
    const nextType = SET_TYPE_ORDER[nextIdx];
    const updates = { type: nextType };

    if (nextType === 'D' && activePrev) {
      if (isTimed) {
        const prevDur = Number(activePrev.seconds !== undefined ? activePrev.seconds : activePrev.reps) || defaultDuration;
        const dropDur = Math.max(10, Math.round((prevDur * 0.8) / 5) * 5);
        updates.seconds = dropDur;
        updates.reps = dropDur;
      } else if (activePrev.weight) {
        updates.weight = reduceToEquipment(Number(activePrev.weight), 0.8, baseEquipmentStep);
      }
    }
    if (nextType === 'F') updates.rpe = 10;
    onSetUpdate(exercise.id, activeIdx, updates);
  };

  const applyPreviousToActive = () => {
    if (!activePrev || activeIsDone) return;
    triggerHaptic(15);
    setInvalidWeight(false);
    if (isTimed) {
      const prevDur = activePrev.seconds !== undefined ? activePrev.seconds : activePrev.reps;
      onSetUpdate(exercise.id, activeIdx, {
        weight: allowsWeight ? (activePrev.weight ?? 0) : 0,
        seconds: prevDur,
        reps: prevDur
      });
    } else {
      onSetUpdate(exercise.id, activeIdx, {
        weight: activePrev.weight,
        reps: activePrev.reps
      });
    }
  };

  const handleToggleSetDone = (targetIdx, event) => {
    const targetSet = sets[targetIdx];
    if (!targetSet) return;
    const targetDone = Boolean(targetSet.done || targetSet.completed);
    const targetType = targetSet.type || 'N';
    const targetPrev = getPrevForSet(targetIdx);

    if (targetDone) {
      triggerHaptic(10);
      onSetUpdate(exercise.id, targetIdx, { done: false, completed: false });
      return;
    }

    if (targetIdx === activeIdx && isHoldingTimer) {
      stopHoldTimer();
    }

    if (isTimed) {
      const prevSec = targetPrev?.seconds !== undefined ? targetPrev?.seconds : targetPrev?.reps;
      const rawSec = targetSet.seconds !== undefined ? targetSet.seconds : targetSet.reps;
      const duration =
        isEmpty(rawSec) || Number(rawSec) < 1
          ? Number(prevSec || defaultDuration)
          : Number(rawSec);
      const finalWeight = allowsWeight
        ? isEmpty(targetSet.weight)
          ? targetPrev?.weight !== undefined
            ? Number(targetPrev.weight)
            : 0
          : Number(targetSet.weight)
        : 0;

      const willBePR =
        targetType !== 'W' && duration && bestDuration && duration > bestDuration;
      if (willBePR) {
        triggerHaptic([20, 40, 20, 40, 60]);
        firePrConfetti(event?.currentTarget);
      } else {
        triggerHaptic(25);
      }

      onSetUpdate(exercise.id, targetIdx, {
        weight: finalWeight,
        seconds: duration,
        reps: duration,
        done: true,
        completed: true
      });
      setSelectedSetIdx(null);
      return true;
    }

    const weight = isEmpty(targetSet.weight) ? targetPrev?.weight : targetSet.weight;
    const reps = isEmpty(targetSet.reps) || Number(targetSet.reps) < 1 ? targetPrev?.reps : targetSet.reps;

    if (isEmpty(weight) || isEmpty(reps) || Number(reps) < 1) {
      triggerHaptic([30, 60, 30]);
      setSelectedSetIdx(targetIdx);
      setInvalidWeight(true);
      requestAnimationFrame(() => weightInputRef.current?.focus());
      return false;
    }

    const finalWeight = Number(weight);
    const finalReps = Number(reps);
    const finalE1RM = e1RM(finalWeight, finalReps, targetSet.rpe ? 10 - targetSet.rpe : 0);
    const willBePR = targetType !== 'W' && finalE1RM && best1RM && finalE1RM > best1RM;

    if (willBePR) {
      triggerHaptic([20, 40, 20, 40, 60]);
      firePrConfetti(event?.currentTarget);
    } else {
      triggerHaptic(25);
    }

    setInvalidWeight(false);
    onSetUpdate(exercise.id, targetIdx, {
      weight: finalWeight,
      reps: finalReps,
      done: true,
      completed: true
    });
    setSelectedSetIdx(null);
    return true;
  };

  const showActionableHint = Boolean(progressionHint && progressionHint.type !== 'MAINTAIN');
  const hintMicroLabel = showActionableHint
    ? (progressionHint.suggestedWeight > 0 && progressionHint.suggestedReps
        ? tr('workout:focus.sugeridoKg', { suggestedWeight: progressionHint.suggestedWeight, suggestedReps: progressionHint.suggestedReps })
        : HUMAN_HINT_LABEL[progressionHint.type] || progressionHint.badge)
    : '';
  const currentRir = rirSetIdx !== -1 ? rirFromSet(sets[rirSetIdx]) : null;
  const showCollapsedRir = currentRir !== null && rirExpandedForIdx !== rirSetIdx;
  const activeDurationValue =
    activeSet?.seconds !== undefined ? activeSet.seconds : activeSet?.reps ?? '';
  const showCompletedSummaryHero = isAllDone && selectedSetIdx === null;

  useEffect(() => {
    toolbarActionsRef.current = {
      adjustWeight,
      adjustReps,
      adjustDuration,
      getStep: () => weightStep,
      switchToReps: () => {
        const target = isTimed ? durationInputRef.current : repsInputRef.current;
        target?.focus();
      },
      completeSet: () => handleToggleSetDone(activeIdx)
    };
  });

  const scrollInputIntoView = (el) => {
    if (!el || typeof el.scrollIntoView !== 'function') return;
    setTimeout(() => {
      el.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
    }, 80);
  };

  const notifyFieldFocus = (field, e) => {
    e.target.select();
    scrollInputIntoView(e.target);
    onFieldFocus?.({
      field,
      step: weightStep,
      getStep: () => toolbarActionsRef.current.getStep?.(),
      isTimed,
      adjust: (delta) => {
        if (field === 'weight') toolbarActionsRef.current.adjustWeight?.(delta);
        else if (field === 'duration') toolbarActionsRef.current.adjustDuration?.(delta);
        else toolbarActionsRef.current.adjustReps?.(delta);
      },
      switchToReps: () => toolbarActionsRef.current.switchToReps?.(),
      completeSet: () => toolbarActionsRef.current.completeSet?.()
    });
  };

  const headerEyebrow = [
    exercise.target ? displayLabel(exercise.target) : null,
    best1RM ? `PR ${best1RM} kg` : bestDuration ? `PR ${formatDurationSeconds(bestDuration)}` : null
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="space-y-5">
      {/* 1. CABEÇALHO EDITORIAL MONUMENTAL NO PRETO PURO */}
      <div className="flex items-start justify-between gap-3 pt-1">
        <div className="space-y-1 min-w-0">
          {headerEyebrow && (
            <span className="block text-xs font-medium text-zinc-400 truncate tabular-nums">
              {headerEyebrow}
            </span>
          )}

          <h2 className="text-[26px] sm:text-3xl font-heading font-bold text-white tracking-tight leading-[1.12]">
            {exerciseName(exercise.name)}
          </h2>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
          <button
            type="button"
            onClick={() => {
              setShowVideo((prev) => !prev);
              triggerHaptic(8);
            }}
            aria-expanded={showVideo}
            aria-label={showVideo ? tr('workout:focus.ocultarVideoDeExecucao') : tr('workout:focus.verVideoDeExecucao')}
            title={showVideo ? tr('workout:focus.ocultarVideoDeExecucao') : tr('workout:focus.verVideoDeExecucao')}
            className={`w-11 h-11 rounded-full cursor-pointer flex items-center justify-center ${
              showVideo
                ? 'bg-white text-black border border-white active:scale-[0.95] transition-transform duration-150 ease-out'
                : 'glass-btn text-zinc-200 hover:text-white'
            }`}
          >
            <Play className="w-4 h-4 fill-current stroke-[1.75]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setShowMoreSheet(true);
              triggerHaptic(8);
            }}
            aria-label={tr('workout:focus.maisFerramentasDoExercicio')}
            title={tr('workout:focus.ferramentasEOpcoes')}
            className="w-11 h-11 rounded-full glass-btn text-zinc-200 hover:text-white cursor-pointer flex items-center justify-center"
          >
            <MoreHorizontal className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 2. GAVETA RETRÁTIL DE VÍDEO */}
      <AnimatePresence initial={false}>
        {showVideo && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <ExerciseVideoPlayer
              exercise={exercise}
              sticky={false}
              homeMode={Boolean(exercise.homeAlternativeOf)}
              canSwapHome={Boolean(exercise.homeAlternativeOf || getHomeAlternative(exercise))}
              onToggleHome={() => onToggleHome(exercise)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3. NOTA TÉCNICA DO TREINADOR (LINHA SILENCIOSA) */}
      {exercise.notes && (
        <div className="border-l-2 border-accent-hover pl-3 py-0.5 text-xs text-zinc-400 leading-relaxed">
          <strong className="text-zinc-200 font-semibold">{tr('workout:focus.notaDoTreinador')}</strong> {planText(exercise.notes)}
        </div>
      )}

      {/* 4. PALCO DA SÉRIE ATIVA (NÚMEROS MONUMENTAIS + 1 CTA PURO) */}
      {showCompletedSummaryHero ? (
        <div className="rounded-[28px] bg-surface-2/65 border border-white/[0.08] border-t-white/[0.14] p-6 text-center space-y-3.5">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-white">
            <Check className="w-4 h-4 stroke-[2.25]" aria-hidden="true" />
            {tr('workout:focus.seriesConcluidas')}
          </p>
          <p className="text-xs text-zinc-400">{tr('workout:focus.tocaNumaSerieAbaixo')}</p>
          {onNextExercise && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(12);
                onNextExercise();
              }}
              className="w-full py-3.5 rounded-full bg-primary text-app hover:bg-zinc-200 glass-btn-primary font-semibold text-[15px] cursor-pointer min-h-[54px]"
            >
              {isLastExercise ? tr('workout:focus.concluirTreino') : tr('workout:focus.proximoExercicio')}
            </button>
          )}
        </div>
      ) : (
        activeSet && (
          <div className="rounded-[28px] bg-surface-2/65 border border-white/[0.08] border-t-white/[0.14] px-5 py-5 overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeIdx}
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: reducedMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4"
              >
                {/* Linha de topo serena */}
                <div className="flex items-center justify-between gap-2 min-h-[28px]">
                  <div className="flex items-center gap-2 min-w-0">
                    {!isSimpleMode && !activeIsDone ? (
                      <button
                        type="button"
                        onClick={cycleSetType}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-white tabular-nums cursor-pointer tap-44 hover:text-zinc-200 transition-colors"
                        title={tr('workout:focus.tipoTocaParaAlternar', { title: activeTypeConfig.title })}
                      >
                        <span>{tr('workout:focus.serieDe', { value: labels[activeIdx], length: sets.length })}</span>
                        {activeType !== 'N' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/[0.08] text-zinc-200">
                            {activeType === 'W' ? tr('workout:focus.aquec') : activeType === 'D' ? tr('workout:focus.drop') : tr('workout:focus.falha')}
                          </span>
                        )}
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-white tabular-nums">
                        {tr('workout:focus.serieDe', { value: labels[activeIdx], length: sets.length })}
                      </span>
                    )}
                  </div>

                  {activePrev && !activeIsDone && (
                    <button
                      type="button"
                      onClick={applyPreviousToActive}
                      className="text-[11px] font-medium text-zinc-400 hover:text-white tabular-nums cursor-pointer active:scale-[0.98] transition-colors tap-44"
                    >
                      {tr('workout:focus.ant', { prevLabel: formatPrevLabel(activePrev) })}
                    </button>
                  )}
                </div>

                {showActionableHint && !activeIsDone && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(10);
                        onApplyProgressionHint(progressionHint);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-[11px] font-medium text-zinc-200 tabular-nums cursor-pointer active:scale-[0.98] transition-[background-color,transform] duration-150"
                    >
                      <ArrowUpRight className="w-3 h-3 text-white" strokeWidth={2.2} aria-hidden="true" />
                      <span>{hintMicroLabel}</span>
                    </button>
                  </div>
                )}

                {/* Mostradores numéricos monumentais sem círculos pesados */}
                <div className="grid grid-cols-2 divide-x divide-white/[0.06] py-2 items-end">
                  {/* Coluna Carga */}
                  <div className="flex flex-col items-center space-y-2 pr-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
                      {isTimed && !allowsWeight ? tr('workout:focus.modalidade') : tr('workout:focus.carga', { value: isTimed ? tr('workout:focus.kg') : 'kg' })}
                    </span>
                    {isTimed && !allowsWeight ? (
                      <div className="h-14 flex items-center justify-center text-lg font-display font-semibold text-zinc-300">
                        {tr('workout:focus.pesoLivre')}
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-0.5 w-full">
                        <button
                          type="button"
                          onClick={() => adjustWeight(-weightStep)}
                          disabled={activeIsDone}
                          aria-label={tr('workout:focus.diminuirKg', { value: String(weightStep).replace('.', decimalMark()) })}
                          className="min-w-[44px] h-12 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.04] flex items-center justify-center shrink-0 touch-manipulation active:scale-[0.9] transition-[color,background-color,transform] duration-150 ease-out cursor-pointer disabled:opacity-25"
                        >
                          <Minus className="w-4 h-4 stroke-[2]" aria-hidden="true" />
                        </button>
                        <input
                          ref={weightInputRef}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={500}
                          step={weightStep >= 1 ? String(weightStep) : '0.5'}
                          disabled={activeIsDone}
                          value={activeSet.weight ?? ''}
                          placeholder={
                            activePrev?.weight !== undefined ? String(activePrev.weight) : isTimed ? '0' : '–'
                          }
                          onFocus={(e) => notifyFieldFocus('weight', e)}
                          onBlur={() => onFieldBlur?.()}
                          onChange={(e) => {
                            setInvalidWeight(false);
                            onSetUpdate(exercise.id, activeIdx, { weight: e.target.value });
                          }}
                          aria-label={tr('workout:focus.cargaEmQuilogramas')}
                          className={`w-full max-w-[96px] h-14 bg-transparent text-center font-display text-[44px] sm:text-5xl font-bold tracking-tight tabular-nums text-white placeholder:text-zinc-600 focus:outline-none rounded-xl ${
                            invalidWeight ? 'ring-2 ring-red-500' : 'focus:bg-white/[0.04]'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => adjustWeight(weightStep)}
                          disabled={activeIsDone}
                          aria-label={tr('workout:focus.aumentarKg', { value: String(weightStep).replace('.', decimalMark()) })}
                          className="min-w-[44px] h-12 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.04] flex items-center justify-center shrink-0 touch-manipulation active:scale-[0.9] transition-[color,background-color,transform] duration-150 ease-out cursor-pointer disabled:opacity-25"
                        >
                          <Plus className="w-4 h-4 stroke-[2]" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Coluna Reps ou Tempo */}
                  <div className="flex flex-col items-center space-y-2 pl-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
                      {isTimed ? tr('workout:focus.tempoSeg') : repTargetLabel ? tr('workout:focus.repsAlvo', { repTargetLabel: repTargetLabel }) : tr('workout:focus.repeticoes')}
                    </span>
                    {isTimed ? (
                      <div className="flex flex-col items-center gap-1.5 w-full">
                        <div className="flex items-center justify-center gap-0.5 w-full">
                          <button
                            type="button"
                            onClick={() => adjustDuration(-5)}
                            disabled={activeIsDone}
                            aria-label={tr('workout:focus.diminuir5Segundos')}
                            className="min-w-[44px] h-12 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.04] flex items-center justify-center shrink-0 touch-manipulation active:scale-[0.9] transition-[color,background-color,transform] duration-150 ease-out cursor-pointer disabled:opacity-25"
                          >
                            <Minus className="w-4 h-4 stroke-[2]" aria-hidden="true" />
                          </button>
                          <input
                            ref={durationInputRef}
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={3600}
                            step="5"
                            disabled={activeIsDone}
                            value={activeDurationValue}
                            placeholder={
                              activePrev?.seconds !== undefined
                                ? String(activePrev.seconds)
                                : activePrev?.reps !== undefined
                                  ? String(activePrev.reps)
                                  : String(defaultDuration)
                            }
                            onFocus={(e) => notifyFieldFocus('duration', e)}
                            onBlur={() => onFieldBlur?.()}
                            onChange={(e) =>
                              onSetUpdate(exercise.id, activeIdx, {
                                seconds: e.target.value,
                                reps: e.target.value
                              })
                            }
                            aria-label={tr('workout:focus.duracaoEmSegundos')}
                            className="w-full max-w-[96px] h-14 bg-transparent text-center font-display text-[44px] sm:text-5xl font-bold tracking-tight tabular-nums text-white placeholder:text-zinc-600 focus:outline-none focus:bg-white/[0.04] rounded-xl"
                          />
                          <button
                            type="button"
                            onClick={() => adjustDuration(5)}
                            disabled={activeIsDone}
                            aria-label={tr('workout:focus.aumentar5Segundos')}
                            className="min-w-[44px] h-12 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.04] flex items-center justify-center shrink-0 touch-manipulation active:scale-[0.9] transition-[color,background-color,transform] duration-150 ease-out cursor-pointer disabled:opacity-25"
                          >
                            <Plus className="w-4 h-4 stroke-[2]" aria-hidden="true" />
                          </button>
                        </div>
                        {!activeIsDone && (
                          <button
                            type="button"
                            onClick={toggleHoldTimer}
                            aria-pressed={isHoldingTimer}
                            className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full text-xs font-semibold border cursor-pointer transition-[background-color,border-color] duration-150 ease-out ${
                              isHoldingTimer
                                ? 'bg-accent border-accent-hover text-white'
                                : 'bg-transparent border-white/[0.1] text-zinc-400 hover:text-white'
                            }`}
                          >
                            {isHoldingTimer ? (
                              <>
                                <Square className="w-2.5 h-2.5 fill-white" aria-hidden="true" />
                                <span className="tabular-nums">{tr('workout:focus.sParar', { holdTimerSeconds })}</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                                <span>{tr('workout:focus.cronometrar')}</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-0.5 w-full">
                        <button
                          type="button"
                          onClick={() => adjustReps(-1)}
                          disabled={activeIsDone}
                          aria-label={tr('workout:focus.diminuir1Repeticao')}
                          className="min-w-[44px] h-12 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.04] flex items-center justify-center shrink-0 touch-manipulation active:scale-[0.9] transition-[color,background-color,transform] duration-150 ease-out cursor-pointer disabled:opacity-25"
                        >
                          <Minus className="w-4 h-4 stroke-[2]" aria-hidden="true" />
                        </button>
                        <input
                          ref={repsInputRef}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={200}
                          disabled={activeIsDone}
                          value={activeSet.reps ?? ''}
                          placeholder={activePrev?.reps !== undefined ? String(activePrev.reps) : '0'}
                          onFocus={(e) => notifyFieldFocus('reps', e)}
                          onBlur={() => onFieldBlur?.()}
                          onChange={(e) => onSetUpdate(exercise.id, activeIdx, { reps: e.target.value })}
                          aria-label={tr('workout:focus.repeticoes')}
                          className="w-full max-w-[96px] h-14 bg-transparent text-center font-display text-[44px] sm:text-5xl font-bold tracking-tight tabular-nums text-white placeholder:text-zinc-600 focus:outline-none focus:bg-white/[0.04] rounded-xl"
                        />
                        <button
                          type="button"
                          onClick={() => adjustReps(1)}
                          disabled={activeIsDone}
                          aria-label={tr('workout:focus.aumentar1Repeticao')}
                          className="min-w-[44px] h-12 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.04] flex items-center justify-center shrink-0 touch-manipulation active:scale-[0.9] transition-[color,background-color,transform] duration-150 ease-out cursor-pointer disabled:opacity-25"
                        >
                          <Plus className="w-4 h-4 stroke-[2]" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* UM único CTA branco puro */}
                <button
                  type="button"
                  onClick={(e) => handleToggleSetDone(activeIdx, e)}
                  className={`w-full py-3.5 rounded-full font-semibold text-[15px] flex items-center justify-center gap-2 min-h-[54px] cursor-pointer ${
                    activeIsDone
                      ? 'glass-btn text-white'
                      : 'bg-primary text-app hover:bg-zinc-200 glass-btn-primary'
                  }`}
                >
                  <Check className="w-4 h-4 stroke-[2.25]" aria-hidden="true" />
                  <span>
                    {activeIsDone
                      ? tr('workout:focus.desmarcarSerie', { value: labels[activeIdx] })
                      : tr('workout:focus.concluirSerie', { value: labels[activeIdx] })}
                  </span>
                </button>
              </motion.div>
            </AnimatePresence>
          </div>
        )
      )}

      {!isSimpleMode && rirSetIdx !== -1 && (
        <div className="border-t border-white/[0.06] pt-3">
          {showCollapsedRir ? (
            <div className="px-1 flex items-center justify-between gap-2 text-xs">
              <span className="text-zinc-400 tabular-nums">
                <Trans i18nKey="workout:focus.serieReservaC0C0" values={{ value: labels[rirSetIdx], currentRir }} components={{ c0: <strong className="text-white font-semibold" /> }} />
              </span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setRirExpandedForIdx(rirSetIdx);
                }}
                className="min-h-[44px] inline-flex items-center text-zinc-400 hover:text-white font-medium cursor-pointer py-1 px-2"
              >
                {tr('workout:focus.alterar')}
              </button>
            </div>
          ) : (
            <RirPicker
              label={tr('workout:focus.serieQuantasRepsMais', { value: labels[rirSetIdx] })}
              value={currentRir}
              target={Number.isFinite(Number(exercise.targetRir)) ? Number(exercise.targetRir) : null}
              onChange={(rir) => {
                onSetUpdate(exercise.id, rirSetIdx, { rpe: rpeFromRir(rir) });
                setRirExpandedForIdx(null);
              }}
            />
          )}
        </div>
      )}

      {/* 5. LISTA EDITORIAL ABERTA NO PRETO PURO (SEM CAIXA ENCAIXOTADA) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
            {tr('workout:focus.series')}
          </span>
          <span className="text-[11px] text-zinc-400 tabular-nums">
            {tr('workout:focus.descanso', { rest: formatRest(exercise.restTime || 60) })}
          </span>
        </div>

        <div className="border-t border-white/[0.06] divide-y divide-white/[0.06]">
          {sets.map((set, idx) => {
            const isRowDone = Boolean(set.done || set.completed);
            const isSelected = !showCompletedSummaryHero && idx === activeIdx;
            const rowPrev = getPrevForSet(idx);
            const rowType = set.type || 'N';
            const rowDur = set.seconds !== undefined ? set.seconds : set.reps;
            const rowE1RM = !isTimed ? e1RM(set.weight, set.reps, set.rpe ? 10 - set.rpe : 0) : null;
            const isRowPR = Boolean(
              isRowDone &&
                rowType !== 'W' &&
                ((!isTimed && rowE1RM && best1RM && rowE1RM > best1RM) ||
                  (isTimed && Number(rowDur) > 0 && bestDuration && Number(rowDur) > bestDuration))
            );

            const hasWeight = !isEmpty(set.weight);
            const hasRepsOrDur = isTimed
              ? !isEmpty(rowDur) && Number(rowDur) > 0
              : !isEmpty(set.reps) && Number(set.reps) > 0;

            const planWeight = hasWeight ? Number(set.weight) : Number(rowPrev?.weight);
            const planReps = hasRepsOrDur ? set.reps : rowPrev?.reps;
            const metricText = isTimed
              ? hasRepsOrDur
                ? `${formatDurationSeconds(Number(rowDur))}${allowsWeight && Number(set.weight) > 0 ? ` +${set.weight}kg` : ''}`
                : rowPrev
                  ? formatPrevLabel(rowPrev)
                  : `${formatDurationSeconds(defaultDuration)}`
              : planWeight > 0 && planReps
                ? tr('workout:focus.kg2', { planWeight: planWeight, planReps: planReps })
                : planReps
                  ? `${planReps} reps`
                  : 'A preencher';

            return (
              <div
                key={idx}
                role="button"
                tabIndex={0}
                onClick={() => {
                  setSelectedSetIdx(idx);
                  setInvalidWeight(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedSetIdx(idx);
                  }
                }}
                className={`min-h-[52px] px-4 py-2 flex items-center justify-between gap-3 cursor-pointer transition-colors duration-150 ${
                  isSelected
                    ? 'bg-accent/20 border-l-2 border-accent-hover'
                    : 'hover:bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-6 text-xs font-display font-semibold tabular-nums ${
                      isRowDone ? 'text-white' : isSelected ? 'text-zinc-200' : 'text-zinc-400'
                    }`}
                  >
                    {labels[idx]}
                  </span>
                  {!isSimpleMode && rowType !== 'N' && (
                    <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-semibold text-zinc-300">
                      {rowType === 'W' ? tr('workout:focus.aquec') : rowType === 'D' ? tr('workout:focus.drop') : tr('workout:focus.falha')}
                    </span>
                  )}
                  {isRowPR && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-accent/60 border border-accent-hover text-[10px] font-semibold text-white">
                      <Trophy className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>{tr('workout:focus.pr')}</span>
                    </span>
                  )}
                </div>

                <span
                  className={`text-sm font-display tabular-nums ${
                    isRowDone ? 'text-white font-semibold' : isSelected ? 'text-zinc-200' : 'text-zinc-500'
                  }`}
                >
                  {metricText}
                </span>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleSetDone(idx, e);
                  }}
                  aria-label={isRowDone ? tr('workout:focus.desmarcarSerie', { value: labels[idx] }) : tr('workout:focus.concluirSerie', { value: labels[idx] })}
                  className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center cursor-pointer"
                >
                  <span
                    className={`w-7 h-7 rounded-full border flex items-center justify-center transition-[background-color,border-color] duration-150 ease-out ${
                      isRowDone
                        ? 'bg-accent border-accent-hover text-white'
                        : 'bg-transparent border-white/25 text-transparent hover:border-white/60'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                  </span>
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              onAddSet(exercise.id);
              setSelectedSetIdx(sets.length);
            }}
            className="w-full min-h-[48px] px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/[0.03] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2]" aria-hidden="true" />
            <span>{tr('workout:focus.adicionarSerie')}</span>
          </button>
        </div>
      </div>

      {/* 6. ACTION SHEET ESTILO IOS PARA FERRAMENTAS SECUNDÁRIAS */}
      <AnimatePresence>
        {showMoreSheet && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.16, ease: 'easeOut' }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setShowMoreSheet(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={tr('workout:focus.ferramentasPara', { name: exerciseName(exercise.name) })}
              initial={{ y: reducedMotion ? 0 : 28, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: reducedMotion ? 0 : 20, opacity: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="bg-surface border-t sm:border border-white/[0.1] rounded-t-3xl sm:rounded-3xl w-full max-w-md max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] overflow-y-auto overscroll-contain p-5 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] space-y-2.5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-1">
                <div className="min-w-0">
                  <span className="text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
                    {tr('workout:focus.ferramentas')}
                  </span>
                  <h3 className="text-base font-bold text-white truncate">{exerciseName(exercise.name)}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMoreSheet(false)}
                  aria-label={tr('workout:focus.fecharFerramentas')}
                  className="p-2 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <X className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreSheet(false);
                    onOpenGuide(exercise);
                    triggerHaptic(10);
                  }}
                  className="w-full px-4 py-3 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-white/[0.06] text-left flex items-center gap-3 text-sm font-medium text-white cursor-pointer active:scale-[0.98] transition-[background-color,transform] duration-150 ease-out"
                >
                  <BookOpen className="w-4 h-4 text-zinc-300 stroke-[1.75] shrink-0" aria-hidden="true" />
                  <span>{tr('workout:focus.verGuiaTecnicoCompleto')}</span>
                </button>

                {!isTimed && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreSheet(false);
                      onOpenPlates(latestWeight);
                      triggerHaptic(10);
                    }}
                    className="w-full px-4 py-3 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-white/[0.06] text-left flex items-center gap-3 text-sm font-medium text-white cursor-pointer active:scale-[0.98] transition-[background-color,transform] duration-150 ease-out"
                  >
                    <Dumbbell className="w-4 h-4 text-zinc-300 stroke-[1.75] shrink-0" aria-hidden="true" />
                    <span>{tr('workout:focus.calculadoraDeAnilhasKg', { latestWeight })}</span>
                  </button>
                )}

                {onOpenSwap && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreSheet(false);
                      onOpenSwap(exercise);
                      triggerHaptic(10);
                    }}
                    className="w-full px-4 py-3 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-white/[0.06] text-left flex items-center gap-3 text-sm font-medium text-white cursor-pointer active:scale-[0.98] transition-[background-color,transform] duration-150 ease-out"
                  >
                    <Shuffle className="w-4 h-4 text-zinc-300 stroke-[1.75] shrink-0" aria-hidden="true" />
                    <span>{tr('workout:focus.aparelhoOcupadoTrocarExercicio')}</span>
                  </button>
                )}

                {onToggleExpressMode && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleExpressMode();
                      triggerHaptic(10);
                      setShowMoreSheet(false);
                    }}
                    className={`w-full px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 text-sm font-medium cursor-pointer active:scale-[0.98] transition-[background-color,border-color,transform] duration-150 ease-out ${
                      isExpressMode
                        ? 'bg-accent/60 border-accent-hover text-white'
                        : 'bg-surface-2 hover:bg-surface-3 border-white/[0.06] text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Zap className="w-4 h-4 text-zinc-300 stroke-[1.75] shrink-0" />
                      <span>{tr('workout:focus.modoExpress30m45s')}</span>
                    </span>
                    <span className="text-[11px] font-semibold text-zinc-300">
                      {isExpressMode ? tr('workout:focus.ativo') : tr('workout:focus.desativado')}
                    </span>
                  </button>
                )}

                {sets.length > 1 && activeSet && !activeIsDone && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      setShowMoreSheet(false);
                      onRemoveSet(exercise.id, activeIdx);
                      setSelectedSetIdx(null);
                    }}
                    className="w-full px-4 py-3 rounded-2xl bg-surface-2 hover:bg-rose-500/10 border border-white/[0.06] text-left flex items-center gap-3 text-sm font-medium text-rose-300 cursor-pointer active:scale-[0.98] transition-[background-color,transform] duration-150 ease-out"
                  >
                    <Trash2 className="w-4 h-4 stroke-[1.75] shrink-0" />
                    <span>{tr('workout:focus.eliminarSerie', { value: labels[activeIdx] })}</span>
                  </button>
                )}
              </div>

              {exercise.soccerBenefit && (
                <div className="pt-2 border-t border-white/[0.06] text-xs text-zinc-300 leading-relaxed">
                  <strong className="text-white font-semibold">{tr('workout:focus.beneficioAtletico')}</strong>{' '}
                  {planText(exercise.soccerBenefit)}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
