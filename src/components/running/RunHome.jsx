import React, { useEffect, useMemo, useState } from 'react';
import { Trans } from 'react-i18next';
import { AlertTriangle, Download, MoreHorizontal, Play, Share2, Trash2 } from 'lucide-react';
import { downloadGPX, formatDuration } from '../../utils/runningService';
import {
  RUN_TARGETS,
  computeWeeklyRunProgress,
  formatRunRelativeDate,
  getNextWeeklyGoal,
  recommendRunSessionType
} from '../../utils/runGoals';
import { triggerHaptic } from '../../utils/audio';
import { isNativeApp } from '../../platform/native.js';
import useMuscleRecovery from '../../hooks/useMuscleRecovery';
import { getLocalCustomPlan } from '../../services/workoutService';
import { WEEKLY_SCHEDULE } from '../../data/workouts';
import { exerciseTargetsRegion } from '../../data/muscleRegions';
import { GUIDED_SESSION_ORDER, buildGuidedTarget, describeGuidedTarget, guidedTypeFromTargetId } from '../../utils/runSessions';
import { useAuth } from '../../context';
import { paceZones, paceLineFor, parseTimeInput, normalizeManualRef } from '../../utils/paceRecalibration';
import { readPaceRef, savePaceRef } from './runPrefs';
import { predictRaces } from '../../utils/forecasts';
import { canShowTrigger, markTriggerShown, snoozeTrigger } from '../../utils/paywallCadence';
import { FREE_RACE_DISTANCES } from '../../utils/proFeatures';
import { useProPaywall } from '../../hooks/useProPaywall';
import { RECORD_DISTANCES, computePersonalRecords, formatRecordTime } from '../../utils/runRecords';
import { challengeProgress, computeMonthKm, monthLabel } from '../../utils/runChallenge';
import RacePlanSection from './RacePlanSection';
import LiveShareRow from './LiveShareRow';
import { tr } from '../../i18n/tr.js';

