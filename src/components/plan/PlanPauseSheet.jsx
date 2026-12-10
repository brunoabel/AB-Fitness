import React, { useState } from 'react';
import { X } from 'lucide-react';
import { motion } from 'motion/react';
import { ModalBackdrop, ModalPanel } from '../ui/Modal';
import { triggerHaptic } from '../../utils/audio';
import { pausePlan, PAUSE_AREAS } from '../../utils/planPause';
import { PAIN_LABEL } from '../../engine/todayAdjustedText';
import { tr } from '../../i18n/tr.js';

export const PLAN_PAUSE_EVENT = 'ab:plan-pause-changed';

const AREA_LABEL = { shoulder: 'Ombro', knee: 'Joelho', lower_back: 'Lombar', wrist_elbow: 'Pulso ou cotovelo', hip: 'Anca' };

/** Pausar o plano por lesão ou doença (grátis). O mesociclo congela e retomas na mesma semana. */
export default function PlanPauseSheet({ onClose }) {
  const [reason, setReason] = useState('injury');
  const [area, setArea] = useState(null);

  const confirm = () => {
    triggerHaptic([10, 30, 10]);
    pausePlan({ reason, area: reason === 'injury' ? area : null });
    try {
      window.dispatchEvent(new CustomEvent(PLAN_PAUSE_EVENT));
    } catch {}
    onClose?.();
  };

  const chip = (on) => `min-h-[44px] px-4 rounded-full border text-[13px] font-semibold cursor-pointer transition-colors ${on ? 'bg-accent/70 text-white border-accent-hover' : 'bg-white/[0.03] text-zinc-300 border-white/[0.08]'}`;

  return (
    <ModalBackdrop className="fixed inset-0 z-[90] bg-black/70 flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
      <ModalPanel
        onClose={onClose}
        ariaLabel={tr('home:planPause.pausarOPlano')}
        className="w-full sm:max-w-md bg-surface border border-white/[0.08] rounded-t-3xl sm:rounded-3xl px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-heading text-title-xl font-bold text-white tracking-tight">{tr('home:planPause.pausarOPlano')}</h2>
            <p className="text-[13px] text-zinc-400 leading-relaxed">{tr('home:planPause.oMesocicloFicaCongelado')}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={tr('home:planPause.fechar')} className="min-w-[44px] min-h-[44px] -mr-2 inline-flex items-center justify-center rounded-full text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div role="radiogroup" aria-label={tr('home:planPause.motivo')} className="flex gap-2">
          {[['injury', tr('system:pause.injury')], ['illness', tr('system:pause.illness')]].map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={reason === id} onClick={() => { triggerHaptic(8); setReason(id); }} className={chip(reason === id)}>
              {label}
            </button>
          ))}
        </div>

        {reason === 'injury' && (
          <div className="space-y-2">
            <p className="text-micro uppercase tracking-wider text-zinc-400">{tr('home:planPause.zonaAProteger')}</p>
            <div role="radiogroup" aria-label={tr('home:planPause.zonaAProteger')} className="flex flex-wrap gap-2">
              {PAUSE_AREAS.map((a) => (
                <button key={a} type="button" role="radio" aria-checked={area === a} aria-label={PAIN_LABEL[a]} onClick={() => { triggerHaptic(8); setArea(area === a ? null : a); }} className={chip(area === a)}>
                  {AREA_LABEL[a]}
                </button>
              ))}
            </div>
            <p className="text-[12px] text-zinc-500 leading-relaxed">{tr('home:planPause.seTreinaresDuranteA')}</p>
          </div>
        )}

        <p className="text-[12px] text-zinc-500 leading-relaxed">{tr('home:planPause.emCasoDeDor')}</p>

        <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={confirm} className="w-full min-h-[54px] rounded-full bg-primary text-app font-semibold text-[16px] cursor-pointer">
          {tr('home:planPause.pausarOPlano')}
        </motion.button>
      </ModalPanel>
    </ModalBackdrop>
  );
}
