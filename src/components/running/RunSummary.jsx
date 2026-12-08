import React, { lazy, Suspense } from 'react';
import { Award, Download, RotateCcw, Share2 } from 'lucide-react';
import { downloadGPX, formatDuration } from '../../utils/runningService';
import { evaluateRunAchievements, formatRunRelativeDate, getRunTargetById } from '../../utils/runGoals';
import { triggerHaptic } from '../../utils/audio';
import { Switch } from '../social/ui';
import { detectNewRecords, formatRecordTime } from '../../utils/runRecords';
import { tr } from '../../i18n/tr.js';

const RunningMap = lazy(() => import('../RunningMap'));

/** Resumo pós-corrida estilo Nike Run Club / Strava: mapa-herói, zero caixas redundantes, partilha em 1 toque. */
export default function RunSummary({
  handleResetSession,
  isDark,
  lastCompletedRun,
  canShareWithClub = false,
  onToggleShare,
  runsHistory,
  sessionStatus,
  setSelectedRunForShare
}) {
  if (sessionStatus !== 'completed' || !lastCompletedRun) return null;

  const target = getRunTargetById(lastCompletedRun.targetId);
  const achievement = evaluateRunAchievements(lastCompletedRun, runsHistory, target);
  const newRecords = detectNewRecords(lastCompletedRun, runsHistory);

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Mapa do Percurso em Hero */}
      <div className="relative rounded-3xl overflow-hidden border border-white/[0.08]">
        <Suspense fallback={<div className="h-[280px] w-full bg-surface-2 animate-pulse" />}>
          <RunningMap
            coordinates={lastCompletedRun.coordinates}
            splits={lastCompletedRun.splits}
            isLive={false}
            isDark={isDark}
            height="280px"
          />
        </Suspense>
        <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/[0.1] text-xs font-semibold text-white">
          {tr('running:summary.corridaConcluida', { runRelativeDate: formatRunRelativeDate(lastCompletedRun.date || lastCompletedRun.timestamp) })}
        </div>
      </div>

      {/* Conquista + Distância Herói sobre OLED preto */}
      <div className="space-y-2">
        {achievement.badgeLabel && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/60 border border-accent-hover text-white text-xs font-semibold">
            <Award className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            {achievement.badgeLabel}
          </span>
        )}

        <div className="flex items-baseline gap-2">
          <span className="font-display font-bold text-5xl sm:text-6xl tracking-[-0.03em] text-white tabular-nums">
            {Number(lastCompletedRun.distanceKm).toFixed(2)}
          </span>
          <span className="text-xl font-medium text-zinc-400">{tr('running:summary.km')}</span>
        </div>

        {newRecords.length > 0 && (
          <ul className="space-y-1 pt-1">
            {newRecords.map((r) => (
              <li key={r.id} className="flex items-baseline gap-2 text-sm tabular-nums">
                <span className="font-semibold text-white">
                  {r.previousSeconds === null ? tr('running:summary.primeiroRegisto', { label: r.label }) : tr('running:summary.recorde', { label: r.label })}
                </span>
                <span className="font-display font-semibold text-white">{formatRecordTime(r.seconds)}</span>
                {r.previousSeconds !== null && (
                  <span className="text-xs text-emerald-300">−{formatRecordTime(r.previousSeconds - r.seconds)}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Métricas em texto corrido tabular (sem caixas aninhadas) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-5 gap-x-6 py-4 border-y border-white/[0.08]">
        <div>
          <span className="text-xs text-zinc-400 block">{tr('running:summary.ritmoMedio')}</span>
          <span className="font-display text-xl font-semibold tracking-[-0.02em] text-white tabular-nums mt-0.5 block">
            {lastCompletedRun.avgPace}
          </span>
        </div>

        <div>
          <span className="text-xs text-zinc-400 block">{tr('running:summary.tempo')}</span>
          <span className="font-display text-xl font-semibold tracking-[-0.02em] text-white tabular-nums mt-0.5 block">
            {formatDuration(lastCompletedRun.durationSeconds)}
          </span>
        </div>

        <div>
          <span className="text-xs text-zinc-400 block">{tr('running:summary.calorias')}</span>
          <span className="font-display text-xl font-semibold tracking-[-0.02em] text-white tabular-nums mt-0.5 block">
            {lastCompletedRun.calories} <span className="text-xs font-medium text-zinc-400">{tr('running:summary.kcal')}</span>
          </span>
        </div>

        <div>
          <span className="text-xs text-zinc-400 block">{tr('running:summary.velocidade')}</span>
          <span className="font-display text-xl font-semibold tracking-[-0.02em] text-white tabular-nums mt-0.5 block">
            {lastCompletedRun.avgSpeedKmh} <span className="text-xs font-medium text-zinc-400">{tr('running:summary.kmH')}</span>
          </span>
        </div>

        {Boolean(lastCompletedRun.vo2Max) && (
          <div className="col-span-2 sm:col-span-4 pt-3 border-t border-white/[0.06] flex items-baseline justify-between">
            <span className="text-xs text-zinc-400">{tr('running:summary.capacidadeAerobicaEstimadaVo2')}</span>
            <span className="font-display text-base font-semibold text-white tabular-nums">
              {lastCompletedRun.vo2Max} <span className="text-xs font-medium text-zinc-400">{tr('running:summary.mlKgMin')}</span>
            </span>
          </div>
        )}
      </div>

      {/* Parciais por km (lista limpa) */}
      {lastCompletedRun.splits && lastCompletedRun.splits.length > 0 && (
        <div className="space-y-2">
          <span className="text-xs font-semibold text-zinc-400 block">
            {tr('running:summary.parciaisPorKm')}
          </span>
          <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] max-h-44 overflow-y-auto">
            {lastCompletedRun.splits.map((s) => (
              <div
                key={s.km}
                className="flex items-center justify-between text-xs py-2.5 font-display tabular-nums"
              >
                <span className="font-bold text-white">{tr('running:summary.km2', { km: s.km })}</span>
                <span className="text-zinc-200">{s.pace || s.paceStr}</span>
                <span className="text-zinc-400">{formatDuration(s.durationSeconds)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Partilha com o Clube: amigos veem km, ritmo e o percurso sem as pontas */}
      {canShareWithClub && onToggleShare && !lastCompletedRun.isSimulation && (
        <div className="flex items-center justify-between gap-4 py-1">
          <div className="min-w-0">
            <span className="text-sm font-semibold text-white block">{tr('running:summary.partilharComOClube')}</span>
            <span className="text-xs text-zinc-400 block mt-0.5">
              {tr('running:summary.amigosVeemKmRitmo')}
            </span>
          </div>
          <Switch
            checked={Boolean(lastCompletedRun.isShared)}
            onChange={onToggleShare}
            label={tr('running:summary.partilharEstaCorridaCom')}
          />
        </div>
      )}

      {/* Ações finais */}
      <div className="space-y-3 pt-1">
        <button
          type="button"
          onClick={() => {
            setSelectedRunForShare(lastCompletedRun);
            triggerHaptic(15);
          }}
          className="w-full min-h-[54px] px-5 rounded-full bg-primary text-app hover:bg-zinc-200 font-semibold text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-[background-color,transform] duration-150 ease-out cursor-pointer"
        >
          <Share2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          <span>{tr('running:summary.partilharCorrida')}</span>
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleResetSession}
            className="min-h-[48px] px-4 rounded-full bg-transparent border border-white/[0.1] hover:border-white/[0.2] text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-[border-color,transform] duration-150 ease-out cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
            <span>{tr('running:summary.novaCorrida')}</span>
          </button>

          {lastCompletedRun.coordinates && lastCompletedRun.coordinates.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(15);
                downloadGPX(lastCompletedRun.coordinates, `corrida_${lastCompletedRun.date?.split('T')[0] || 'ab_fitness'}`);
              }}
              className="min-h-[48px] px-4 rounded-full bg-transparent border border-white/[0.1] hover:border-white/[0.2] text-zinc-200 hover:text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-[border-color,color,transform] duration-150 ease-out cursor-pointer"
            >
              <Download className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{tr('running:summary.exportarGpx')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResetSession}
              className="min-h-[48px] px-4 rounded-full bg-transparent border border-white/[0.1] hover:border-white/[0.2] text-zinc-200 font-semibold text-sm cursor-pointer"
            >
              {tr('running:summary.concluir')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
