import React, { useEffect, useMemo, useState, Suspense, lazy } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Play,
  Clock,
  ChevronRight,
  ChevronDown,
  Coffee,
  Layers,
  ListPlus,
  Check
} from 'lucide-react';
import { WEEKLY_SCHEDULE } from '../data/workouts';
import { triggerHaptic } from '../utils/audio';
import { loadExerciseMedia, useHasExerciseVideo } from '../hooks/useExerciseMediaLoader';
import { getLocalFitnessProfile, subscribeFitnessProfile } from '../services/fitnessProfileService';
import { useAuth } from '../context';
import { canAccessFeature } from '../utils/userVerification';
import { useProPaywall } from '../hooks/useProPaywall';
import { pickTrigger, markTriggerShown, snoozeTrigger } from '../utils/paywallCadence';
import { buildTodaySignals } from '../utils/todaySignals';
import MesocycleCard from './pro/MesocycleCard';
import TodayAdjustedCard from './pro/TodayAdjustedCard';
import WeeklyReport from './WeeklyReport';
import { computeStreak } from '../utils/streak';
import { parseSessionTime } from '../utils/sessionTime';
import { localDateKey as todayKeyOf } from '../utils/dateKey';
import { weekKeyOf } from '../utils/streakShield';
import { computeWeekSummary, nextWeekAdvice } from '../utils/weeklyReport';
import { getPlanPause, resumePlan, currentReturnStep, protectedAreaToday } from '../utils/planPause';
import { PLAN_PAUSE_EVENT } from './plan/PlanPauseSheet';

const ProUpgradeSheet = lazy(() => import('./pro/ProUpgradeSheet'));
const ImportHistoryPrompt = lazy(() => import('./ImportHistoryPrompt'));
const FootballWeekCard = lazy(() => import('./football/FootballWeekCard'));
const TrainingBlockModal = lazy(() => import('./blocks/TrainingBlockModal'));
const MesocycleReportSheet = lazy(() => import('./pro/MesocycleReportSheet'));

import { loadMesocycle, startReactiveDeload, dismissDeloadRecommendation, isDeloadRecommendationDismissed } from '../utils/mesocycleState';
import { getWorkoutHistory, getRunsHistory, getSavedUserProfile } from '../utils/storage';
import { createFreeWorkout, getCurrentReadinessScore } from '../utils/activeWorkoutHelpers';
import { getActiveBlock, computeBlockReport } from '../utils/trainingBlocks';
import { lastFinishedMesocycle, computeMesocycleReport } from '../utils/mesocycleReport';
import { computeWorkloadACWR } from '../utils/workloadAcwr';
import { valueMomentPaywall, isValuePaywallSnoozed, snoozeValuePaywall } from '../utils/valueMoment';
import { readWeekReschedule, writeWeekReschedule, proposeReschedule, applyWeekReschedule, WEEKDAY_NAMES } from '../utils/weekReschedule';
import { getCheckins } from '../utils/sessionCheckin';
import { recordReadiness } from '../utils/readinessLog';
import { syncMesocycle, restoreMesocycle } from '../services/mesocycleService';
import { precacheWorkoutVideos } from '../services/videoPrecache';
import { localDateKey } from '../utils/dateKey';
import { planExtrasFromStorage, planSignature, isPlanUpdateDismissed, dismissPlanUpdate } from '../utils/planInputs';

import { getFootballSessions, matchDayIdOf } from '../utils/football';
import { Trans } from 'react-i18next';
import { tr } from '../i18n/tr.js';
import { exerciseName, equipmentName, muscleName, planText } from '../i18n/exerciseNames.js';
// Lazy: evita arrastar o catálogo de 348 exercícios (227KB) para o chunk inicial —
// DailyBriefing usa useMuscleRecovery, que também depende do catálogo (getCatalogEntry).
const MESO_REPORT_SEEN_KEY = 'ab_meso_report_seen_v1';
const MuscleRecoveryMap = lazy(() => import('./MuscleRecoveryMap'));
const DailyBriefing = lazy(() => import('./DailyBriefing'));
const HydrationStrip = lazy(() => import('./HydrationStrip'));
const DailyReminders = lazy(() => import('./DailyReminders'));

