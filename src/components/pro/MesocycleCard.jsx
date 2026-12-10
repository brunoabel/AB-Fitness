import React, { useMemo } from 'react';
import MesocycleCurve from './MesocycleCurve';
import { mesocycleCurvePoints } from '../../utils/mesocycleCurve';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';

/**
 * Mesociclo visível no painel. PRO: semana atual e RIR alvo. Grátis: a semana 1 aberta e as seguintes em prévia,
 * com uma ligação discreta para a folha (nunca modal).
 */
export default function MesocycleCard({ mesocycle, weekNumber = 1, isDeload = false, canUse = false, onUpgrade, onOpenReport }) {
  const points = useMemo(() => mesocycleCurvePoints(mesocycle), [mesocycle]);
  if (!mesocycle) return null;
  const total = mesocycle.totalWeeks || points.length;
  const current = points.find((p) => p.week === weekNumber) || points[0];
  const pct = Math.round(((current?.loadMultiplier || 1) - 1) * 1000) / 10;
  const caption = canUse
    ? isDeload
      ? tr('home:mesocycle.semanaDeDeloadMenos', { weekNumber: weekNumber, total: total })
      : tr('home:mesocycle.semanaDeRirCarga', { weekNumber: weekNumber, total: total, value: current?.targetRir ?? 3, value2: pct > 0 ? `+${pct.toLocaleString(tr('common:localeTag'))}%` : 'base' })
    : tr('home:mesocycle.oTeuMesocicloDe', { total: total });

  return (
    <section aria-label={tr('home:mesocycle.mesociclo')} className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-heading text-section font-semibold text-white">{tr('home:mesocycle.mesociclo')}</h2>
        {!canUse && onUpgrade && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              onUpgrade(<MesocycleCurve points={points} currentWeek={1} lockedFrom={2} animate={false} />);
            }}
            className="tap-44 text-[12px] font-semibold text-zinc-300 hover:text-white cursor-pointer"
          >
            {tr('home:mesocycle.verComOPro')}
          </button>
        )}
        {/* PRO: o resumo do último mesociclo terminado, sempre à mão (o aviso no Início só aparece uma vez) */}
        {canUse && onOpenReport && (
          <button type="button" onClick={onOpenReport} className="tap-44 text-[12px] font-semibold text-zinc-300 hover:text-white cursor-pointer">
            {tr('home:mesocycle.ultimoResumo')}
          </button>
        )}
      </div>
      <MesocycleCurve points={points} currentWeek={canUse ? weekNumber : 1} lockedFrom={canUse ? null : 2} animate={false} />
      <p className="text-[13px] text-zinc-400 leading-relaxed">{caption}</p>
    </section>
  );
}
