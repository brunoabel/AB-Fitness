import React from 'react';
import { ModalBackdrop, ModalPanel } from './Modal';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';

/**
 * Confirmação de app (substitui window.confirm, que no iOS abre um alerta do browser).
 * Folha de baixo com o mesmo comportamento das outras: fundo parado, voltar ou tocar fora cancela.
 * Usar dentro de <AnimatePresence>.
 */
export default function ConfirmSheet({ title, message, confirmLabel = tr('system:ui.confirm'), cancelLabel = tr('system:ui.cancel'), onConfirm, onCancel }) {
  return (
    <ModalBackdrop className="fixed inset-0 z-[120] bg-black/70 flex items-end sm:items-center justify-center sm:p-4" onClick={onCancel}>
      <ModalPanel
        onClose={onCancel}
        role="alertdialog"
        ariaLabel={title}
        className="w-full sm:max-w-sm bg-surface border border-white/[0.08] rounded-t-3xl sm:rounded-3xl px-6 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mt-3 font-heading text-[18px] font-bold text-white tracking-tight">{title}</h2>
        {message && <p className="mt-1.5 text-[14px] text-zinc-400 leading-relaxed">{message}</p>}
        <div className="mt-5 space-y-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(12);
              onConfirm?.();
            }}
            className="w-full min-h-[52px] rounded-full bg-primary text-app font-semibold text-[15px] cursor-pointer"
          >
            {confirmLabel}
          </button>
          <button type="button" onClick={onCancel} className="w-full min-h-[48px] rounded-full text-[15px] font-medium text-zinc-300 cursor-pointer">
            {cancelLabel}
          </button>
        </div>
      </ModalPanel>
    </ModalBackdrop>
  );
}