/** Ecrã inicial de Corrida: progresso semanal editorial, objetivo em 1 toque, arranque limpo e histórico sem caixas. */
export default function RunHome({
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
}) {
  const [openMenuRunId, setOpenMenuRunId] = useState(null);
  const [confirmDeleteRunId, setConfirmDeleteRunId] = useState(null);
  const [showGuided, setShowGuided] = useState(false);
  const { hasProAccess } = useAuth();
  const { openSheet } = useProPaywall();
  // Voz estruturada (limiar, intervalados, longão) é PRO; Z2 e as sessões dos planos 5K/10K ficam grátis
  // Ritmos que recalibram (PRO): zonas pelo melhor 5/10 km recente
  // Sem 5/10 km recente, as zonas podem vir de um tempo de referência escrito pelo atleta
  const [paceRef, setPaceRef] = useState(() => readPaceRef());
  const [refOpen, setRefOpen] = useState(false);
  const [refKm, setRefKm] = useState(() => readPaceRef()?.km || 5);
  const [refText, setRefText] = useState('');
  const [refError, setRefError] = useState(false);
  const zones = useMemo(() => (hasProAccess ? paceZones(runsHistory, { manual: paceRef }) : null), [hasProAccess, runsHistory, paceRef]);
  const saveRef = () => {
    const ref = normalizeManualRef({ km: refKm, seconds: parseTimeInput(refText) });
    if (!ref) {
      setRefError(true);
      triggerHaptic([8, 40, 8]);
      return;
    }
    triggerHaptic(10);
    savePaceRef(ref);
    setPaceRef(ref);
    setRefOpen(false);
    setRefError(false);
  };
  const paceLine = selectedTarget?.guided ? paceLineFor(selectedTarget.guided, zones) : '';
  const [teaserSnoozed, setTeaserSnoozed] = useState(false);
  const raceTeaser = useMemo(() => {
    if (hasProAccess || teaserSnoozed || isSimulation) return null;
    const realRuns = (runsHistory || []).filter((r) => !r?.isSimulation);
    if (realRuns.length < 3 || (racePlanConfig && !FREE_RACE_DISTANCES.includes(racePlanConfig.raceId))) return null;
    if (!canShowTrigger('race_plan', { sessions: realRuns.length })) return null;
    const p = predictRaces(realRuns);
    return p?.half ? p : null;
  }, [hasProAccess, teaserSnoozed, isSimulation, runsHistory, racePlanConfig]);
  useEffect(() => {
    if (raceTeaser) markTriggerShown('race_plan');
  }, [raceTeaser]);
  const isProSession = (t) => !hasProAccess && Boolean(t?.guided) && !['z2_easy', 'run_walk'].includes(guidedTypeFromTargetId(t.id));
  const [todayDayId] = useState(() => new Date().getDay());
  const records = useMemo(() => computePersonalRecords(runsHistory), [runsHistory]);
  const guidedOptions = useMemo(
    () => GUIDED_SESSION_ORDER.map((id) => buildGuidedTarget(id, { weeklyGoalKm })),
    [weeklyGoalKm]
  );
  const recovery = useMuscleRecovery();

  const hybridRunSuggestion = useMemo(() => {
    const legIds = ['quadriceps', 'posteriores', 'gemeos'];
    const legFatiguePct = legIds.reduce(
      (max, id) => Math.max(max, Number(recovery.muscles?.[id]?.fatigue) || 0),
      0
    );
    const schedule = getLocalCustomPlan() || WEEKLY_SCHEDULE;
    const todayPlan = schedule.find((d) => d.dayId === todayDayId);
    const exercises = Array.isArray(todayPlan?.exercises) ? todayPlan.exercises : [];
    const isLegDayToday = !todayPlan?.isRestDay && exercises.some((ex) =>
      legIds.some((id) => exerciseTargetsRegion(ex, id))
    );
    return {
      ...recommendRunSessionType({ legFatiguePct, isLegDayToday }),
      legFatiguePct: Math.round(legFatiguePct),
      isLegDayToday
    };
  }, [recovery.muscles, todayDayId]);

  if (sessionStatus !== 'idle') return null;

  const weekly = computeWeeklyRunProgress(runsHistory, weeklyGoalKm);
  const monthChallenge = challengeProgress(computeMonthKm(runsHistory));

  return (
    <div className="space-y-8 pb-6">
      {/* 1. Progresso Semanal Editorial (diretamente no OLED preto, sem caixa SaaS) */}
      <div className="space-y-3">
        <div className="flex items-end justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-zinc-400 block">
              {tr('running:home.estaSemana')}
            </span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="font-display font-bold text-4xl sm:text-5xl text-white tabular-nums tracking-[-0.03em]">
                {weekly.weekKm.toFixed(1)}
              </span>
              <span className="text-base font-medium text-zinc-400">
                {tr('running:home.km')}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = getNextWeeklyGoal(weekly.goalKm);
              setWeeklyGoalKm(next);
              triggerHaptic(8);
            }}
            className="min-h-[44px] px-3.5 rounded-full glass-btn text-xs font-semibold text-zinc-100 cursor-pointer shrink-0 tabular-nums"
            title={tr('system:run.goalHint')}
          >
            {tr('running:home.metaKm', { goalKm: weekly.goalKm })}
          </button>
        </div>

        {/* Barra de progresso fina */}
        <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              weekly.goalReached ? 'bg-emerald-400' : 'bg-white'
            }`}
            style={{ width: `${Math.max(weekly.weekKm > 0 ? 4 : 0, weekly.pct)}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className={weekly.goalReached ? 'text-emerald-300 font-medium' : 'text-zinc-400'}>
            {weekly.motivationLine}
          </p>
          {totalKmsAccumulated > 0 && (
            <span className="text-zinc-400 tabular-nums">
              {tr('running:home.totalKm', { value: totalKmsAccumulated.toFixed(0), length: runsHistory.length, value2: runsHistory.length === 1 ? tr('running:home.corrida') : tr('running:home.corridas') })}
            </span>
          )}
        </div>

        {monthChallenge.km > 0 && (
          <p className="text-xs text-zinc-400 tabular-nums">
            <Trans i18nKey="running:home.desafioDeC0Km" values={{ monthLabel: monthLabel(), value: monthChallenge.km.toLocaleString(tr('common:localeTag'), { maximumFractionDigits: 1 }), value2: monthChallenge.next ? tr('running:home.faltamKmParaKm', { value: monthChallenge.remaining.toLocaleString(tr('common:localeTag'), { maximumFractionDigits: 1 }), next: monthChallenge.next }) : tr('running:home.todosOsNiveisFeitos') }} components={{ c0: <span className="text-white font-semibold" /> }} />
          </p>
        )}

        {/* Sugestão Híbrida (Força + Corrida sem conflito) */}
        {!recovery.loading && (() => {
          const suggested = buildGuidedTarget(hybridRunSuggestion.id, { weeklyGoalKm });
          const isSelected = suggested && selectedTarget?.id === suggested.id;
          return (
            <div className="pl-3 py-1 border-l-2 border-white/30 flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <p className="text-[12px] font-semibold text-white">
                  {tr('running:home.sugestaoHibridaHoje', { label: hybridRunSuggestion.label })}
                </p>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  {hybridRunSuggestion.desc}
                </p>
              </div>
              {suggested && !isSelected && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(8);
                    if (isProSession(suggested)) {
                      openSheet('structured_voice');
                      return;
                    }
                    setSelectedTarget(suggested);
                  }}
                  className="min-h-[44px] px-3.5 rounded-full glass-btn text-xs font-semibold text-zinc-100 cursor-pointer shrink-0"
                >
                  {tr('running:home.guiarSessao')}
                </button>
              )}
            </div>
          );
        })()}
      </div>

      {/* Gatilho 4 (grátis, cadência): a previsão da meia pelo melhor 5/10 km, depois de 3 corridas */}
      {raceTeaser && (
        <div className="pl-3 py-1 border-l-2 border-accent-hover flex items-center justify-between gap-3">
          <p className="text-[12px] text-zinc-300 leading-relaxed min-w-0">
            <Trans i18nKey="running:home.peloTeuRitmoA" values={{ recordTime: formatRecordTime(raceTeaser.half) }} components={{ c0: <span className="text-white font-semibold tabular-nums" /> }} />
          </p>
          <div className="flex items-center shrink-0">
            <button type="button" onClick={() => { triggerHaptic(8); openSheet('race_plan'); }} className="min-h-[44px] px-3 text-xs font-semibold text-white cursor-pointer">
              {tr('running:home.prepararAMeia')}
            </button>
            <button type="button" aria-label={tr('running:home.agoraNao')} onClick={() => { snoozeTrigger('race_plan'); setTeaserSnoozed(true); }} className="min-h-[44px] min-w-[44px] text-xs text-zinc-500 cursor-pointer">
              {tr('running:home.agoraNao')}
            </button>
          </div>
        </div>
      )}

      {/* Plano de prova (5K a maratona) com a semana atual */}
      <RacePlanSection
        config={racePlanConfig}
        setConfig={setRacePlanConfig}
        runsHistory={runsHistory}
        selectedTarget={selectedTarget}
        setSelectedTarget={setSelectedTarget}
        legsTired={!recovery.loading && hybridRunSuggestion.id === 'z2_easy'}
      />

      {/* 2. Seletor de Objetivo + Botão Herói de Arranque */}
      <div className="space-y-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="radiogroup" aria-label={tr('running:home.objetivoDaCorrida')}>
          {RUN_TARGETS.map((t) => {
            const active = (selectedTarget?.id || 'free') === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  triggerHaptic(8);
                  setSelectedTarget(t);
                }}
                className={`min-h-[44px] px-4 rounded-full border text-xs font-semibold whitespace-nowrap transition-[background-color,border-color,color] duration-150 cursor-pointer ${
                  active
                    ? 'bg-pro/15 border-pro text-white'
                    : 'bg-transparent border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/[0.16]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setShowGuided((v) => !v);
            }}
            aria-expanded={showGuided || Boolean(selectedTarget?.guided)}
            className="min-h-[44px] inline-flex items-center text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer py-1"
          >
            {tr('running:home.sessoesGuiadasPorVoz')}
          </button>
          {(showGuided || selectedTarget?.guided) && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="radiogroup" aria-label={tr('running:home.sessaoGuiada')}>
              {guidedOptions.map((t) => {
                const active = selectedTarget?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      triggerHaptic(8);
                      if (!active && isProSession(t)) {
                        openSheet('structured_voice');
                        return;
                      }
                      setSelectedTarget(active ? RUN_TARGETS[0] : t);
                    }}
                    className={`min-h-[44px] px-4 rounded-full border text-xs font-semibold whitespace-nowrap transition-[background-color,border-color,color] duration-150 cursor-pointer ${
                      active
                        ? 'bg-pro/15 border-pro text-white'
                        : 'bg-transparent border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/[0.16]'
                    }`}
                  >
                    {t.label}
                    {isProSession(t) && <span className="ml-1.5 text-[10px] font-bold tracking-wider text-zinc-500">{tr('running:home.pro')}</span>}
                  </button>
                );
              })}
            </div>
          )}
          {selectedTarget?.guided && (
            <p className="text-xs text-zinc-400 leading-relaxed">{describeGuidedTarget(selectedTarget)}</p>
          )}
          {selectedTarget?.guided && hasProAccess && paceLine && (
            <p className="text-xs text-zinc-200 leading-relaxed tabular-nums">{paceLine}</p>
          )}
          {selectedTarget?.guided && hasProAccess && (!zones || zones.manual) && !refOpen && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setRefOpen(true);
              }}
              className="min-h-[44px] text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
            >
              {tr('running:recal.definirTempo')}
            </button>
          )}
          {refOpen && (
            <div className="space-y-2 border-y border-white/[0.06] py-3">
              <span className="text-xs font-medium text-zinc-400 block">{tr('running:recal.tempoDeReferencia')}</span>
              <div className="flex items-center gap-1.5">
                {[5, 10].map((km) => (
                  <button
                    key={km}
                    type="button"
                    aria-pressed={refKm === km}
                    onClick={() => setRefKm(km)}
                    className={`min-h-[44px] px-4 rounded-full border text-xs font-semibold cursor-pointer ${
                      refKm === km ? 'bg-white border-white text-black' : 'border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    {km} {tr('running:home.km')}
                  </button>
                ))}
                <input
                  type="text"
                  inputMode="numeric"
                  value={refText}
                  placeholder={refKm === 5 ? '25:30' : '52:00'}
                  aria-label={tr('running:recal.tempoDeReferencia')}
                  aria-invalid={refError}
                  onChange={(e) => {
                    setRefText(e.target.value);
                    setRefError(false);
                  }}
                  className="flex-1 min-w-0 min-h-[44px] px-4 rounded-full bg-surface-2 border border-white/[0.08] text-white text-base sm:text-sm tabular-nums"
                />
                <button type="button" onClick={saveRef} className="min-h-[44px] px-4 rounded-full bg-primary text-app text-xs font-semibold cursor-pointer">
                  {tr('running:recal.guardar')}
                </button>
              </div>
              <p className={`text-xs ${refError ? 'text-rose-300' : 'text-zinc-400'}`}>
                {refError ? tr('running:recal.tempoInvalido') : tr('running:recal.tempoDeReferenciaDica')}
              </p>
            </div>
          )}
          {!isSimulation && <LiveShareRow />}
        </div>

        {(gpsError || permissionState === 'denied') && !isSimulation && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-200 text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-red-300">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{gpsError || (isNativeApp() ? tr('running:home.localizacaoDesativadaParaA') : tr('running:home.localizacaoBloqueadaNoNavegador'))}</span>
            </div>
            <p className="text-zinc-300 leading-relaxed">
              {isNativeApp() ? (
                <>
                  <Trans i18nKey="running:home.noIphoneC0Definicoes" components={{ c0: <em /> }} />
                </>
              ) : (
                <>
                  <Trans i18nKey="running:home.noIphoneC0Definicoes2" components={{ c0: <em />, c1: <em /> }} />
                </>
              )}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={handleRequestStartRun}
          className="w-full min-h-[58px] py-4 px-6 rounded-full glass-btn-pro font-bold text-base flex items-center justify-center gap-2.5 cursor-pointer"
        >
          <Play className="w-5 h-5 fill-current" aria-hidden="true" />
          <span>
            {selectedTarget && selectedTarget.type !== 'free'
              ? tr('running:home.comecar', { label: selectedTarget.label })
              : tr('running:home.comecarCorrida')}
          </span>
        </button>
      </div>

      {/* Recordes pessoais automáticos (melhor esforço nos parciais por km) */}
      {Object.keys(records).length > 0 && (
        <div className="space-y-2">
          <h2 className="font-heading text-base font-bold text-white tracking-tight">{tr('running:home.recordes')}</h2>
          <dl className="grid grid-cols-3 sm:grid-cols-5 gap-y-3 gap-x-4 py-3 border-y border-white/[0.06]">
            {RECORD_DISTANCES.filter((d) => records[d.id]).map((d) => (
              <div key={d.id}>
                <dt className="text-xs text-zinc-400">{d.label}</dt>
                <dd className="font-display text-lg font-semibold text-white tabular-nums tracking-[-0.02em] mt-0.5">
                  {formatRecordTime(records[d.id].seconds)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {/* 3. Histórico Recente (Editorial, sem paredes de caixas cinzentas) */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-base font-bold text-white tracking-tight">
            {tr('running:home.ultimasCorridas')}
          </h2>
          {runsHistory.length > 0 && (
            <span className="text-xs text-zinc-400 tabular-nums">
              {runsHistory.length}
            </span>
          )}
        </div>

        {runsHistory.length === 0 ? (
          <p className="py-6 text-sm text-zinc-400 border-t border-white/[0.06]">
            {tr('running:home.aindaSemCorridasA')}
          </p>
        ) : (
          <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
            {runsHistory.map((run) => {
              const menuOpen = openMenuRunId === run.id;
              return (
                <li
                  key={run.id}
                  onClick={() => setSelectedRunForShare(run)}
                  className="py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors cursor-pointer relative"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display font-semibold text-lg text-white tabular-nums tracking-[-0.02em]">
                        {Number(run.distanceKm).toFixed(2)}
                        <span className="text-xs font-medium text-zinc-400 ml-1">{tr('running:home.km')}</span>
                      </span>
                      <span className="text-xs text-zinc-400">
                        · {formatRunRelativeDate(run.date || run.timestamp)}
                      </span>
                      {run.isSimulation && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-zinc-300 font-medium">
                          {tr('running:home.passadeira')}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5 tabular-nums">
                      <span>{run.avgPace}</span>
                      <span>·</span>
                      <span>{formatDuration(run.durationSeconds)}</span>
                      <span>·</span>
                      <span>{tr('running:home.kcal', { calories: run.calories })}</span>
                    </div>
                  </div>

                  <div className="flex items-center shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(8);
                        setConfirmDeleteRunId(null);
                        setOpenMenuRunId(menuOpen ? null : run.id);
                      }}
                      className="min-h-[44px] min-w-[44px] rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer"
                      aria-label={tr('running:home.maisOpcoes')}
                      aria-expanded={menuOpen}
                      title={tr('running:home.maisOpcoes')}
                    >
                      <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {menuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-12 z-20 min-w-[176px] rounded-2xl bg-surface-2 border border-white/[0.12] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.75)] space-y-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(10);
                          setOpenMenuRunId(null);
                          setSelectedRunForShare(run);
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{tr('running:home.partilharCartao')}</span>
                      </button>
                      {run.coordinates && run.coordinates.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic(12);
                            setOpenMenuRunId(null);
                            downloadGPX(run.coordinates, `corrida_${run.date?.split('T')[0] || 'ab_fitness'}`);
                          }}
                          className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{tr('running:home.exportarGpx')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          if (confirmDeleteRunId !== run.id) {
                            triggerHaptic(8);
                            setConfirmDeleteRunId(run.id);
                            return;
                          }
                          setConfirmDeleteRunId(null);
                          setOpenMenuRunId(null);
                          handleDeleteRun(e, run.id);
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{confirmDeleteRunId === run.id ? tr('running:home.confirmarEliminacao') : tr('running:home.eliminarRegisto')}</span>
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* 4. Opção discreta de Passadeira / Simulação (fora do foco principal) */}
      <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
        <button
          type="button"
          onClick={() => {
            setIsSimulation(!isSimulation);
            triggerHaptic(10);
          }}
          className="min-h-[44px] inline-flex items-center hover:text-zinc-200 transition-colors cursor-pointer py-1"
        >
          {isSimulation ? tr('running:home.sairDoModoPassadeira') : tr('running:home.correrSemGpsModo')}
        </button>

        {isSimulation && (
          <button
            type="button"
            onClick={() => {
              setSimulationMode((prev) => (prev === 'normal' ? 'noisy' : 'normal'));
              triggerHaptic(8);
            }}
            className="min-h-[44px] inline-flex items-center text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer py-1"
          >
            {tr('running:home.perfil', { value: simulationMode === 'noisy' ? tr('running:home.variacaoAlta') : tr('running:home.estavel') })}
          </button>
        )}
      </div>
    </div>
  );
}
