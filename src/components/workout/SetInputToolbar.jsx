import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { triggerHaptic } from '../../utils/audio';
import { tr, decimalMark } from '../../i18n/tr.js';

const keepFocus = (e) => {
  e.preventDefault();
};

/**
 * Barra ergonómica acima do teclado durante a edição de carga, repetições ou duração.
 * Mantém atalhos rápidos de ajuste, passagem para repetições, conclusão de série e fecho (OK).
 */
export default function SetInputToolbar({
  field,
  step = 2.5,
  isTimed = false,
  bottomOffset = 0,
  onAdjust,
  onSwitchToReps,
  onCompleteSet,
  onDone
}) {
  const reducedMotion = useReducedMotion();
  if (!field) return null;

  const isWeight = field === 'weight';
  const isDuration = field === 'duration';
  const weightStep = Number(step) > 0 ? Number(step) : 2.5;
  const stepLabel = String(weightStep).replace('.', decimalMark());

  return (
    <motion.div
      role="toolbar"
      aria-label={tr('workout:toolbar.atalhosDeEdicaoDa')}
      initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
      transition={{ duration: reducedMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
      style={{
        bottom: `${Math.max(0, Number(bottomOffset) || 0)}px`,
        paddingBottom: Number(bottomOffset) > 0 ? undefined : 'max(8px, env(safe-area-inset-bottom, 0px))'
      }}
      className="fixed left-0 right-0 z-50 bg-surface-2 border-t border-white/[0.08] px-3 py-2"
    >
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {isWeight ? (
            <>
              <button
                type="button"
                onPointerDown={keepFocus}
                onMouseDown={keepFocus}
                onClick={() => {
                  triggerHaptic(8);
                  onAdjust?.(-weightStep);
                }}
                aria-label={tr('workout:toolbar.diminuirKg', { stepLabel: stepLabel })}
                className="min-h-[44px] min-w-[54px] px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-white text-xs font-semibold tabular-nums active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer select-none"
              >
                -{stepLabel}
              </button>
              <button
                type="button"
                onPointerDown={keepFocus}
                onMouseDown={keepFocus}
                onClick={() => {
                  triggerHaptic(8);
                  onAdjust?.(weightStep);
                }}
                aria-label={tr('workout:toolbar.aumentarKg', { stepLabel: stepLabel })}
                className="min-h-[44px] min-w-[54px] px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-white text-xs font-semibold tabular-nums active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer select-none"
              >
                +{stepLabel}
              </button>
              <button
                type="button"
                onPointerDown={keepFocus}
                onMouseDown={keepFocus}
                onClick={() => {
                  triggerHaptic(8);
                  onSwitchToReps?.();
                }}
                className="min-h-[44px] px-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-100 text-xs font-semibold active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer select-none truncate"
              >
                {isTimed ? tr('workout:toolbar.tempo') : tr('workout:toolbar.repeticoes')}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onPointerDown={keepFocus}
                onMouseDown={keepFocus}
                onClick={() => {
                  triggerHaptic(8);
                  onAdjust?.(isDuration ? -5 : -1);
                }}
                aria-label={isDuration ? tr('workout:toolbar.diminuir5Segundos') : tr('workout:toolbar.diminuir1Repeticao')}
                className="min-h-[44px] min-w-[48px] px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-white text-xs font-semibold tabular-nums active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer select-none"
              >
                {isDuration ? '-5s' : '-1'}
              </button>
              <button
                type="button"
                onPointerDown={keepFocus}
                onMouseDown={keepFocus}
                onClick={() => {
                  triggerHaptic(8);
                  onAdjust?.(isDuration ? 5 : 1);
                }}
                aria-label={isDuration ? tr('workout:toolbar.aumentar5Segundos') : tr('workout:toolbar.aumentar1Repeticao')}
                className="min-h-[44px] min-w-[48px] px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-white text-xs font-semibold tabular-nums active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer select-none"
              >
                {isDuration ? '+5s' : '+1'}
              </button>
              <button
                type="button"
                onPointerDown={keepFocus}
                onMouseDown={keepFocus}
                onClick={() => {
                  onCompleteSet?.();
                }}
                className="min-h-[44px] px-4 rounded-full bg-primary hover:bg-zinc-200 text-app text-xs font-semibold inline-flex items-center gap-1.5 active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer select-none truncate"
              >
                <Check className="w-3.5 h-3.5 stroke-[2.25] shrink-0" aria-hidden="true" />
                <span>{tr('workout:toolbar.concluirSerie')}</span>
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            onDone?.();
          }}
          className="min-h-[44px] px-4 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.08] text-white text-xs font-semibold active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer select-none shrink-0"
        >
          {tr('workout:toolbar.ok')}
        </button>
      </div>
    </motion.div>
  );
}
