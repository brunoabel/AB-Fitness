import React, { useEffect, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { EASE } from './experience/motionSpec';
import { useAuth } from '../../context';
import { triggerHaptic } from '../../utils/audio';
import { startFreeTrainer } from '../../services/trainerService';
import { L } from '../../utils/hubLocale';
import { trackFunnel } from '../../services/funnelEvents';
import { friendlyError } from '../ui/friendlyError';
import { useOverlay } from '../../hooks/useOverlay';
import { isNativeApp } from '../../platform/native.js';
import ProPlanPicker from './ProPlanPicker';
import { useProOffer } from './useProOffer';
import { FREE_KEEPS, reasonTitle, pillarsFor } from './proCopy';
import { getLocalFitnessProfile } from '../../services/fitnessProfileService';
import { tr } from '../../i18n/tr.js';

// Plano Personal Trainer: o que o Trainer Hub já faz hoje (inclui tudo do PRO)
const TRAINER_BENEFITS = [
  tr('pro:sheet.trainerHubComA'),
  tr('pro:sheet.alertasDeRiscoE'),
  // Na app iOS o código não concede o teste PRO (App Store 3.1.1): a linha só aparece na web
  ...(isNativeApp() ? [] : [tr('pro:sheet.osTeusAtletasGanham')]),
  tr('pro:sheet.alunosIlimitadosOPlano')
];

/**
 * Folha de upgrade contextual (rápida, não cinemática). Usar dentro de <AnimatePresence>.
 * Topo: a prévia real do gatilho (`preview`, opcional). Meio: os 5 pilares. Fundo: o bloco de compra partilhado.
 * `plan`: 'pro' (por omissão) ou 'trainer' (Personal Trainer).
 */
export default function ProUpgradeSheet({ reason = 'default', plan = 'pro', preview = null, onClose }) {
  const { refreshProfile, isTrainer, isPro } = useAuth();
  const isTrainerPlan = plan === 'trainer';
  const proActive = !isTrainerPlan && Boolean(isPro);
  const offer = useProOffer();
  useOverlay(onClose);
  const reduce = useReducedMotion();
  const [freeStatus, setFreeStatus] = useState('idle');
  const [error, setError] = useState('');
  const [fitness] = useState(() => getLocalFitnessProfile());
  const title = isTrainerPlan ? tr('system:trainer.paywall') : proActive ? tr('pro:sheet.oTeuProEsta') : reasonTitle(reason, fitness);

  useEffect(() => {
    if (!proActive) trackFunnel('paywall_view', { reason: isTrainerPlan ? 'trainer' : reason });
  }, [proActive, isTrainerPlan, reason]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const close = () => {
    if (!proActive) trackFunnel('paywall_dismiss', { reason: isTrainerPlan ? 'trainer' : reason });
    onClose?.();
  };

  const handleStartFree = async () => {
    triggerHaptic(12);
    setFreeStatus('loading');
    setError('');
    const { error: err } = await startFreeTrainer();
    setFreeStatus('idle');
    if (err) {
      setError(friendlyError(err, tr('pro:sheet.naoFoiPossivelAtivar')));
      return;
    }
    refreshProfile?.();
    onClose?.();
  };

  const header = (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-micro uppercase tracking-wider text-zinc-400">{isTrainerPlan ? tr('pro:sheet.abFitnessPersonalTrainer') : tr('pro:sheet.abFitnessPro')}</p>
        <h2 className="font-heading text-title-xl font-bold text-white tracking-tight">{title}</h2>
      </div>

      {preview && !proActive && <div>{preview}</div>}

      {isTrainerPlan ? (
        <ul className="space-y-2.5">
          {TRAINER_BENEFITS.map((b) => (
            <li key={b} className="flex items-start gap-2.5 text-[13px] text-zinc-200">
              <Check className="w-4 h-4 text-white shrink-0 mt-0.5" aria-hidden="true" />
              {b}
            </li>
          ))}
        </ul>
      ) : (
        <div className="space-y-3">
          {/* O que o PRO faz, em concreto (o nome do pilar sozinho não diz nada) */}
          <ul className="space-y-2">
            {pillarsFor(reason, fitness).map((p) => (
              <li key={p.id} className="flex items-start gap-2.5 text-[14px] font-medium text-white">
                <Check className="w-4 h-4 text-pro shrink-0 mt-[3px]" aria-hidden="true" />
                {p.short || p.title}
              </li>
            ))}
          </ul>
          {!proActive && <p className="text-[13px] text-zinc-400">{FREE_KEEPS}</p>}
        </div>
      )}

      {error && <p role="alert" className="text-[12px] text-zinc-300 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2">{error}</p>}
    </div>
  );

  const extra =
    isTrainerPlan && !isTrainer ? (
      <div className="pt-1 space-y-1.5">
        <button
          type="button"
          onClick={handleStartFree}
          disabled={freeStatus === 'loading'}
          className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 glass-btn text-zinc-100 font-semibold text-[13px] rounded-xl px-4 py-3 disabled:opacity-60 cursor-pointer"
        >
          {freeStatus === 'loading' && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
          {tr('pro:sheet.comecarGratisComAte')}
        </button>
        <p className="text-[11px] text-zinc-400 text-center">
          {tr('pro:sheet.semCartaoAssinasQuando')}
        </p>
      </div>
    ) : null;

  // Paywall de app: ecrã inteiro que sobe de baixo (transform e opacity), fechar sempre visível, só o miolo desliza
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[90] bg-app flex flex-col"
      initial={reduce ? { opacity: 0 } : { y: '100%' }}
      animate={reduce ? { opacity: 1 } : { y: 0 }}
      exit={reduce ? { opacity: 0 } : { y: '100%' }}
      transition={{ duration: 0.3, ease: EASE }}
    >
      <div className="shrink-0 flex justify-end px-4 pt-[calc(env(safe-area-inset-top,0px)+6px)]">
        <button type="button" onClick={close} aria-label={tr('pro:sheet.fechar')} className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-zinc-300 hover:text-white cursor-pointer">
          <span className="w-8 h-8 rounded-full bg-white/[0.08] inline-flex items-center justify-center">
            <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          </span>
        </button>
      </div>
      <ProPlanPicker layout="screen" header={header} extra={extra} offer={offer} plan={plan} reason={reason} onActivated={onClose} />
    </motion.div>
  );
}
