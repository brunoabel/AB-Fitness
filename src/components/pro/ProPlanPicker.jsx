import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { startProCheckout, openBillingPortal } from '../../services/billingService';
import { purchaseNativePlan, restoreNativePurchases } from '../../platform/nativePurchases.js';
import { useAuth } from '../../context';
import { triggerHaptic } from '../../utils/audio';
import { billingTerms, monthlyEquivalent, trialTimeline } from '../../utils/priceDisplay';
import { trackFunnel } from '../../services/funnelEvents';
import { scheduleTrialReminder } from '../../platform/nativeNotifications.js';
import { friendlyError } from '../ui/friendlyError';
import { ctaLabel } from './proCopy';

// Gestão de subscrições da Apple: abre a página da conta no iOS (o nativeBoot entrega URLs externos ao sistema)
const APPLE_SUBSCRIPTIONS_URL = 'https://apps.apple.com/account/subscriptions';
// Espera pelo webhook do RevenueCat: 6 releituras do perfil, de 2 em 2 segundos
const ACTIVATION_POLLS = 6;
const ACTIVATION_POLL_MS = 2000;

/**
 * Bloco de compra partilhado pela apresentação (cena 4) e pela folha de upgrade.
 * Ordem (3.1.2): linha temporal do teste, planos com o preço faturado em destaque, CTA único, "Continuar grátis",
 * termos da renovação, Restaurar compras, Termos e Privacidade.
 * `offer`: resultado de useProOffer(). `plan`: 'pro' | 'trainer'.
 */