export default function WeeklyDashboard({ 
  completedDays = [], 
  onStartWorkout, 
  onViewExercise,
  onApplyPlan,
  schedule = WEEKLY_SCHEDULE,
  basePlan = schedule,
  hasTrainer = false
}) {
  const hasVerifiedExerciseVideo = useHasExerciseVideo();
  const [currentJsDay] = useState(() => new Date().getDay());
  const [selectedDayId, setSelectedDayId] = useState(() => new Date().getDay());
  const [mesocycle, setMesocycle] = useState(null);
  const [showExercisesList, setShowExercisesList] = useState(false);
  const [activeBlock, setActiveBlock] = useState(() => getActiveBlock());
  const [showBlockModal, setShowBlockModal] = useState(false);
  const { user, isGuest, isPro, isTrialActive, trialEndsAt, trialDaysLeft } = useAuth();
  const [upgradeReason, setUpgradeReason] = useState(null);
  const hasAccount = Boolean(user && !isGuest);
  // Mesociclo é PRO: assinantes e quem está no período de teste (trial do vínculo ao PT)
  const canUseMesocycle = canAccessFeature('mesocycles', { is_pro: isPro, trial_ends_at: isTrialActive ? trialEndsAt : null });
  const canUseToday = canAccessFeature('today_adjusted', { is_pro: isPro, trial_ends_at: isTrialActive ? trialEndsAt : null });
  const { openSheet } = useProPaywall();
  const [todayAdjust, setTodayAdjust] = useState(null);
  const [todaySnoozed, setTodaySnoozed] = useState(0);
  // Pausa por lesão ou doença (grátis) e regresso guiado (PRO): utils/planPause.js
  const [pause, setPause] = useState(() => getPlanPause());
  const [returnNote, setReturnNote] = useState('');
  useEffect(() => {
    const onChange = () => {
      setPause(getPlanPause());
      setMeso(loadMesocycle());
    };
    window.addEventListener(PLAN_PAUSE_EVENT, onChange);
    return () => window.removeEventListener(PLAN_PAUSE_EVENT, onChange);
  }, []);
  // "O que o PRO fez por ti": treinos registados desde o início do teste (14 dias antes do fim)
  const trialWorkouts = useMemo(() => {
    if (!isTrialActive || !trialEndsAt) return 0;
    const start = new Date(trialEndsAt).getTime() - 14 * 86400000;
    return getWorkoutHistory().filter((w) => parseSessionTime(w) >= start).length;
  }, [isTrialActive, trialEndsAt]);
  const trialNotice = !hasAccount || isPro
    ? null
    : isTrialActive && trialDaysLeft !== null && trialDaysLeft <= 4
      ? 'trial_ending'
      : !isTrialActive && trialEndsAt
        ? 'trial_ended'
        : null;
  // Semana do mesociclo pelo calendário (src/utils/mesocycleState.js): avança sozinha, deload planeado ou reativo
  const [meso, setMeso] = useState(() => loadMesocycle());
  const [deloadAdvice, setDeloadAdvice] = useState(null);
  const [volumeNote, setVolumeNote] = useState(null);
  const [planUpdate, setPlanUpdate] = useState(null);
  // Paywall no momento de valor: fadiga detetada e sem mesociclo (utils/valueMoment.js)
  const [valueSnoozed, setValueSnoozed] = useState(() => isValuePaywallSnoozed());
  const [acwrNow] = useState(() => {
    try {
      return computeWorkloadACWR({ workouts: getWorkoutHistory(), runs: getRunsHistory(), football: getFootballSessions() });
    } catch {
      return null;
    }
  });
  // Perfil do onboarding muda sem recarregar (fim do onboarding, editar o perfil): o Modo Futebol e o mesociclo
  // eram lidos só na montagem e só apareciam depois de reabrir a app
  const [profileVersion, setProfileVersion] = useState(0);
  useEffect(() => subscribeFitnessProfile(() => setProfileVersion((v) => v + 1)), []);
  // Modo Futebol: dia do jogo (dia da semana JavaScript) a partir do perfil do onboarding
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const footballMatchDayId = useMemo(() => matchDayIdOf(getLocalFitnessProfile()), [profileVersion]);
  const valuePaywall = valueMomentPaywall({ hasAccount, canUseMesocycle, deloadAdvice, acwr: acwrNow, snoozed: valueSnoozed });
  // Reorganizar semana: treino falhado passa para o próximo dia livre (só esta semana; utils/weekReschedule.js)
  const [weekPlan, setWeekPlan] = useState(() => readWeekReschedule());
  const [lastMove, setLastMove] = useState(null);
  const displaySchedule = applyWeekReschedule(schedule, weekPlan.moves);
  const reschedule = weekPlan.dismissed ? null : proposeReschedule({ schedule, completedDays, moves: weekPlan.moves, planStart: getSavedUserProfile()?.createdAt });
  const rescheduleTitle = reschedule ? planText(schedule.find((d) => d.dayId === reschedule.fromDayId)?.title) : '';
  const acceptReschedule = () => {
    if (!reschedule) return;
    triggerHaptic(12);
    const next = writeWeekReschedule({ ...weekPlan, moves: [...weekPlan.moves, reschedule] });
    setWeekPlan(next);
    setLastMove(reschedule);
    setSelectedDayId(reschedule.toDayId);
  };
  const undoReschedule = () => {
    if (!lastMove) return;
    triggerHaptic(8);
    const next = writeWeekReschedule({ ...weekPlan, moves: weekPlan.moves.filter((m) => m !== lastMove && !(m.fromDayId === lastMove.fromDayId && m.toDayId === lastMove.toDayId)) });
    setWeekPlan(next);
    setLastMove(null);
  };
  const dismissReschedule = () => {
    triggerHaptic(8);
    setWeekPlan(writeWeekReschedule({ ...weekPlan, dismissed: true }));
  };

  // Mesociclo real (generateMesocyclePlan) só para quem tem perfil de onboarding; import dinâmico mantém o catálogo fora do chunk inicial
  useEffect(() => {
    const fitnessProfile = getLocalFitnessProfile();
    if (!fitnessProfile) return undefined;
    let alive = true;
    import('../data/planFromProfile')
      .then(({ generateMesocyclePlan }) => {
        if (alive) setMesocycle(generateMesocyclePlan(fitnessProfile, 5, planExtrasFromStorage()));
      })
      .catch(() => {});
    // Prontidão de hoje para o histórico e sinais de deload reativo (import dinâmico: o motor puxa o catálogo)
    import('../engine/deload')
      .then(({ evaluateDeloadSignals }) => {
        const readiness = recordReadiness(getCurrentReadinessScore({ applyLoadLock: false }));
        if (!alive || isDeloadRecommendationDismissed()) return;
        const advice = evaluateDeloadSignals({ history: getWorkoutHistory(), checkins: getCheckins(), readiness, profile: fitnessProfile });
        if (advice.recommend) setDeloadAdvice(advice);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [profileVersion]);

  // Volume por músculo da semana e plano recalculado com corridas, preferências e calibração (motor P2)
  useEffect(() => {
    const fitnessProfile = getLocalFitnessProfile();
    if (!fitnessProfile) return undefined;
    let alive = true;
    Promise.all([import('../utils/muscleVolumeState'), import('../data/planFromProfile'), import('../engine/exerciseMeta')])
      .then(([{ updateMuscleVolume }, { buildPlanFromProfile }, { MUSCLE_LABEL }]) => {
        if (!alive) return;
        const result = updateMuscleVolume({ history: getWorkoutHistory(), checkins: getCheckins(), schedule, profile: fitnessProfile });
        if (result.changed) setMeso(loadMesocycle());
        const label = (m) => MUSCLE_LABEL[m] || m;
        const parts = [];
        if (result.volume.added?.length) parts.push(tr('home:weekly.t1SerieSemanalEm', { value: result.volume.added.map(label).join(', ') }));
        const unmet = Object.keys(result.volume.unmet || {});
        if (unmet.length) parts.push(tr('home:weekly.semTempoNasSessoes', { value: unmet.map(label).join(', ') }));
        if (result.calibrationChanges.length) {
          parts.push(tr('home:weekly.volumeIndividualAjustadoPelo', { value: result.calibrationChanges.map((c) => `${label(c.muscle)} ${c.field === 'cap' ? tr('common:words.teto') : tr('common:words.minimo')} ${c.delta > 0 ? '+' : ''}${c.delta}`).join(', ') }));
        }
        setVolumeNote(parts.length ? parts.join(' ') : null);
        const fresh = buildPlanFromProfile(fitnessProfile, planExtrasFromStorage());
        const sig = planSignature(fresh.plan);
        // Compara com o plano da app: com treinos do PT na semana, a assinatura nunca batia certo
        setPlanUpdate(sig !== planSignature(basePlan) && !isPlanUpdateDismissed(sig) ? { plan: fresh.plan, notes: fresh.notes, sig } : null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [schedule, basePlan, profileVersion]);

  const applyPlanUpdate = () => {
    if (!planUpdate || !onApplyPlan) return;
    triggerHaptic([12, 30, 12]);
    onApplyPlan(planUpdate.plan);
    setPlanUpdate(null);
  };
  const skipPlanUpdate = () => {
    if (!planUpdate) return;
    triggerHaptic(8);
    dismissPlanUpdate(planUpdate.sig);
    setPlanUpdate(null);
  };

  // Conta com sessão: num aparelho novo retoma o mesociclo da conta; depois mantém a tabela atualizada
  useEffect(() => {
    if (!hasAccount) return;
    restoreMesocycle(user.id)
      .then((restored) => {
        const current = restored ? loadMesocycle() : meso;
        if (restored) setMeso(current);
        return syncMesocycle(user.id, current.state);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasAccount, user?.id]);

  const acceptDeload = () => {
    triggerHaptic(12);
    const next = startReactiveDeload((deloadAdvice?.signals || []).map((s) => s.code));
    setMeso(next);
    setDeloadAdvice(null);
    if (hasAccount) syncMesocycle(user.id, next.state).catch(() => {});
  };
  const dismissDeload = () => {
    triggerHaptic(8);
    dismissDeloadRecommendation();
    setDeloadAdvice(null);
  };

  const activeMesoWeek = mesocycle
    ? {
        ...mesocycle.weeks[(meso.isDeload ? mesocycle.totalWeeks : Math.min(meso.weekNumber, mesocycle.totalWeeks)) - 1],
        weekNumber: meso.weekNumber,
        isDeload: meso.isDeload
      }
    : null;

  const selectedWorkout = displaySchedule.find((d) => d.dayId === selectedDayId) || displaySchedule[0];
  const nextWorkoutDay = displaySchedule.find((d) => !d.isRestDay && d.exercises && d.exercises.length > 0) || displaySchedule[0];

  // Vídeos 3D do treino de hoje guardados em segundo plano (Wi-Fi), para tocarem sem rede no ginásio
  const todayWorkout = displaySchedule.find((d) => d.dayId === currentJsDay);
  useEffect(() => {
    if (!todayWorkout || todayWorkout.isRestDay) return undefined;
    const run = () => precacheWorkoutVideos(todayWorkout, localDateKey()).catch(() => {});
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 8000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(run, 4000);
    return () => clearTimeout(t);
  }, [todayWorkout]);

  // Hoje, ajustado: sinais reais do dia (prontidão, corrida ontem, jogo, carga semanal) sobre o treino de hoje
  useEffect(() => {
    if (!todayWorkout || todayWorkout.isRestDay || !todayWorkout.exercises?.length) {
      setTodayAdjust(null);
      return undefined;
    }
    let alive = true;
    Promise.all([import('../engine/todayAdjusted'), import('../engine/jointSafeSwap')])
      .then(([{ adjustTodaySession }, { jointSafeSubstitute }]) => {
        if (!alive) return;
        const signals = buildTodaySignals({
          runs: getRunsHistory(),
          readiness: getCurrentReadinessScore({ applyLoadLock: false }),
          acwr: acwrNow,
          footballMatchDayId
        });
        const ids = todayWorkout.exercises.map((e) => e.id);
        setTodayAdjust(adjustTodaySession(todayWorkout, signals, { substitute: (ex, joint) => jointSafeSubstitute(ex, joint, ids) }));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [todayWorkout, acwrNow, footballMatchDayId]);

  // Relatório da semana: domingo e segunda (grátis: 3 números; PRO: próxima semana)
  const showWeekly = hasAccount && (currentJsDay === 0 || currentJsDay === 1);
  const [weeklySnoozed, setWeeklySnoozed] = useState(0);
  const weekSummary = useMemo(() => (showWeekly ? computeWeekSummary({ workouts: getWorkoutHistory(), runs: getRunsHistory() }) : null), [showWeekly]);
  const weekAdvice = useMemo(
    () => (weekSummary ? nextWeekAdvice({ summary: weekSummary, mesoWeek: meso.weekNumber, mesoTotal: meso.totalWeeks, acwrStatus: acwrNow?.ready ? acwrNow.status : null }) : []),
    [weekSummary, meso.weekNumber, meso.totalWeeks, acwrNow]
  );

  // Gatilho 5: chama de 7+ dias em risco ao fim do dia (dia de treino sem treino); o escudo PRO protegeria hoje
  const [shieldSnoozed, setShieldSnoozed] = useState(0);
  const streakAtRisk = useMemo(() => {
    if (!hasAccount || canUseToday) return 0;
    const now = new Date();
    if (now.getHours() < 18) return 0;
    const today = displaySchedule.find((d) => d.dayId === now.getDay());
    if (!today || today.isRestDay) return 0;
    const key = todayKeyOf(now);
    const runs = getRunsHistory();
    if (completedDays.some((c) => c?.date === key) || runs.some((r) => parseSessionTime(r) >= new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime())) return 0;
    const streak = computeStreak(completedDays, displaySchedule, runs);
    return streak >= 7 ? streak : 0;
  }, [hasAccount, canUseToday, displaySchedule, completedDays]);

  // Um só soft paywall de cada vez, com a cadência de paywallCadence.js (72 h, 7 dias de silêncio, 3.ª sessão)
  const sessionsLogged = getWorkoutHistory().length + getRunsHistory().length;
  const activeTriggers = [
    valuePaywall.show && 'plan_adjusted',
    hasAccount && !canUseToday && todayAdjust?.changes?.length && 'today_adjusted',
    !canUseToday && weekSummary?.sessions > 0 && 'weekly_report',
    streakAtRisk > 0 && 'streak_shield'
  ].filter(Boolean);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const softTrigger = useMemo(() => pickTrigger(activeTriggers, { sessions: sessionsLogged, hasPro: canUseToday }), [activeTriggers.join(','), sessionsLogged, canUseToday, valueSnoozed, todaySnoozed, weeklySnoozed, shieldSnoozed]);
  useEffect(() => {
    if (softTrigger) markTriggerShown(softTrigger);
  }, [softTrigger]);
  const resumeFromPause = () => {
    triggerHaptic(12);
    const res = resumePlan({ withReturn: canUseMesocycle });
    setPause(getPlanPause());
    setMeso(loadMesocycle());
    if (res.returnPlan?.length) {
      if (canUseMesocycle) setReturnNote(tr('home:weekly.regressoGuiadoDeCarga', { length: res.returnPlan.length, value: res.returnPlan.length === 1 ? tr('common:words.semana') : tr('common:words.semanas') }));
      else openSheet('return_to_training', {
        preview: (
          <p className="text-[13px] text-zinc-300 leading-relaxed">
            {tr('home:weekly.depoisDeDiasParado', { daysOff: res.daysOff, length: res.returnPlan.length, value: res.returnPlan.length === 1 ? tr('common:words.semana') : tr('common:words.semanas'), value2: Math.round(res.returnPlan[0].loadFactor * 100) })}
          </p>
        )
      });
    }
  };

  const startSelected = async () => {
    let exercises = selectedWorkout.exercises;
    const step = isToday && canUseMesocycle ? currentReturnStep() : null;
    const area = isToday ? protectedAreaToday() : null;
    if (step || area) {
      // Segurança é grátis: a zona protegida é sempre poupada; o regresso guiado é PRO
      const [{ applyReturnWeek }, { jointSafeSubstitute }, { getExerciseMeta }, { adjustTodaySession }] = await Promise.all([
        import('../engine/returnToTraining'), import('../engine/jointSafeSwap'), import('../engine/exerciseMeta'), import('../engine/todayAdjusted')
      ]);
      const ids = exercises.map((e) => e.id);
      const substitute = (ex, joint) => jointSafeSubstitute(ex, joint, ids);
      if (step) exercises = applyReturnWeek({ exercises }, step, { substitute, contraOf: (ex) => getExerciseMeta(ex)?.contra }).exercises;
      else exercises = adjustTodaySession({ exercises }, { painAreas: [area] }, { substitute }).exercises;
    } else if (isToday && canUseToday && todayAdjust?.changes?.length) {
      // PRO: o treino de hoje arranca já ajustado (cada ajuste explicado no cartão)
      exercises = todayAdjust.exercises;
    }
    onStartWorkout(exercises === selectedWorkout.exercises ? selectedWorkout : { ...selectedWorkout, exercises });
  };

  // Só conta esta semana: um treino de outra segunda-feira não dá esta por feita
  const [weekKey] = useState(() => weekKeyOf(new Date()));
  const isDayDone = (dayId) => completedDays.some((c) => c?.dayId === dayId && c.date && weekKeyOf(`${c.date}T12:00:00`) === weekKey);
  const isSelectedDayCompleted = isDayDone(selectedDayId);

  // Duração do cartão pelo mesmo modelo de tempo do motor (séries × (execução + descanso)), não o texto fixo do modelo
  const [estimatedMinutes, setEstimatedMinutes] = useState(null);
  const durationKey = selectedWorkout?.isRestDay
    ? ''
    : (selectedWorkout?.exercises || []).map((e) => `${e.id}:${e.defaultSets}:${e.restTime}`).join('|');
  useEffect(() => {
    const exs = selectedWorkout?.exercises;
    if (selectedWorkout?.isRestDay || !Array.isArray(exs) || !exs.length) {
      setEstimatedMinutes(null);
      return undefined;
    }
    let alive = true;
    import('../engine/volume')
      .then(({ sessionMinutes, SETUP_MIN_PER_EXERCISE }) => {
        if (!alive) return;
        const min = sessionMinutes(exs) + SETUP_MIN_PER_EXERCISE * exs.length;
        setEstimatedMinutes(min > 0 ? Math.max(10, Math.round(min / 5) * 5) : null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [durationKey]);
  const durationLabel = estimatedMinutes ? `${estimatedMinutes} min` : selectedWorkout?.duration;

  // Resumo do último mesociclo (PRO): aviso no Início nas 2 semanas a seguir ao fim, uma vez por mesociclo
  const mesoReport = useMemo(() => {
    if (!canUseMesocycle) return null;
    return computeMesocycleReport(lastFinishedMesocycle(meso.state), {
      workouts: getWorkoutHistory(),
      runs: getRunsHistory(),
      daysPerWeek: getLocalFitnessProfile()?.daysPerWeek
    });
  }, [canUseMesocycle, meso]);
  const [mesoReportOpen, setMesoReportOpen] = useState(false);
  const [mesoReportSeen, setMesoReportSeen] = useState(() => {
    try {
      return localStorage.getItem(MESO_REPORT_SEEN_KEY);
    } catch {
      return null;
    }
  });
  const markMesoReportSeen = () => {
    const key = mesoReport?.block.startDate || null;
    setMesoReportSeen(key);
    try {
      if (key) localStorage.setItem(MESO_REPORT_SEEN_KEY, key);
    } catch {}
  };
  const openMesoReport = () => {
    triggerHaptic(8);
    markMesoReportSeen();
    setMesoReportOpen(true);
  };
  const mesoReportFresh = Boolean(
    mesoReport &&
      mesoReportSeen !== mesoReport.block.startDate &&
      localDateKey(new Date(Date.now() - 14 * 86400000)) <= mesoReport.block.endDate
  );

  // Um só aviso de plano de cada vez (regra dos 4 pontos focais): o mais urgente primeiro, a importação no fim
  const hasHistory = getWorkoutHistory().length > 0;
  const planNotice = lastMove
    ? 'lastMove'
    : activeMesoWeek && canUseMesocycle && deloadAdvice && !meso.isDeload
      ? 'deload'
      : mesoReportFresh
        ? 'mesoReport'
      : softTrigger === 'plan_adjusted'
        ? 'plan_adjusted'
        : reschedule
          ? 'reschedule'
          : planUpdate && onApplyPlan
            ? 'planUpdate'
            : volumeNote
              ? 'volumeNote'
              : null;

  const totalExercisesCount = Array.isArray(selectedWorkout?.exercises) ? selectedWorkout.exercises.length : 0;
  const totalSetsCount = Array.isArray(selectedWorkout?.exercises)
    ? selectedWorkout.exercises.reduce((acc, ex) => acc + (Number(ex.defaultSets) || 3), 0)
    : 0;

  const isToday = currentJsDay === selectedDayId;
  const originLabel = selectedWorkout.isAssignedByTrainer
    ? tr('home:myTrainer.doTeuTreinador')
    : hasTrainer
      ? tr('home:myTrainer.planoDaApp')
      : planText(selectedWorkout.badge) || tr('home:weekly.musculacao');
  const focusText = selectedWorkout.isAssignedByTrainer ? selectedWorkout.coachNotes : planText(selectedWorkout.focus || selectedWorkout.description);

  return (
    <div data-boot-stagger className="max-w-5xl xl:max-w-6xl 2xl:max-w-[1360px] mx-auto px-4 sm:px-6 pt-5 pb-14 space-y-8">
      {/* 1. SELETOR DE 7 DIAS — ABERTO SOBRE PRETO PURO */}
      <section aria-label={tr('home:weekly.seletorSemanalDeTreino')}>
        <div className="grid grid-cols-7 gap-1">
          {displaySchedule.map((day) => {
            const isDayToday = day.dayId === currentJsDay;
            const isDaySelected = day.dayId === selectedDayId;
            const isDone = isDayDone(day.dayId);

            return (
              <button
                key={day.dayId}
                type="button"
                onClick={() => {
                  setSelectedDayId(day.dayId);
                  triggerHaptic(10);
                }}
                className="py-1.5 px-1 flex flex-col items-center gap-1.5 cursor-pointer select-none group"
                aria-label={`${tr(`common:weekdaysLong.${day.dayId}`, { defaultValue: day.name })} - ${planText(day.title)}`}
                aria-pressed={isDaySelected}
              >
                <span
                  className={`text-[11px] font-semibold uppercase tracking-tight transition-colors ${
                    isDaySelected ? 'text-pro' : isDayToday ? 'text-zinc-200' : 'text-zinc-400 group-hover:text-zinc-200'
                  }`}
                >
                  {tr(`common:weekdaysShort.${day.dayId}`, { defaultValue: day.shortName })}
                </span>

                <span
                  className={`w-9 h-9 rounded-full border flex items-center justify-center transition-[background-color,border-color,transform] duration-150 ease-out active:scale-95 ${
                    isDaySelected
                      ? 'bg-gradient-to-b from-pro-cta to-pro-strong text-white border-pro shadow-[0_8px_20px_-10px_var(--color-pro-glow)]'
                      : isDayToday
                        ? 'bg-white/[0.06] text-white border-white/25'
                        : 'bg-transparent text-zinc-500 border-white/[0.07] group-hover:border-white/[0.15]'
                  }`}
                >
                  {isDone ? (
                    <Check className={`w-4 h-4 stroke-[2.5] ${isDaySelected ? 'text-white' : 'text-emerald-400'}`} aria-hidden="true" />
                  ) : day.isRestDay ? (
                    <span
                      className={`w-2.5 h-[2px] rounded-full ${
                        isDaySelected ? 'bg-white/70' : 'bg-zinc-600'
                      }`}
                    />
                  ) : (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isDaySelected
                          ? 'bg-white'
                          : isDayToday
                            ? 'bg-white/80'
                            : 'bg-zinc-600'
                      }`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Aviso discreto do fim do teste PRO */}
      {trialNotice && (
        <section
          aria-label={tr('home:weekly.testePro')}
          className="flex items-center justify-between gap-3 bg-surface-2/80 border-l-2 border-accent-hover rounded-r-xl px-3.5 py-2.5"
        >
          <p className="text-[13px] text-white min-w-0">
            {trialNotice === 'trial_ending'
              ? tr('home:weekly.oTeuTestePro', { value: trialDaysLeft <= 1 ? tr('common:words.hoje') : tr('home:weekly.emDias', { trialDaysLeft: trialDaysLeft }), value2: trialWorkouts > 0 ? tr('home:weekly.fizesteComOPlano', { trialWorkouts: trialWorkouts, value: trialWorkouts === 1 ? tr('common:words.treino') : tr('common:words.treinos') }) : '' })
              : tr('home:weekly.oTeuTestePro2')}
          </p>
          <button
            type="button"
            onClick={() => setUpgradeReason(trialNotice)}
            className="shrink-0 min-h-[36px] tap-44 text-xs font-semibold bg-primary text-app hover:bg-zinc-200 rounded-full px-3.5 cursor-pointer active:scale-[0.98] transition-[background-color,transform] duration-150"
          >
            {trialNotice === 'trial_ending' ? tr('home:weekly.manterPro') : tr('home:weekly.assinarPro')}
          </button>
        </section>
      )}

      {softTrigger === 'streak_shield' && (
        <section aria-label={tr('home:weekly.chamaEmRisco')} className="rounded-2xl bg-surface-2 border border-accent-hover/60 p-4 space-y-3">
          <p className="text-sm text-white">
            <Trans i18nKey="home:weekly.streakShield" values={{ days: tr('home:weekly.dias', { streakAtRisk }) }} components={{ b: <span className="font-semibold tabular-nums" /> }} />
          </p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => { triggerHaptic(10); openSheet('streak_shield'); }} className="min-h-[44px] px-4 rounded-full bg-primary text-app text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform">
              {tr('home:weekly.protegerAChama')}
            </button>
            <button type="button" onClick={() => { triggerHaptic(8); snoozeTrigger('streak_shield'); setShieldSnoozed((n) => n + 1); }} className="min-h-[44px] px-3 rounded-full text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer">
              {tr('home:weekly.agoraNao')}
            </button>
          </div>
        </section>
      )}

      {/* Plano em pausa (lesão ou doença) ou regresso guiado em curso */}
      {(pause?.paused || returnNote) && (
        <section aria-label={tr('home:weekly.estadoDoPlano')} className="flex items-center justify-between gap-3 bg-surface-2/80 border-l-2 border-accent-hover rounded-r-xl px-3.5 py-2.5">
          <p className="text-[13px] text-white min-w-0">
            {pause?.paused
              ? tr('home:weekly.planoEmPausaO', { value: pause.reason === 'illness' ? tr('home:weekly.porDoenca') : tr('home:weekly.porLesao') })
              : returnNote}
          </p>
          {pause?.paused ? (
            <button type="button" onClick={resumeFromPause} className="shrink-0 min-h-[36px] tap-44 text-xs font-semibold bg-primary text-app rounded-full px-3.5 cursor-pointer active:scale-[0.98] transition-transform">
              {tr('home:weekly.retomar')}
            </button>
          ) : (
            <button type="button" onClick={() => setReturnNote('')} className="shrink-0 min-h-[36px] tap-44 text-xs font-semibold text-zinc-400 hover:text-white px-2 cursor-pointer">
              {tr('home:weekly.ok')}
            </button>
          )}
        </section>
      )}

      {/* 2. ÚNICO PROTAGONISTA EM DESTAQUE — PALCO DO TREINO DO DIA */}
      <section aria-label={tr('home:weekly.treinoEmDestaque')} className="space-y-4">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#0E131D] via-[#080A0F] to-[#050608] border border-white/[0.08] border-t-white/[0.14] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3 text-xs text-zinc-400 mb-3">
            <span className="flex items-center gap-2 min-w-0">
              <span className="font-medium text-zinc-300 truncate">
                {/* Feito: o estado ocupa o lugar do dia, para a origem caber inteira */}
                {isSelectedDayCompleted ? originLabel : `${isToday ? tr('home:weekly.treinoDeHoje') : planText(selectedWorkout.name)} · ${originLabel}`}
              </span>
              {isSelectedDayCompleted && (
                <span className="inline-flex items-center gap-1 text-emerald-400 text-[11px] font-semibold shrink-0">
                  <Check className="w-3 h-3 stroke-[2.25]" aria-hidden="true" /> {tr('home:weekly.concluido')}
                </span>
              )}
            </span>

            {!selectedWorkout.isRestDay && durationLabel && (
              <span className="flex items-center gap-1.5 tabular-nums shrink-0 text-zinc-300 font-medium">
                <Clock className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
                {durationLabel}
              </span>
            )}
          </div>

          <h1 className="font-heading font-bold text-3xl sm:text-4xl text-white tracking-[-0.025em] leading-[1.08]">
            {planText(selectedWorkout.title)}
          </h1>

          {focusText && <p className="text-sm text-zinc-400 font-normal mt-2 max-w-xl leading-relaxed line-clamp-3">{focusText}</p>}

          {!selectedWorkout.isRestDay ? (
            <div className="mt-6 space-y-5">
              <div className="flex items-center justify-between gap-3 text-sm text-zinc-400">
                <div className="flex items-center gap-5">
                  <span className="inline-flex items-baseline gap-1.5">
                    <strong className="font-display font-semibold text-white text-[17px] tabular-nums tracking-[-0.02em]">
                      {totalExercisesCount}
                    </strong>
                    <span className="text-[13px] font-medium text-zinc-400">{tr('home:weekly.exercicios')}</span>
                  </span>
                  <span className="w-px h-4 bg-white/[0.12]" aria-hidden />
                  <span className="inline-flex items-baseline gap-1.5">
                    <strong className="font-display font-semibold text-white text-[17px] tabular-nums tracking-[-0.02em]">
                      {totalSetsCount}
                    </strong>
                    <span className="text-[13px] font-medium text-zinc-400">{tr('home:weekly.series')}</span>
                  </span>
                </div>

                {totalExercisesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      if (!showExercisesList) loadExerciseMedia();
                      setShowExercisesList((v) => !v);
                    }}
                    aria-expanded={showExercisesList}
                    className="tap-44 inline-flex items-center gap-1 text-[12px] font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer select-none py-1"
                  >
                    <span>{showExercisesList ? tr('home:weekly.ocultar') : tr('home:weekly.verLista')}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${showExercisesList ? 'rotate-180' : ''}`}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(20);
                  startSelected();
                }}
                className="w-full min-h-[54px] py-3.5 px-6 rounded-full glass-btn-pro font-bold text-[15px] flex items-center justify-center gap-2.5 cursor-pointer select-none"
              >
                <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                <span>{isSelectedDayCompleted ? tr('home:weekly.reverTreino') : tr('home:weekly.iniciarTreino')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(12);
                  onStartWorkout(createFreeWorkout());
                }}
                className="w-full min-h-[44px] py-2 text-center text-[12px] font-medium text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer select-none"
              >
                {tr('home:weekly.iniciarTreinoLivre')}
              </button>

              <AnimatePresence initial={false}>
                {showExercisesList && totalExercisesCount > 0 && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] pt-1">
                      {selectedWorkout.exercises.map((ex, index) => {
                        const formattedIndex = String(index + 1).padStart(2, '0');
                        const hasVideo = hasVerifiedExerciseVideo(ex);
                        return (
                          <button
                            key={ex.id}
                            type="button"
                            onClick={() => {
                              triggerHaptic(8);
                              onViewExercise(ex);
                            }}
                            className="w-full min-h-[52px] py-2.5 px-0.5 hover:bg-white/[0.02] active:bg-white/[0.04] transition-colors cursor-pointer flex items-center justify-between text-left group select-none"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="font-display text-xs font-semibold text-zinc-400 group-hover:text-zinc-200 tabular-nums shrink-0 transition-colors">
                                {formattedIndex}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <h3 className="text-[13px] font-semibold text-zinc-100 group-hover:text-white transition-colors truncate">
                                    {exerciseName(ex.name)}
                                  </h3>
                                  {hasVideo && (
                                    <Play className="w-2.5 h-2.5 fill-current text-zinc-400 shrink-0" aria-hidden="true" />
                                  )}
                                </div>
                                <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                                  {planText(ex.badge) || muscleName(ex.target) || tr('home:weekly.geral')} · {equipmentName(ex.equipment) || tr('home:weekly.livre')}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 pl-3">
                              <span className="font-display font-semibold text-xs text-zinc-300 tabular-nums">
                                {ex.defaultSets} × {planText(ex.suggestedReps)}
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-200 transition-colors" aria-hidden="true" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-4">
              <div className="flex items-center gap-3">
                <Coffee className="w-5 h-5 text-zinc-300 stroke-[1.75] shrink-0" aria-hidden="true" />
                <div>
                  <h4 className="text-xs font-semibold text-white">{tr('home:weekly.diaDeDescanso')}</h4>
                  <p className="text-[12px] text-zinc-400 mt-0.5">{tr('home:weekly.hidrataTeEDorme')}</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                {nextWorkoutDay && nextWorkoutDay.dayId !== selectedWorkout.dayId && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDayId(nextWorkoutDay.dayId);
                      triggerHaptic(12);
                    }}
                    className="flex-1 min-h-[48px] px-4 rounded-full bg-primary text-app font-semibold text-xs hover:bg-zinc-200 active:scale-[0.98] transition-[background-color,transform] duration-150 ease-out flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span className="truncate">{tr('home:weekly.antecipar', { name: planText(nextWorkoutDay.name) })}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onStartWorkout(createFreeWorkout());
                    triggerHaptic(12);
                  }}
                  className="min-h-[48px] px-4 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-100 font-semibold text-xs active:scale-[0.98] transition-[background-color,transform] duration-150 ease-out flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ListPlus className="w-3.5 h-3.5 stroke-[1.75]" aria-hidden="true" />
                  <span>{tr('home:weekly.treinoLivre')}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Briefing diário editorial sem caixa */}
        {isToday && (
          <Suspense fallback={null}>
            <DailyBriefing todayWorkout={selectedWorkout} />
          </Suspense>
        )}

        {isToday && (canUseToday || softTrigger === 'today_adjusted') && (
          <TodayAdjustedCard
            result={todayAdjust}
            canUse={canUseToday}
            onUpgrade={(preview) => openSheet('today_adjusted', { preview })}
            onSnooze={() => {
              snoozeTrigger('today_adjusted');
              setTodaySnoozed((n) => n + 1);
            }}
          />
        )}
      </section>

      {showWeekly && (canUseToday || softTrigger === 'weekly_report' || weekSummary?.sessions > 0) && (
        <WeeklyReport
          summary={weekSummary}
          advice={canUseToday || softTrigger === 'weekly_report' ? weekAdvice : []}
          canUse={canUseToday}
          onUpgrade={() => openSheet('weekly_report')}
          onSnooze={() => {
            snoozeTrigger('weekly_report');
            setWeeklySnoozed((n) => n + 1);
          }}
        />
      )}

      {/* Mesociclo visível: o PRO vê a semana atual; o grátis vê a semana 1 e a prévia das seguintes */}
      {mesocycle && hasAccount && (
        <div id="ab-mesocycle" className="scroll-mt-24">
        <MesocycleCard
          mesocycle={mesocycle}
          weekNumber={meso.weekNumber}
          isDeload={meso.isDeload}
          canUse={canUseMesocycle}
          onOpenReport={mesoReport ? openMesoReport : undefined}
          onUpgrade={(preview) => openSheet('mesocycles', { preview })}
        />
        </div>
      )}

      {/* Modo Futebol: semana à volta do jogo, registo de treinos de equipa e jogos, prevenção */}
      {footballMatchDayId !== null && (
        <Suspense fallback={null}>
          <FootballWeekCard matchDayId={footballMatchDayId} onStartWorkout={onStartWorkout} />
        </Suspense>
      )}

      {/* 3. AVISOS ACIONÁVEIS DE PLANO / DELOAD (só aparecem quando há ação ou ajuste de volume) */}
      {planNotice ? (
      <section aria-label={tr('home:weekly.recomendacoesDoPlano')} className="space-y-3">
        {planNotice === 'volumeNote' && (
          <p role="status" className="rounded-2xl bg-surface-2 border border-white/[0.08] px-4 py-3 text-xs text-zinc-300 leading-relaxed">
            {volumeNote}
          </p>
        )}
        {/* Plano recalculado (corridas registadas, preferências de exercícios, calibração individual) */}
        {planNotice === 'planUpdate' && (
          <div className="rounded-2xl bg-surface-2 border border-white/[0.08] p-4 space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">{tr('home:weekly.planoAtualizadoDisponivel')}</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {tr('home:weekly.ajustadoAsTuasCorridas')}
              </p>
              {planUpdate.notes.length > 0 && (
                <ul className="pt-1 space-y-1">
                  {planUpdate.notes.slice(0, 4).map((note) => (
                    <li key={note} className="text-xs text-zinc-300 leading-relaxed">{note}</li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={applyPlanUpdate}
                className="min-h-[44px] px-4 rounded-full bg-primary text-app text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform"
              >
                {tr('home:weekly.aplicarAoPlano')}
              </button>
              <button
                type="button"
                onClick={skipPlanUpdate}
                className="min-h-[44px] px-3 rounded-full text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
              >
                {tr('home:weekly.manterOAtual')}
              </button>
            </div>
          </div>
        )}

        {/* Reorganizar semana: um treino desta semana ficou por fazer e há um dia livre pela frente */}
        {planNotice === 'reschedule' && (
          <div className="rounded-2xl bg-surface-2 border border-white/[0.08] p-4 space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">{tr('home:weekly.ficouUmTreinoPor')}</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {tr('home:weekly.podePassarParaO', { value: rescheduleTitle ? `${rescheduleTitle} (${WEEKDAY_NAMES[reschedule.fromDayId]})` : tr('home:weekly.oTreinoDe', { value: WEEKDAY_NAMES[reschedule.fromDayId] }), value2: WEEKDAY_NAMES[reschedule.toDayId] })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={acceptReschedule}
                className="min-h-[44px] px-4 rounded-full bg-primary text-app text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform"
              >
                {tr('home:weekly.reorganizarSemana')}
              </button>
              <button
                type="button"
                onClick={dismissReschedule}
                className="min-h-[44px] px-3 rounded-full text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
              >
                {tr('home:weekly.deixarComoEsta')}
              </button>
            </div>
          </div>
        )}
        {planNotice === 'lastMove' && (
          <div role="status" className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 border border-white/[0.08] px-4 py-3">
            <p className="text-xs text-zinc-300">
              {tr('home:weekly.semanaReorganizadaOTreino', { value: WEEKDAY_NAMES[lastMove.fromDayId], value2: WEEKDAY_NAMES[lastMove.toDayId] })}
            </p>
            <button type="button" onClick={undoReschedule} className="shrink-0 min-h-[44px] px-2 text-xs font-semibold text-white cursor-pointer">
              {tr('home:weekly.desfazer')}
            </button>
          </div>
        )}

        {/* Momento de valor (sem PRO): o plano detetou fadiga; o mesociclo ajustaria as próximas semanas */}
        {planNotice === 'plan_adjusted' && (
          <div className="rounded-2xl bg-surface-2 border border-accent-hover/60 p-4 space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">{tr('home:weekly.oTeuPlanoDetetou')}</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {tr('home:weekly.nosUltimosDiasCom', { value: valuePaywall.signals.join(', ') })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  setUpgradeReason('plan_adjusted');
                }}
                className="min-h-[44px] px-4 rounded-full bg-primary text-app text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform"
              >
                {tr('home:weekly.desbloquearMesociclo')}
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  snoozeValuePaywall();
                  setValueSnoozed(true);
                }}
                className="min-h-[44px] px-3 rounded-full text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
              >
                {tr('home:weekly.agoraNao')}
              </button>
            </div>
          </div>
        )}

        {/* Deload reativo: sinais de fadiga acumulada nos últimos 7 dias */}
        {planNotice === 'mesoReport' && (
          <div role="status" className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 border border-white/[0.08] px-4 py-3">
            <p className="text-xs text-zinc-300">
              {tr('home:weekly.mesocicloConcluidoDeConsistencia', { workoutsCompleted: mesoReport.workoutsCompleted, value: mesoReport.workoutsCompleted === 1 ? tr('common:words.treino') : tr('common:words.treinos'), consistencyPct: mesoReport.consistencyPct })}
            </p>
            <button type="button" onClick={openMesoReport} className="shrink-0 min-h-[44px] px-2 text-xs font-semibold text-white cursor-pointer">
              {tr('home:weekly.verResumo')}
            </button>
          </div>
        )}
        {planNotice === 'deload' && (
          <div className="rounded-2xl bg-surface-2 border border-white/[0.08] p-4 space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">{tr('home:weekly.sinaisDeFadigaAcumulada')}</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {tr('home:weekly.nosUltimos7Dias', { value: deloadAdvice.signals.map((sig) => sig.label).join(' e ') })}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={acceptDeload}
                className="min-h-[44px] px-4 rounded-full bg-primary text-app text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform"
              >
                {tr('home:weekly.fazerDeloadEstaSemana')}
              </button>
              <button
                type="button"
                onClick={dismissDeload}
                className="min-h-[44px] px-3 rounded-full text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
              >
                {tr('home:weekly.agoraNao')}
              </button>
            </div>
          </div>
        )}
      </section>
      ) : (
        /* Primeiro acesso: trazer o histórico da Hevy ou da Strong (some quando há treinos) */
        <Suspense fallback={null}>
          <ImportHistoryPrompt />
        </Suspense>
      )}

      {/* 4. MAPA FISIOLÓGICO DE RECUPERAÇÃO MUSCULAR (só com treinos: sem histórico estaria sempre a 100%) */}
      {hasHistory && (
        <Suspense fallback={<div className="h-[340px]" />}>
          <MuscleRecoveryMap />
        </Suspense>
      )}

      {/* 5. HIDRATAÇÃO DIÁRIA & LEMBRETES */}
      <Suspense fallback={null}>
        <HydrationStrip />
      </Suspense>

      {/* 5b. LEMBRETES DIÁRIOS COM TEXTO LIVRE (PRO; no grátis, o convite) */}
      <Suspense fallback={null}>
        <DailyReminders />
      </Suspense>

      {/* 6. BLOCOS DE TREINO (4–8 SEMANAS) COM RELATÓRIO PARTILHÁVEL */}
      {(() => {
        const blockReport = activeBlock
          ? computeBlockReport(activeBlock, { workouts: getWorkoutHistory(), runs: getRunsHistory() })
          : null;
        return (
          <section aria-label={tr('home:weekly.blocosDeTreino')} className="pt-6 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setShowBlockModal(true);
              }}
              className="w-full min-h-[48px] flex items-center justify-between gap-3 text-left group cursor-pointer touch-manipulation"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Layers
                  className={`w-4 h-4 shrink-0 ${blockReport?.isFinished ? 'text-emerald-400' : 'text-zinc-400 group-hover:text-white'}`}
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-white truncate">
                    {activeBlock ? planText(activeBlock.title) : tr('home:weekly.blocosDeTreino')}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-0.5 tabular-nums truncate">
                    {blockReport
                      ? blockReport.isFinished
                        ? tr('home:weekly.blocoConcluidoTreinosVer', { workoutsCompleted: blockReport.workoutsCompleted })
                        : tr('home:weekly.semanaDeConsistencia', { currentWeek: blockReport.currentWeek, totalWeeks: blockReport.totalWeeks, consistencyPct: blockReport.consistencyPct })
                      : tr('home:weekly.jornadasFechadasDe4')}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-[12px] font-medium text-zinc-400 group-hover:text-white shrink-0">
                <span>{activeBlock ? tr('home:weekly.relatorio') : tr('home:weekly.escolher')}</span>
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              </span>
            </button>
          </section>
        );
      })()}

      <Suspense fallback={null}>
        <AnimatePresence>
          {upgradeReason && <ProUpgradeSheet key="pro-upgrade" reason={upgradeReason} onClose={() => setUpgradeReason(null)} />}
          {mesoReportOpen && mesoReport && <MesocycleReportSheet key="meso-report" report={mesoReport} onClose={() => setMesoReportOpen(false)} />}
          {showBlockModal && (
            <TrainingBlockModal
              key="training-block-modal"
              onClose={() => setShowBlockModal(false)}
              onBlockChange={setActiveBlock}
            />
          )}
        </AnimatePresence>
      </Suspense>
    </div>
  );
}
