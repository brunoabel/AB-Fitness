import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { getMyTrainerPlan } from '../../services/trainerService';
import { triggerHaptic } from '../../utils/audio';
import { Skeleton } from '../ui/Skeleton';
import SectionError from './SectionError';
import { tr } from '../../i18n/tr.js';

const ProUpgradeSheet = lazy(() => import('../pro/ProUpgradeSheet'));

/**
 * Plano do PT e limite de alunos. Na folha "Plano e limite de alunos" mostra sempre o estado; com `invite` (folha do
 * convite) só aparece se houver limite, e explica porque é que um aluno novo não consegue entrar.
 */
export default function TrainerPlanBar({ invite = false }) {
  const [state, setState] = useState(null); // null = a carregar, depois { data, error }
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const load = useCallback(() => getMyTrainerPlan().then(setState), []);
  useEffect(() => {
    load();
  }, [load]);

  const plan = state?.data;
  const limited = plan?.limit != null;
  if (invite && !limited) return null;
  if (!state) return <Skeleton className="h-16" />;
  if (state.error) return <SectionError message={tr('trainer:planBar.falha')} onRetry={load} className="py-2" />;
  if (!limited) return <p className="py-2 text-body text-zinc-300">{tr('trainer:planBar.semLimite')}</p>;

  const full = plan.activeCount >= plan.limit;
  const usage = { count: plan.limit, active: plan.activeCount };
  return (
    <>
      {invite ? (
        <p className="text-[13px] text-zinc-400 leading-snug tabular-nums">{tr(full ? 'trainer:planBar.conviteCheio' : 'trainer:planBar.conviteUso', usage)}</p>
      ) : (
        <>
          <p className="pt-2 font-display text-title-xl font-bold text-white tabular-nums">{tr('trainer:planBar.uso', usage)}</p>
          <p className="mt-1 text-body text-zinc-400">{full ? tr('trainer:planBar.cheio') : tr('trainer:planBar.planoGratis')}</p>
        </>
      )}
      {(full || !invite) && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            setUpgradeOpen(true);
          }}
          className={`w-full rounded-full font-semibold text-body cursor-pointer ${
            invite ? 'mt-3 min-h-[48px] glass-btn text-white' : 'mt-5 min-h-[54px] bg-primary hover:bg-primary-hover glass-btn-primary text-app'
          }`}
        >
          {tr('trainer:planBar.verPlanoSemLimite')}
        </button>
      )}
      {upgradeOpen && (
        <Suspense fallback={null}>
          <ProUpgradeSheet plan="trainer" onClose={() => setUpgradeOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
