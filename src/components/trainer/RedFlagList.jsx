import React from 'react';
import { AlertTriangle, ChevronRight } from 'lucide-react';
import { comparePriority, getAthletePriority } from './trainerAnalytics';
import { tr } from '../../i18n/tr.js';

const TONE = {
  danger: { bar: 'bg-rose-400', text: 'text-rose-400' },
  warning: { bar: 'bg-amber-400', text: 'text-amber-300' },
  muted: { bar: 'bg-zinc-500', text: 'text-zinc-400' }
};

export const isAlert = (ath) => getAthletePriority(ath).level !== 'ok';

/** Faixa clínica editorial (sem caixa colorida): indicador vertical de severidade + acesso direto ao atleta. */
export default function RedFlagList({ athletes, onSelect }) {
  if (!athletes.length) return null;
  const sorted = athletes.slice().sort((a, b) => comparePriority(a, b));
  // A cor do título segue o nível mais alto da lista
  const topTone = TONE[getAthletePriority(sorted[0]).tone] || TONE.muted;
  return (
    <div className="border-t border-white/[0.06] pt-2.5">
      <div className="flex items-center justify-between pb-1.5">
        <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] tabular-nums ${topTone.text}`}>
          <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
          {athletes.length} {athletes.length === 1 ? tr('trainer:redFlags.atencaoPrioritaria') : tr('trainer:redFlags.atencoesPrioritarias')}
        </span>
      </div>
      <div className="divide-y divide-white/[0.06] border-y border-white/[0.08]">
        {sorted.slice(0, 5).map((ath) => {
          const { reason, tone } = getAthletePriority(ath);
          const colors = TONE[tone] || TONE.muted;
          return (
            <button
              key={ath.roster_id}
              type="button"
              onClick={() => onSelect(ath.athlete_id)}
              className="group w-full min-h-[44px] py-2 pl-3 pr-1 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-white/[0.03] transition-colors relative"
            >
              <span
                aria-hidden="true"
                className={`absolute left-0 top-2 bottom-2 w-0.5 rounded-full ${colors.bar}`}
              />
              <span className="text-[13px] font-semibold text-white truncate">{ath.full_name}</span>
              <span className="shrink-0 inline-flex items-center gap-1.5">
                <span className={`text-[12px] font-semibold tabular-nums ${colors.text}`}>
                  {reason}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-zinc-600 group-hover:text-zinc-300 transition-colors" strokeWidth={1.75} />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
