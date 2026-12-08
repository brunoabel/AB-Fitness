import React from 'react';
import { motion } from 'motion/react';
import { triggerHaptic } from '../utils/audio';
import { tr } from '../i18n/tr.js';

const MODES = [
  { id: 'plan', label: tr('home:trainMode.planoDaSemana') },
  { id: 'custom', label: tr('home:trainMode.meusTreinos') }
];

/** Alterna o separador Treino entre o plano semanal e os treinos personalizados (abas editoriais abertas). */
export default function TrainModeSwitch({ mode, onChange }) {
  return (
    <div className="max-w-5xl xl:max-w-6xl 2xl:max-w-[1360px] mx-auto px-4 sm:px-6 pt-1">
      <div
        role="tablist"
        aria-label={tr('home:trainMode.modoDeTreino')}
        className="grid grid-cols-2 border-b border-white/[0.06]"
      >
        {MODES.map(({ id, label }) => {
          const on = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                if (on) return;
                triggerHaptic(10);
                onChange(id);
                window.scrollTo({ top: 0 });
              }}
              className={`relative w-full min-h-[44px] pb-3 pt-2 text-[13px] font-semibold tracking-tight inline-flex items-center justify-center cursor-pointer touch-manipulation transition-colors ${
                on ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span>{label}</span>
              {on && (
                <motion.span
                  layoutId="train-mode-underline"
                  className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-white"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