export default function ProPlanPicker({ offer, plan = 'pro', reason = 'default', showTimeline = true, onActivated, onContinueFree }) {
  const { user, refreshProfile, isPro, hasSubscription, trainerSubscriptionActive } = useAuth();
  const isTrainerPlan = plan === 'trainer';
  const planActivated = isTrainerPlan ? Boolean(trainerSubscriptionActive) : Boolean(isPro);
  const proActive = !isTrainerPlan && Boolean(isPro);
  const { webCheckout, nativeReady, plans, savings, error: loadError, reload, loading } = offer;

  const [billing, setBilling] = useState('annual');
  const [status, setStatus] = useState('idle');
  const [restoreStatus, setRestoreStatus] = useState('idle');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [alreadySubscribed, setAlreadySubscribed] = useState(false);
  const [activating, setActivating] = useState(false);
  const onActivatedRef = useRef(onActivated);
  useEffect(() => {
    onActivatedRef.current = onActivated;
  }, [onActivated]);

  // Depois da compra na App Store o PRO chega ao perfil pelo webhook do RevenueCat (segundos): espera e relê
  useEffect(() => {
    if (!activating) return undefined;
    if (planActivated) {
      triggerHaptic([10, 40, 10]);
      onActivatedRef.current?.();
      return undefined;
    }
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      refreshProfile?.();
      if (tries >= ACTIVATION_POLLS) {
        clearInterval(timer);
        setActivating(false);
        setMessage('Compra concluída. O plano fica ativo em instantes; se não aparecer, toca em Restaurar compras.');
      }
    }, ACTIVATION_POLL_MS);
    return () => clearInterval(timer);
  }, [activating, planActivated, refreshProfile]);

  const hasAnnual = !isTrainerPlan && Boolean(plans.annual?.priceString);
  const chosenKey = isTrainerPlan ? 'trainer' : hasAnnual && billing === 'annual' ? 'pro_annual' : 'pro';
  const chosen = isTrainerPlan ? plans.trainer : chosenKey === 'pro_annual' ? plans.annual : plans.monthly;
  const period = chosenKey === 'pro_annual' ? 'year' : 'month';
  const trialDays = chosenKey === 'pro_annual' ? chosen?.trialDays || 0 : 0;
  const timeline = showTimeline ? trialTimeline({ trialDays, priceString: chosen?.priceString, period }) : [];
  const busy = status === 'loading' || restoreStatus === 'loading' || activating;

  const handleBuy = async () => {
    triggerHaptic(12);
    setStatus('loading');
    setError('');
    setMessage('');
    if (webCheckout) {
      const { error: err, code } = await startProCheckout(chosenKey);
      if (err) {
        setStatus('idle');
        setError(friendlyError(err, 'Não foi possível iniciar a subscrição. Tenta de novo.'));
        setAlreadySubscribed(code === 'already_subscribed');
      }
      return;
    }
    const res = await purchaseNativePlan(chosenKey, user?.id);
    setStatus('idle');
    if (res.purchased && res.isPro) {
      trackFunnel(trialDays > 0 ? 'trial_start' : 'purchase', { reason, plan: chosenKey });
      if (trialDays > 0) scheduleTrialReminder({ trialDays, priceString: chosen?.priceString });
      refreshProfile?.();
      setActivating(true);
      return;
    }
    if (res.error) setError(friendlyError(res.error, 'Não foi possível concluir a compra. Tenta de novo.'));
  };

  const handleRestore = async () => {
    triggerHaptic(10);
    setRestoreStatus('loading');
    setError('');
    setMessage('');
    const res = await restoreNativePurchases(user?.id);
    setRestoreStatus('idle');
    if (res.restored && res.isPro) {
      trackFunnel('restore', { reason });
      refreshProfile?.();
      setMessage('Compras restauradas com sucesso.');
      setActivating(true);
      return;
    }
    if (res.error) setError(friendlyError(res.error, 'Não foi possível restaurar compras. Tenta de novo.'));
  };

  const handleManage = async () => {
    triggerHaptic(10);
    if (!webCheckout) {
      window.open(APPLE_SUBSCRIPTIONS_URL, '_blank');
      return;
    }
    setStatus('loading');
    const { error: err } = await openBillingPortal();
    if (err) {
      setStatus('idle');
      setError(friendlyError(err, 'Não foi possível abrir a gestão da subscrição. Tenta de novo.'));
    }
  };

  const legalLinks = (
    <div className="flex items-center justify-center gap-4 text-[12px] text-zinc-400">
      <a href="/termos" className="min-h-[44px] inline-flex items-center hover:text-zinc-200 underline underline-offset-2">Termos de Utilização</a>
      <span aria-hidden="true">·</span>
      <a href="/privacidade" className="min-h-[44px] inline-flex items-center hover:text-zinc-200 underline underline-offset-2">Política de Privacidade</a>
    </div>
  );

  if (proActive) {
    const canManage = !webCheckout || hasSubscription;
    return (
      <div className="space-y-3">
        <p className="text-[13px] text-zinc-400 leading-relaxed">
          {webCheckout
            ? hasSubscription
              ? 'Mudas de plano, atualizas o cartão ou cancelas no portal de pagamento.'
              : 'O acesso PRO está incluído na tua conta.'
            : 'Se assinaste pela App Store, geres ou cancelas a subscrição nas Definições da conta Apple.'}
        </p>
        {error && <p role="alert" className="text-[12px] text-zinc-300 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2">{error}</p>}
        {canManage && (
          <button type="button" onClick={handleManage} disabled={status === 'loading'} className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 bg-primary text-app font-semibold text-[15px] rounded-full px-4 disabled:opacity-60 cursor-pointer active:scale-[0.98] transition-transform">
            {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {webCheckout ? 'Gerir subscrição' : 'Gerir na App Store'}
          </button>
        )}
      </div>
    );
  }

  const options = isTrainerPlan
    ? []
    : [
        { id: 'annual', label: 'Anual', p: plans.annual, per: 'por ano', sub: plans.annual ? `${monthlyEquivalent(plans.annual)}/mês` : '', badge: savings > 0 ? `Poupa ${savings}%` : null },
        { id: 'monthly', label: 'Mensal', p: plans.monthly, per: 'por mês', sub: '', badge: null }
      ].filter((o) => o.p?.priceString);

  const unavailable = !webCheckout && !nativeReady;

  return (
    <div className="space-y-4">
      {timeline.length > 0 && (
        <ol className="relative pl-5 space-y-3" aria-label="Como funciona o teste grátis">
          <span aria-hidden="true" className="absolute left-[5px] top-1.5 bottom-1.5 w-px bg-white/[0.12]" />
          {timeline.map((step, i) => (
            <li key={step.label} className="relative">
              <span aria-hidden="true" className={`absolute -left-5 top-1 w-[11px] h-[11px] rounded-full border ${i === 0 ? 'bg-white border-white' : 'bg-app border-white/40'}`} />
              <p className="text-[13px] leading-snug"><span className="font-semibold text-white">{step.label}:</span> <span className="text-zinc-300">{step.text}</span></p>
            </li>
          ))}
        </ol>
      )}

      {options.length > 0 && (
        <div role="radiogroup" aria-label="Periodicidade" className="space-y-2">
          {options.map((opt) => {
            const on = billing === opt.id;
            return (
              <motion.button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={on}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  triggerHaptic(8);
                  setBilling(opt.id);
                }}
                className={`w-full min-h-[64px] rounded-2xl border px-4 py-3 text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${on ? 'bg-accent/70 border-accent-hover' : 'bg-white/[0.03] border-white/[0.08]'}`}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-zinc-200">{opt.label}</span>
                    {opt.badge && <span className="text-[11px] font-semibold text-white bg-white/[0.12] rounded-full px-2 py-0.5">{opt.badge}</span>}
                  </span>
                  {opt.sub && <span className="block mt-0.5 text-[12px] text-zinc-400 tabular-nums">{opt.sub}</span>}
                </span>
                <span className="text-right shrink-0">
                  <span className="block font-display text-[17px] font-bold text-white tabular-nums">{opt.p.priceString}</span>
                  <span className="block text-[12px] text-zinc-400">{opt.per}</span>
                </span>
              </motion.button>
            );
          })}
        </div>
      )}

      {loadError && (
        <div role="alert" className="flex items-center justify-between gap-3 text-[12px] text-zinc-200 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2">
          <span>{loadError}</span>
          <button type="button" onClick={reload} className="shrink-0 min-h-[44px] px-2 font-semibold text-white underline underline-offset-2 cursor-pointer">Tentar de novo</button>
        </div>
      )}
      {error && <p role="alert" className="text-[12px] text-zinc-300 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2">{error}</p>}
      {message && <p role="status" className="text-[12px] text-emerald-300 bg-emerald-500/10 border-l-2 border-emerald-400 rounded-r-lg px-3 py-2">{message}</p>}

      {unavailable ? (
        <p className="text-[13px] text-zinc-300 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2.5">
          Os planos da App Store não estão disponíveis neste momento. Tenta novamente dentro de instantes ou usa Restaurar compras.
        </p>
      ) : (
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={alreadySubscribed ? handleManage : handleBuy}
          disabled={busy || loading || (!webCheckout && !chosen)}
          className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 bg-primary text-app font-semibold text-[16px] rounded-full px-4 disabled:opacity-60 cursor-pointer"
        >
          {(status === 'loading' || activating) && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          {activating ? 'A ativar o teu plano' : alreadySubscribed ? 'Gerir subscrição' : ctaLabel({ trialDays, isTrainer: isTrainerPlan })}
        </motion.button>
      )}

      {onContinueFree && (
        <button type="button" onClick={onContinueFree} className="w-full min-h-[44px] text-[14px] font-medium text-zinc-300 hover:text-white cursor-pointer">
          Continuar grátis
        </button>
      )}

      {chosen?.priceString && (
        <p className="text-[11px] text-zinc-400 leading-relaxed text-center">
          {billingTerms({ priceString: chosen.priceString, period, trialDays, store: webCheckout ? 'web' : 'apple' })}
        </p>
      )}

      {!webCheckout && (
        <button type="button" onClick={handleRestore} disabled={busy} className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 text-[13px] font-medium text-zinc-300 hover:text-white disabled:opacity-60 cursor-pointer">
          {restoreStatus === 'loading' && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
          Restaurar compras
        </button>
      )}
      {legalLinks}
    </div>
  );
}
