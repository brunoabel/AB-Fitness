import React, { useMemo } from 'react';
import MesocycleCurve from './MesocycleCurve';
import { mesocycleCurvePoints } from '../../utils/mesocycleCurve';
import { triggerHaptic } from '../../utils/audio';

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
      ? `Semana ${weekNumber} de ${total}: deload, menos séries e carga para recuperares.`
      : `Semana ${weekNumber} de ${total}: RIR ${current?.targetRir ?? 3}, carga ${pct > 0 ? `+${pct.toLocaleString('pt-PT')}%` : 'base'}.`
    : `O teu mesociclo de ${total} semanas está pronto. A semana 1 é o teu plano de hoje; as seguintes ajustam-se com o PRO.`;

  return (
    <section aria-label="Mesociclo" className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-heading text-section font-semibold text-white">Mesociclo</h2>
        {!canUse && onUpgrade && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              onUpgrade(<MesocycleCurve points={points} currentWeek={1} lockedFrom={2} animate={false} />);
            }}
            className="tap-44 text-[12px] font-semibold text-zinc-300 hover:text-white cursor-pointer"
          >
            Ver com o PRO
          </button>
        )}
        {/* PRO: o resumo do último mesociclo terminado, sempre à mão (o aviso no Início só aparece uma vez) */}
        {canUse && onOpenReport && (
          <button type="button" onClick={onOpenReport} className="tap-44 text-[12px] font-semibold text-zinc-300 hover:text-white cursor-pointer">
            Último resumo
          </button>
        )}
      </div>
      <MesocycleCurve points={points} currentWeek={canUse ? weekNumber : 1} lockedFrom={canUse ? null : 2} animate={false} />
      <p className="text-[13px] text-zinc-400 leading-relaxed">{caption}</p>
    </section>
  );
}
