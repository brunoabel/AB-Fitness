import React, { useEffect, useMemo, useState } from 'react';
import { useOverlay } from '../../hooks/useOverlay';
import { Layers, RotateCcw, Share2, Sparkles, X } from 'lucide-react';
import {
  TRAINING_BLOCKS,
  getActiveBlock,
  startTrainingBlock,
  completeActiveBlock,
  clearActiveBlock,
  computeBlockReport,
  getCompletedBlocks
} from '../../utils/trainingBlocks';
import { buildBlockReportCard, shareBlockReportCard } from '../../utils/blockReportCard';
import { useAuth } from '../../context';
import { useProPaywall } from '../../hooks/useProPaywall';
import { getWorkoutHistory, getRunsHistory } from '../../utils/storage';
import { sound, triggerHaptic } from '../../utils/audio';
import { exerciseName, planText } from '../../i18n/exerciseNames.js';
import { tr, decimalMark } from '../../i18n/tr.js';

const VARIANTS = [
  { id: 'card', label: tr('workout:blocks.cartao') },
  { id: 'sticker-white', label: tr('workout:blocks.stickerClaro') },
  { id: 'sticker-dark', label: tr('workout:blocks.stickerEscuro') }
];

export default function TrainingBlockModal({ onClose, onBlockChange }) {
  useOverlay(onClose);
  const { hasProAccess } = useAuth();
  const { openSheet } = useProPaywall();
  const [activeBlock, setActiveBlock] = useState(() => getActiveBlock());
  const [completedBlocks, setCompletedBlocks] = useState(() => getCompletedBlocks());
  const [pickingNew, setPickingNew] = useState(() => !getActiveBlock());
  const [variant, setVariant] = useState('card');
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewBlob, setPreviewBlob] = useState(null);

  const report = useMemo(() => {
    if (!activeBlock) return null;
    return computeBlockReport(activeBlock, {
      workouts: getWorkoutHistory(),
      runs: getRunsHistory()
    });
  }, [activeBlock]);

  useEffect(() => {
    let alive = true;
    let currentUrl = null;
    if (!report || pickingNew) {
      return undefined;
    }
    buildBlockReportCard(report, variant)
      .then((blob) => {
        if (!alive || !blob) return;
        currentUrl = URL.createObjectURL(blob);
        setPreviewBlob(blob);
        setPreviewUrl(currentUrl);
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [report, variant, pickingNew]);

  const activePreviewUrl = !report || pickingNew ? null : previewUrl;

  const handleStart = (blockId) => {
    triggerHaptic([12, 30, 12]);
    sound.playSuccess();
    const created = startTrainingBlock(blockId);
    setActiveBlock(created);
    setPickingNew(false);
    onBlockChange?.(created);
  };

  const handleComplete = () => {
    triggerHaptic([15, 40, 20]);
    sound.playSuccess();
    completeActiveBlock({ workouts: getWorkoutHistory(), runs: getRunsHistory() });
    setActiveBlock(null);
    setCompletedBlocks(getCompletedBlocks());
    setPickingNew(true);
    onBlockChange?.(null);
  };

  const handleClear = () => {
    triggerHaptic(8);
    clearActiveBlock();
    setActiveBlock(null);
    setPickingNew(true);
    onBlockChange?.(null);
  };

  const handleShare = async () => {
    triggerHaptic(12);
    const blob = previewBlob || (report ? await buildBlockReportCard(report, variant) : null);
    if (blob) await shareBlockReportCard(blob);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr('workout:blocks.blocosDeTreino')}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-app sm:bg-surface border-t sm:border border-white/[0.1] rounded-t-3xl sm:rounded-3xl max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] sm:max-h-[90dvh] flex flex-col overflow-hidden"
      >
        <header className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Layers className="w-4 h-4 text-white shrink-0" strokeWidth={1.9} aria-hidden="true" />
            <h2 className="font-heading text-base font-bold text-white truncate">
              {pickingNew ? tr('workout:blocks.blocosDeTreino4') : planText(activeBlock?.title) || tr('workout:blocks.relatorioDoBloco')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('workout:blocks.fechar')}
            className="min-w-[44px] min-h-[44px] rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] space-y-5">
          {pickingNew || !report ? (
            <div className="space-y-3">
              <p className="text-xs text-zinc-400 leading-relaxed">
                {tr('workout:blocks.treinaComInicioMeio')}
              </p>

              <div className="divide-y divide-white/[0.07] border-y border-white/[0.08]">
                {TRAINING_BLOCKS.map((b) => {
                  const isCurrent = activeBlock?.blockId === b.id;
                  return (
                    <div key={b.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-white truncate">{planText(b.title)}</h3>
                          <span className="text-[11px] font-medium text-zinc-400 tabular-nums shrink-0">
                            {tr('workout:blocks.sem', { weeks: b.weeks })}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 mt-0.5">{planText(b.subtitle)}</p>
                        <p className="text-[11px] text-zinc-400 mt-1 tabular-nums">
                          {tr('workout:blocks.treinosSem', { targetWorkoutsPerWeek: b.targetWorkoutsPerWeek, value: b.targetRunsPerWeek > 0 ? tr('workout:blocks.corridasSem', { targetRunsPerWeek: b.targetRunsPerWeek }) : '' })}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleStart(b.id)}
                        className={`min-h-[44px] px-4 rounded-full text-xs font-semibold shrink-0 cursor-pointer active:scale-[0.97] transition-transform ${
                          isCurrent
                            ? 'bg-accent text-white border border-accent-hover'
                            : 'bg-primary text-app hover:bg-zinc-200'
                        }`}
                      >
                        {isCurrent ? tr('workout:blocks.ativo') : tr('workout:blocks.iniciar')}
                      </button>
                    </div>
                  );
                })}
              </div>

              {activeBlock && (
                <button
                  type="button"
                  onClick={() => setPickingNew(false)}
                  className="w-full min-h-[44px] rounded-full bg-white/[0.05] text-xs font-semibold text-zinc-200 hover:bg-white/[0.09] cursor-pointer"
                >
                  {tr('workout:blocks.voltarAoRelatorioDo')}
                </button>
              )}

              {completedBlocks.length > 0 && (
                <div className="pt-2 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    {tr('workout:blocks.blocosConcluidos', { length: completedBlocks.length })}
                  </p>
                  <div className="space-y-1.5">
                    {completedBlocks.slice(0, 3).map((cb) => (
                      <div key={cb.uid} className="flex items-center justify-between text-xs text-zinc-400 py-1 border-b border-white/[0.05]">
                        <span className="text-zinc-200 font-medium truncate">{planText(cb.title)}</span>
                        <span className="tabular-nums shrink-0">
                          {tr('workout:blocks.treinos', { value: cb.summary?.workoutsCompleted || 0, value2: cb.summary?.consistencyPct || 0 })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Progresso no bloco */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">
                    {report.isFinished ? tr('workout:blocks.semanasConcluidas', { totalWeeks: report.totalWeeks }) : tr('workout:blocks.semanaDe', { currentWeek: report.currentWeek, totalWeeks: report.totalWeeks })}
                  </span>
                  <span className="text-zinc-400 tabular-nums">
                    {activeBlock.startDate} → {activeBlock.endDate}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${report.isFinished ? 'bg-emerald-400' : 'bg-accent-hover'}`}
                    style={{ width: `${Math.min(100, Math.round((report.daysElapsed / report.totalDays) * 100))}%` }}
                  />
                </div>
              </div>

              {/* Métricas em grelha minimalista sem caixas */}
              <div className="grid grid-cols-3 divide-x divide-white/[0.08] border-y border-white/[0.08] py-3 text-center">
                <div>
                  <span className="text-[11px] text-zinc-400 uppercase block">{tr('workout:blocks.treinos2')}</span>
                  <strong className="font-display text-lg font-bold text-white tabular-nums">
                    {report.workoutsCompleted}/{report.targetWorkouts}
                  </strong>
                </div>
                <div>
                  <span className="text-[11px] text-zinc-400 uppercase block">{tr('workout:blocks.consistencia')}</span>
                  <strong className="font-display text-lg font-bold text-white tabular-nums">
                    {report.consistencyPct}%
                  </strong>
                </div>
                <div>
                  <span className="text-[11px] text-zinc-400 uppercase block">
                    {report.totalRunKm > 0 ? tr('workout:blocks.corrida') : tr('workout:blocks.tonelagem')}
                  </span>
                  <strong className="font-display text-lg font-bold text-white tabular-nums">
                    {report.totalRunKm > 0
                      ? `${String(report.totalRunKm).replace('.', decimalMark())} km`
                      : report.totalVolumeKg >= 1000
                        ? `${(report.totalVolumeKg / 1000).toFixed(1).replace('.', decimalMark())} t`
                        : `${report.totalVolumeKg} kg`}
                  </strong>
                </div>
              </div>

              {/* Top evoluções */}
              {report.topProgressions.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>{tr('workout:blocks.evolucaoDeForcaNo')}</span>
                  </p>
                  {!hasProAccess && (
                    <div className="flex items-center justify-between gap-3 py-1">
                      <p className="text-xs text-zinc-400">{tr('workout:blocks.oRelatorioAntesE')}</p>
                      <button type="button" onClick={() => openSheet('history')} className="shrink-0 min-h-[44px] px-3 text-xs font-semibold text-white cursor-pointer">
                        {tr('workout:blocks.verRelatorio')}
                      </button>
                    </div>
                  )}
                  <div className={`divide-y divide-white/[0.06] ${hasProAccess ? '' : 'blur-[4px] select-none'}`} aria-hidden={!hasProAccess}>
                    {report.topProgressions.map((p) => (
                      <div key={p.exerciseName} className="py-2 flex items-center justify-between gap-2 text-xs">
                        <span className="text-zinc-200 font-medium truncate">{exerciseName(p.exerciseName)}</span>
                        <span className="font-display font-semibold text-emerald-400 tabular-nums shrink-0">
                          {tr('workout:blocks.kg', { value: String(p.deltaKg).replace('.', decimalMark()), deltaPct: p.deltaPct })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Seletor de formato para partilha */}
              <div className="space-y-3">
                <div className="flex items-center gap-1.5">
                  {VARIANTS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={variant === v.id}
                      onClick={() => {
                        triggerHaptic(6);
                        setVariant(v.id);
                      }}
                      className={`flex-1 min-h-[44px] rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        variant === v.id
                          ? 'bg-accent border-accent-hover text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>

                {activePreviewUrl && (
                  <div className={`mx-auto w-44 aspect-[9/16] rounded-2xl overflow-hidden border border-white/[0.1] ${variant === 'sticker-dark' ? 'bg-zinc-200' : 'bg-black'}`}>
                    <img src={activePreviewUrl} alt={tr('workout:blocks.preVisualizacaoDoRelatorio')} className="w-full h-full object-contain" />
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleShare}
                  className="w-full min-h-[48px] rounded-full bg-primary hover:bg-zinc-200 text-app text-sm font-bold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <Share2 className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  <span>{tr('workout:blocks.partilhar')}</span>
                </button>
              </div>

              {/* Ações secundárias */}
              <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setPickingNew(true)}
                  className="min-h-[44px] px-3 rounded-full text-zinc-400 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tr('workout:blocks.trocarBloco')}</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClear}
                    className="min-h-[44px] px-3 rounded-full text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {tr('workout:blocks.encerrar')}
                  </button>
                  <button
                    type="button"
                    onClick={handleComplete}
                    className="min-h-[44px] px-3.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-semibold cursor-pointer hover:bg-emerald-500/25"
                  >
                    {tr('workout:blocks.concluirBloco')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
