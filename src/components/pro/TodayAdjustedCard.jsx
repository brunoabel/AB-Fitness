import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { triggerHaptic } from '../../utils/audio';
import { formatChange, summarizeAdjustments } from '../../engine/todayAdjustedText';
import { tr } from '../../i18n/tr.js';

/**
 * "Hoje, ajustado". PRO: o resumo e cada ajuste com o porquê (o treino de hoje já arranca ajustado).
 * Grátis: os motivos (dados do próprio atleta) e os ajustes em prévia, com "Agora não" de 7 dias.
 */
export default function TodayAdjustedCard({ result, canUse, onUpgrade, onSnooze }) {
  const [open, setOpen] = useState(false);
  if (!result?.changes?.length) return null;
  const summary = summarizeAdjustments(result);
  const lines = result.changes.map(formatChange);

  if (canUse) {
    return (
      <section aria-label={tr('home:todayAdjusted.hojeAjustado')} className="border-l-2 border-white/80 pl-3.5">
        <button type="button" onClick={() => { triggerHaptic(8); setOpen((v) => !v); }} aria-expanded={open} className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left cursor-pointer">
          <span>
            <span className="block text-micro uppercase tracking-wider text-zinc-400">{tr('home:todayAdjusted.hojeAjustado')}</span>
            <span className="block text-[14px] text-white">{summary}</span>
          </span>
          <ChevronDown className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        {open && (
          <ul className="mt-1 space-y-1.5 pb-1">
            {lines.map((l) => (
              <li key={l} className="text-[13px] text-zinc-300 leading-snug">{l}</li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  return (
    <section aria-label={tr('home:todayAdjusted.hojeAjustado')} className="rounded-2xl bg-surface-2 border border-accent-hover/60 p-4 space-y-3">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-white">{summary.replace(' hoje', ' sugeridos para hoje')}</p>
        <ul aria-hidden="true" className="space-y-1 select-none blur-[3px]">
          {lines.slice(0, 2).map((l) => (
            <li key={l} className="text-xs text-zinc-400 leading-relaxed">{l}</li>
          ))}
        </ul>
        <p className="sr-only">{tr('home:todayAdjusted.osAjustesDeCada')}</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            onUpgrade?.(
              <ul className="space-y-1.5">
                {lines.map((l) => (
                  <li key={l} className="text-[13px] text-zinc-300 leading-snug">{l}</li>
                ))}
              </ul>
            );
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-app text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform"
        >
          {tr('home:todayAdjusted.verOsAjustes')}
        </button>
        <button type="button" onClick={() => { triggerHaptic(8); onSnooze?.(); }} className="min-h-[44px] px-3 rounded-full text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer">
          {tr('home:todayAdjusted.agoraNao')}
        </button>
      </div>
    </section>
  );
}
