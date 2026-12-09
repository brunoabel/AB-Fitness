import React, { useEffect, useState } from 'react';
import { Share2 } from 'lucide-react';
import { ModalBackdrop, ModalPanel } from '../ui/Modal';
import { Skeleton } from '../ui/Skeleton';
import { triggerHaptic } from '../../utils/audio';
import { buildBlockReportCard, shareBlockReportCard } from '../../utils/blockReportCard';
import { parseKey } from '../../utils/mesocycleState';
import { tr } from '../../i18n/tr.js';
import { exerciseName } from '../../i18n/exerciseNames.js';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
// Mês por extenso curto ("2 nov"): o toLocaleDateString varia entre motores e às vezes devolve "2/11"
const fmtDay = (key) => {
  const d = parseKey(key);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

/**
 * Resumo do mesociclo terminado (PRO): o cartão partilhável em pré-visualização e um só botão, Partilhar.
 * Usar dentro de <AnimatePresence>. `report` vem de utils/mesocycleReport.js.
 */
export default function MesocycleReportSheet({ report, onClose }) {
  const [preview, setPreview] = useState({ url: null, blob: null });
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    let alive = true;
    let url = null;
    // O histórico guarda o id do exercício: o nome vem do catálogo (carregado só aqui, fora do arranque)
    import('../../data/exerciseMedia')
      .then((m) => ({
        ...report,
        topProgressions: report.topProgressions.map((p) => ({ ...p, exerciseName: exerciseName(m.getCatalogEntry(p.exerciseName)?.name || p.exerciseName) }))
      }))
      .catch(() => report)
      .then((named) => buildBlockReportCard(named, 'card'))
      .then((blob) => {
        if (!alive || !blob) return;
        url = URL.createObjectURL(blob);
        setPreview({ url, blob });
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [report]);

  const share = async () => {
    if (sharing) return;
    triggerHaptic(12);
    setSharing(true);
    try {
      if (preview.blob) await shareBlockReportCard(preview.blob, 'ab-fitness-mesociclo.png');
    } finally {
      setSharing(false);
    }
  };

  const { block } = report;

  return (
    <ModalBackdrop className="fixed inset-0 z-[80] bg-black/70 flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
      <ModalPanel
        onClose={onClose}
        ariaLabel={tr('pro:mesoReport.resumoDoMesociclo')}
        className="w-full sm:max-w-md bg-surface border border-white/[0.08] rounded-t-3xl sm:rounded-3xl pt-2 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-white/20" aria-hidden="true" />
        <h2 className="font-heading text-[22px] leading-tight font-bold text-white tracking-tight">{tr('pro:mesoReport.mesocicloConcluido')}</h2>
        <p className="mt-1 text-[13px] text-zinc-400 tabular-nums">
          {tr('pro:mesoReport.aSemanas', { day: fmtDay(block.startDate), day2: fmtDay(block.endDate), weeks: block.weeks, workoutsCompleted: report.workoutsCompleted, value: report.workoutsCompleted === 1 ? tr('pro:mesoReport.treino') : tr('pro:mesoReport.treinos') })}
        </p>

        <div className="mt-5 mx-auto w-full max-w-[260px] aspect-[9/16] rounded-2xl overflow-hidden border border-white/[0.08] bg-app">
          {preview.url ? (
            <img src={preview.url} alt={tr('pro:mesoReport.cartaoDoResumoDo')} className="w-full h-full object-cover" />
          ) : (
            <Skeleton className="w-full h-full" />
          )}
        </div>

        <button
          type="button"
          onClick={share}
          disabled={sharing || !preview.blob}
          className="mt-6 w-full min-h-[54px] rounded-full bg-primary text-app font-semibold text-[15px] inline-flex items-center justify-center gap-2 glass-btn-primary cursor-pointer disabled:opacity-60"
        >
          <Share2 className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          {sharing ? tr('pro:mesoReport.aPreparar') : tr('pro:mesoReport.partilhar')}
        </button>
      </ModalPanel>
    </ModalBackdrop>
  );
}
