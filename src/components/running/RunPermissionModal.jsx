import React, { useEffect } from 'react';
import { CheckCircle2, MapPin } from 'lucide-react';
import { useOverlay } from '../../hooks/useOverlay';
import { tr } from '../../i18n/tr.js';

/** Modal explicativo de localização em linguagem humana, sem jargões. */
export default function RunPermissionModal({ handleStartCountdown, setShowPermissionModal, showPermissionModal }) {
  useOverlay(() => setShowPermissionModal(false), { enabled: Boolean(showPermissionModal) });
  useEffect(() => {
    if (!showPermissionModal) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setShowPermissionModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showPermissionModal, setShowPermissionModal]);

  if (!showPermissionModal) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))] bg-black/85 backdrop-blur-md animate-fadeIn"
      onClick={() => setShowPermissionModal(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr('running:permission.ativarLocalizacaoDaCorrida')}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-32px)] overflow-y-auto rounded-3xl bg-app border border-white/[0.08] p-6 text-white space-y-5"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-accent/60 border border-accent-hover text-white flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5 stroke-[2.2]" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-heading text-lg font-bold text-white tracking-[-0.02em]">
              {tr('running:permission.ativarLocalizacaoDaCorrida')}
            </h3>
            <p className="text-xs text-zinc-400">
              {tr('running:permission.paraTracarOTeu')}
            </p>
          </div>
        </div>

        <div className="space-y-2 text-xs text-zinc-300">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{tr('running:permission.escolheLdquoPermitirDurante')}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{tr('running:permission.mantemALdquoLocalizacao')}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => setShowPermissionModal(false)}
            className="flex-1 min-h-[48px] px-4 rounded-full bg-surface hover:bg-surface-2 border border-white/[0.08] text-zinc-300 font-semibold text-sm cursor-pointer transition-colors"
          >
            {tr('running:permission.agoraNao')}
          </button>
          <button
            type="button"
            onClick={handleStartCountdown}
            className="flex-1 min-h-[48px] px-4 rounded-full bg-primary hover:bg-primary-hover text-app font-bold text-sm cursor-pointer transition-colors"
          >
            {tr('running:permission.permitir')}
          </button>
        </div>
      </div>
    </div>
  );
}
