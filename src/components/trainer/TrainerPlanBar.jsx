import React, { Suspense, lazy, useEffect, useState } from 'react';
import { getMyTrainerPlan } from '../../services/trainerService';
import { triggerHaptic } from '../../utils/audio';
import { L } from '../../utils/hubLocale';

const ProUpgradeSheet = lazy(() => import('../pro/ProUpgradeSheet'));

/** Linha do plano grátis no Hub ("Plano grátis · 2 de 3 alunos"). Some quando o PT não tem limite. */
export default function TrainerPlanBar({ refreshKey = 0 }) {
  const [plan, setPlan] = useState(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    getMyTrainerPlan().then(({ data }) => { if (alive) setPlan(data); });
    return () => { alive = false; };
  }, [refreshKey]);

  if (!plan || plan.limit == null) return null;
  const full = plan.activeCount >= plan.limit;

  return (
    <>
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
        <div className="min-w-0">
          <p className="text-[12px] text-zinc-300 tabular-nums">
            <strong className="text-white font-semibold">{L('Plano grátis', 'Plano grátis')}</strong>
            {' · '}
            {plan.activeCount} de {plan.limit} {L('alunos', 'alunos')}
          </p>
          {full && (
            <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
              {L('Limite atingido: novos alunos não conseguem entrar com o teu código.', 'Limite atingido: novos alunos não conseguem entrar com o seu código.')}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            setUpgradeOpen(true);
          }}
          className={`min-h-[38px] px-3.5 rounded-full text-[12px] font-semibold shrink-0 cursor-pointer ${
            full ? 'bg-primary hover:bg-primary-hover text-app' : 'glass-btn text-zinc-100'
          }`}
        >
          {L('Alunos ilimitados', 'Alunos ilimitados')}
        </button>
      </div>
      {upgradeOpen && (
        <Suspense fallback={null}>
          <ProUpgradeSheet plan="trainer" onClose={() => setUpgradeOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
