import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { ModalBackdrop, ModalPanel } from './Modal';
import { tr } from '../../i18n/tr.js';

/**
 * Folha de baixo com título e conteúdo com scroll. O leitor de ecrã começa no título e, ao fechar, volta ao botão
 * que a abriu. Usar dentro de <AnimatePresence>.
 */
export default function Sheet({ title, onClose, children }) {
  const titleId = useId();
  const titleRef = useRef(null);
  const [opener] = useState(() => document.activeElement);
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
    return () => {
      // Se entretanto abriu outra folha, o foco já é dela
      if (document.activeElement === document.body && opener?.isConnected) opener.focus?.({ preventScroll: true });
    };
  }, [opener]);
  return (
    <ModalBackdrop className="fixed inset-0 z-[90] bg-black/70 flex items-end sm:items-center justify-center sm:p-4" onClick={onClose}>
      <ModalPanel
        onClose={onClose}
        ariaLabelledBy={titleId}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] flex flex-col bg-surface border border-white/[0.08] rounded-t-3xl sm:rounded-3xl"
      >
        <div className="shrink-0 flex items-center justify-between gap-3 pl-5 pr-3 pt-1 sm:pt-3 pb-1">
          <h2 id={titleId} ref={titleRef} tabIndex={-1} className="min-w-0 truncate font-heading text-section font-semibold text-white outline-none">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('system:ui.close')}
            className="w-11 h-11 rounded-full flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </ModalPanel>
    </ModalBackdrop>
  );
}

/** Menu "•••": uma linha de 52 px por ação. `actions`: { id, icon, label, detail, onSelect, danger, disabled }; as falsas são ignoradas. */
export function ActionSheet({ title, actions, onClose }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="divide-y divide-white/[0.06]">
        {actions.filter(Boolean).map(({ id, icon: Icon, label, detail, onSelect, danger = false, disabled = false }) => (
          <button
            key={id}
            type="button"
            disabled={disabled}
            onClick={() => {
              onClose();
              onSelect();
            }}
            className={`w-full min-h-[52px] flex items-center gap-3 text-left text-body cursor-pointer disabled:opacity-50 ${danger ? 'text-rose-400' : 'text-white'}`}
          >
            <Icon className={`w-5 h-5 shrink-0 ${danger ? '' : 'text-zinc-400'}`} strokeWidth={1.75} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{label}</span>
            {detail && <span className="shrink-0 text-[13px] text-zinc-400 tabular-nums">{detail}</span>}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/** Lista de escolha única com visto, dentro de uma folha. */
export function ChoiceList({ label, options, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={label} className="pb-3">
      <p className="pt-2 pb-1 text-[13px] text-zinc-400" aria-hidden="true">{label}</p>
      <div className="divide-y divide-white/[0.06]">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            onClick={() => onChange(o.id)}
            className="w-full min-h-[52px] flex items-center justify-between gap-3 text-left text-body text-white cursor-pointer"
          >
            <span className="min-w-0 truncate">{o.label}</span>
            {value === o.id && <Check className="w-5 h-5 shrink-0 text-pro" strokeWidth={2} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </div>
  );
}
