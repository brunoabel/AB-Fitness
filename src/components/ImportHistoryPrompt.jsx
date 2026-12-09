import React, { Suspense, lazy, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { ArrowDownUp, X } from 'lucide-react';
import { getWorkoutHistory } from '../utils/storage';
import { triggerHaptic } from '../utils/audio';
import { tr } from '../i18n/tr.js';

const Sheet = lazy(() => import('./social/ui').then((m) => ({ default: m.Sheet })));
const DataPortabilityCard = lazy(() => import('./profile/DataPortabilityCard'));

const DISMISS_KEY = 'ab_import_prompt_dismissed_v1';

const readDismissed = () => {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * Primeiro acesso: quem ainda não tem treinos vê um convite discreto para trazer o histórico da Hevy ou da Strong.
 * Some depois de importar, de fechar, ou assim que houver treinos registados.
 */
export default function ImportHistoryPrompt() {
  const [hidden, setHidden] = useState(() => readDismissed() || getWorkoutHistory().length > 0);
  const [open, setOpen] = useState(false);

  const dismiss = () => {
    triggerHaptic(8);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {}
    setHidden(true);
  };

  if (hidden && !open) return null;

  return (
    <>
      {!hidden && (
        <section aria-label={tr('common:importHistory.importarHistorico')} className="flex items-center gap-3 rounded-2xl bg-surface-2/70 border border-white/[0.08] pl-3.5 pr-1.5 py-2">
          <ArrowDownUp className="w-4 h-4 text-zinc-300 shrink-0" strokeWidth={1.75} />
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              setOpen(true);
            }}
            className="flex-1 min-h-[44px] text-left cursor-pointer"
          >
            <span className="block text-[13px] font-semibold text-white">{tr('common:importHistory.jaTreinasComA')}</span>
            <span className="block text-[12px] text-zinc-400">{tr('common:importHistory.importaOTeuHistorico')}</span>
          </button>
          <button
            type="button"
            onClick={dismiss}
            aria-label={tr('common:importHistory.fecharConviteDeImportacao')}
            className="w-11 h-11 rounded-full flex items-center justify-center text-zinc-500 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </section>
      )}

      <AnimatePresence>
        {open && (
          <Suspense key="import" fallback={null}>
            <Sheet title={tr('common:importHistory.importarHistorico')} onClose={() => setOpen(false)}>
              <DataPortabilityCard
                onImported={() => {
                  try {
                    localStorage.setItem(DISMISS_KEY, '1');
                  } catch {}
                  setHidden(true);
                }}
              />
            </Sheet>
          </Suspense>
        )}
      </AnimatePresence>
    </>
  );
}
