import React from 'react';
import { triggerHaptic } from '../utils/audio';
import { tr, decimalMark } from '../i18n/tr.js';

const fmtKg = (kg) => (kg >= 1000 ? `${(kg / 1000).toFixed(1).replace('.', decimalMark())} t` : `${kg} kg`);

/**
 * Relatório da semana (domingo e segunda). Grátis: 3 números. PRO: o que fazer na próxima semana.
 * Os números monumentais respiram sobre preto; a parte PRO fica em prévia para o grátis.
 */
export default function WeeklyReport({ summary, advice = [], canUse, onUpgrade, onSnooze }) {
  if (!summary || summary.sessions === 0) return null;
  const metrics = [
    { label: tr('home:weeklyReport.sessoes'), value: String(summary.sessions) },
    { label: tr('home:weeklyReport.tonelagem'), value: fmtKg(summary.tonnageKg) },
    { label: tr('home:weeklyReport.corrida'), value: `${String(summary.runKm).replace('.', decimalMark())} km` }
  ];
  return (
    <section aria-label={tr('home:weeklyReport.relatorioDaSemana')} className="space-y-4">
      <h2 className="font-heading text-section font-semibold text-white">{tr('home:weeklyReport.aTuaSemana')}</h2>
      <dl className="grid grid-cols-3 divide-x divide-white/[0.08]">
        {metrics.map((m, i) => (
          <div key={m.label} className={i === 0 ? 'pr-3' : 'px-3'}>
            <dd className="font-display text-[28px] font-semibold text-white tabular-nums tracking-[-0.03em] leading-none">{m.value}</dd>
            <dt className="mt-1.5 text-[11px] text-zinc-400">{m.label}</dt>
          </div>
        ))}
      </dl>
      {advice.length > 0 && (
        <div className="border-t border-white/[0.06] pt-3 space-y-2">
          <p className="text-micro uppercase tracking-wider text-zinc-400">{tr('home:weeklyReport.proximaSemana')}</p>
          <ul className={`space-y-1.5 ${canUse ? '' : 'blur-[4px] select-none'}`} aria-hidden={!canUse}>
            {advice.map((line) => (
              <li key={line} className="text-[13px] text-zinc-300 leading-snug">{line}</li>
            ))}
          </ul>
          {!canUse && (
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  onUpgrade?.();
                }}
                className="min-h-[44px] px-4 rounded-full bg-primary text-app text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform"
              >
                {tr('home:weeklyReport.verOPlanoDa')}
              </button>
              <button type="button" onClick={onSnooze} className="min-h-[44px] px-3 text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer">
                {tr('home:weeklyReport.agoraNao')}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
