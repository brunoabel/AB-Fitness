import React from 'react';
import { ChevronRight } from 'lucide-react';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';

const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

const statusOf = ({ pending, unread, errors, programs }) => {
  if (pending === 'payment') return tr('home:myTrainer.pagamentoEmAtraso');
  if (pending === 'form') return tr('home:myTrainer.pediuQuestionario');
  if (pending === 'message') return tr('home:myTrainer.mensagensNovas', { count: unread });
  if (pending === 'reply') return tr('home:myTrainer.respondeuAoTreino');
  if (errors.programs) return programs.length ? tr('home:myTrainer.semLigacao') : tr('home:myTrainer.falhaTreinos');
  return tr('home:myTrainer.oTeuTreinador');
};

/** Linha única do PT na home do atleta: quem é e, no máximo, uma coisa à espera. O resto está na folha que abre. */
export default function MyTrainerRow({ mine, onOpen }) {
  if (!mine.trainer) return null;
  const name = mine.trainer.full_name || tr('home:myTrainer.oTeuTreinador');
  return (
    <div className="max-w-5xl xl:max-w-6xl 2xl:max-w-[1360px] mx-auto -mt-2 px-4 sm:px-6">
      <button
        type="button"
        onClick={() => {
          triggerHaptic(8);
          onOpen();
        }}
        className="w-full min-h-[60px] flex items-center gap-3 text-left cursor-pointer active:scale-[0.98] motion-reduce:active:scale-100 transition-transform"
      >
        <span className="w-9 h-9 rounded-full bg-white/[0.06] flex items-center justify-center text-[13px] font-semibold text-white shrink-0" aria-hidden="true">
          {initials(name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-semibold text-white">{name}</span>
          <span className={`block truncate text-[13px] ${mine.pending === 'payment' ? 'text-amber-300' : mine.pending ? 'text-white' : 'text-zinc-400'}`}>{statusOf(mine)}</span>
        </span>
        {mine.pending && <span className="w-2 h-2 rounded-full bg-pro shrink-0" aria-hidden="true" />}
        <ChevronRight className="w-5 h-5 text-zinc-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}
