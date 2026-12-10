import React from 'react';
import { tr } from '../../i18n/tr.js';

/** Secção que o utilizador espera ver e não carregou: diz o que falhou e deixa tentar outra vez. */
export default function SectionError({ message, onRetry, busy = false, className = '' }) {
  return (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <p className="min-w-0 text-[13px] text-zinc-300 leading-snug" role="alert">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={busy}
          className="min-h-[44px] px-4 rounded-full glass-btn text-[13px] font-semibold text-white cursor-pointer disabled:opacity-60 shrink-0"
        >
          {busy ? tr('trainer:common.aTentar') : tr('trainer:common.tentarNovamente')}
        </button>
      )}
    </div>
  );
}
