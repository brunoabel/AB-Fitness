import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Trans } from 'react-i18next';
import { getMyTrainerPlan } from '../../services/trainerService';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';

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
            <Trans i18nKey="trainer:planBar.c0C0De" values={{ l: tr('trainer:planBar.planoGratis'), activeCount: plan.activeCount, limit: plan.limit, l2: tr('trainer:planBar.alunos') }} components={{ c0: <strong className="text-white font-semibold" /> }} />
          </p>
          {full && (
            <p className="text-[11px] text-zinc-500 mt-0.5 leading-snug">
              {tr('trainer:planBar.limiteAtingidoNovosAlunos')}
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
          {tr('trainer:planBar.alunosIlimitados')}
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
