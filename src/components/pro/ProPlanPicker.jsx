import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { getLocalFitnessProfile } from '../../services/fitnessProfileService';
import AnimatedPrice from './AnimatedPrice';
import { useProPaywall } from '../../hooks/useProPaywall';
import { EASE, SPRING } from './experience/motionSpec';
import { startProCheckout, openBillingPortal, syncNativePurchase } from '../../services/billingService';
import { purchaseNativePlan, restoreNativePurchases } from '../../platform/nativePurchases.js';
import { useAuth } from '../../context';
import { triggerHaptic } from '../../utils/audio';
import { annualizedMonthly, billingTerms, monthlyEquivalent, perSessionPrice, trialTimeline } from '../../utils/priceDisplay';
import { trackFunnel } from '../../services/funnelEvents';
import { scheduleTrialReminder } from '../../platform/nativeNotifications.js';
import { friendlyError } from '../ui/friendlyError';
import { ctaLabel } from './proCopy';
import { tr } from '../../i18n/tr.js';

// Gestão de subscrições da Apple: abre a página da conta no iOS (o nativeBoot entrega URLs externos ao sistema)
const APPLE_SUBSCRIPTIONS_URL = 'https://apps.apple.com/account/subscriptions';
// Espera pelo webhook do RevenueCat: 6 releituras do perfil, de 2 em 2 segundos
const ACTIVATION_POLLS = 6;
const ACTIVATION_POLL_MS = 2000;

/**
 * Bloco de compra partilhado pela apresentação (cena 4) e pela folha de upgrade.
 * Ordem (3.1.2): cartões Anual (faixa "Melhor valor", âncora riscada, custo por treino) e Mensal, com o valor
 * faturado como maior texto de preço; CTA safira único; resumo da cobrança com transição numérica; "Continuar grátis";
 * linha temporal do teste; termos da renovação; Restaurar compras; Termos e Privacidade.
 * `offer`: resultado de useProOffer(). `plan`: 'pro' | 'trainer'.
 * `floatingCta`: mostra o CTA fixo no fundo do ecrã sempre que o CTA normal não está à vista (paywall longo).
 */
export default function ProPlanPicker({ offer, plan = 'pro', reason = 'default', showTimeline = true, floatingCta = false, layout = 'inline', header = null, extra = null, onActivated, onContinueFree }) {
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
  // Depois de uma compra (não de um restauro) o PRO ativo abre a celebração antes de fechar o paywall
  const celebrateOnActivate = useRef(false);
  const { celebrate } = useProPaywall();
  const reduce = useReducedMotion();
  const dotId = useId();
  // Dias por semana do perfil para o "por treino" (sem perfil, a linha fica só com o equivalente mensal)
  const sessionsPerWeek = useMemo(() => getLocalFitnessProfile()?.daysPerWeek, []);
  const [ctaEl, setCtaEl] = useState(null);
  const [ctaOffscreen, setCtaOffscreen] = useState(false);
  const onActivatedRef = useRef(onActivated);

  // CTA flutuante: aparece quando o CTA normal sai do ecrã (abaixo ou acima), some quando volta a estar à vista
  useEffect(() => {
    if (!floatingCta || !ctaEl || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => setCtaOffscreen(!entry.isIntersecting), { threshold: 0.6 });
    io.observe(ctaEl);
    return () => io.disconnect();
  }, [floatingCta, ctaEl]);
  useEffect(() => {
    onActivatedRef.current = onActivated;
  }, [onActivated]);

  // Depois da compra na App Store o PRO chega ao perfil pelo webhook do RevenueCat (segundos): espera e relê
  useEffect(() => {
    if (!activating) return undefined;
    if (planActivated) {
      triggerHaptic([10, 40, 10]);
      if (celebrateOnActivate.current) {
        celebrateOnActivate.current = false;
        setActivating(false);
        celebrate(user?.user_metadata?.full_name);
      } else {
        onActivatedRef.current?.();
      }
      return undefined;
    }
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      syncNativePurchase().finally(() => refreshProfile?.());
      if (tries >= ACTIVATION_POLLS) {
        clearInterval(timer);
        setActivating(false);
        setMessage(tr('pro:picker.compraConcluidaOPlano'));
      }
    }, ACTIVATION_POLL_MS);
    return () => clearInterval(timer);
  }, [activating, planActivated, refreshProfile, celebrate, user]);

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
        setError(friendlyError(err, tr('pro:picker.naoFoiPossivelIniciar')));
        setAlreadySubscribed(code === 'already_subscribed');
      }
      return;
    }
    const res = await purchaseNativePlan(chosenKey, user?.id);
    setStatus('idle');
    // Pagou: conta no funil e agenda o aviso do fim do teste, com ou sem o direito já ativo
    if (res.purchased) {
      trackFunnel(trialDays > 0 ? 'trial_start' : 'purchase', { reason, plan: chosenKey });
      if (trialDays > 0) scheduleTrialReminder({ trialDays, priceString: chosen?.priceString });
    }
    if (res.purchased && res.isPro) {
      // Confirma já no servidor (não depende do webhook); o polling abaixo fica como segunda via
      await syncNativePurchase();
      refreshProfile?.();
      if (!isTrainerPlan) {
        // Direto no provider: sobrevive à troca de vista do paywall quando o PRO ativa
        triggerHaptic([10, 40, 10]);
        celebrate(user?.user_metadata?.full_name);
        return;
      }
      setActivating(true);
      return;
    }
    // Pago, mas a App Store ainda não devolveu o direito ativo: espera pelo servidor e celebra quando chegar
    if (res.purchased) {
      await syncNativePurchase();
      refreshProfile?.();
      celebrateOnActivate.current = !isTrainerPlan;
      setActivating(true);
      return;
    }
    if (res.error) setError(friendlyError(res.error, tr('pro:picker.naoFoiPossivelConcluir')));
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
      await syncNativePurchase();
      refreshProfile?.();
      setMessage(tr('pro:picker.comprasRestauradasComSucesso'));
      setActivating(true);
      return;
    }
    if (res.error) setError(friendlyError(res.error, tr('pro:picker.naoFoiPossivelRestaurar')));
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
      setError(friendlyError(err, tr('pro:picker.naoFoiPossivelAbrir')));
    }
  };

  const legalLinks = (
    <div className="flex items-center justify-center gap-4 text-[12px] text-zinc-400">
      <a href="/termos" className="min-h-[44px] inline-flex items-center hover:text-zinc-200 underline underline-offset-2">{tr('pro:picker.termosDeUtilizacao')}</a>
      <span aria-hidden="true">·</span>
      <a href="/privacidade" className="min-h-[44px] inline-flex items-center hover:text-zinc-200 underline underline-offset-2">{tr('pro:picker.politicaDePrivacidade')}</a>
    </div>
  );

  if (proActive) {
    const canManage = !webCheckout || hasSubscription;
    const activeBody = (
      <div className="space-y-3">
        <p className="text-[13px] text-zinc-400 leading-relaxed">
          {webCheckout
            ? hasSubscription
              ? tr('pro:picker.mudasDePlanoAtualizas')
              : tr('pro:picker.oAcessoProEsta')
            : tr('pro:picker.seAssinastePelaApp')}
        </p>
        {error && <p role="alert" className="text-[12px] text-zinc-300 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2">{error}</p>}
        {canManage && (
          <button type="button" onClick={handleManage} disabled={status === 'loading'} className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 bg-primary text-app font-semibold text-[15px] rounded-full px-4 disabled:opacity-60 cursor-pointer active:scale-[0.98] transition-transform">
            {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {webCheckout ? tr('pro:picker.gerirSubscricao') : tr('pro:picker.gerirNaAppStore')}
          </button>
        )}
      </div>
    );
    if (layout !== 'screen') return activeBody;
    return (
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 pb-6 space-y-4">
        {header}
        {activeBody}
        {extra}
      </div>
    );
  }

  const monthlyEq = plans.annual ? monthlyEquivalent(plans.annual) : '';
  const perSession = perSessionPrice(plans.annual, sessionsPerWeek);
  const unavailable = !webCheckout && !nativeReady;
  const pickBilling = (id) => {
    if (id === billing) return;
    triggerHaptic(8);
    setBilling(id);
  };
  // Cartões: o anual primeiro, com faixa, âncora riscada e custo por treino; o mensal simples ao lado serve de âncora
  const cards = isTrainerPlan
    ? plans.trainer?.priceString
      ? [{ id: 'trainer', title: tr('pro:picker.personalTrainer'), p: plans.trainer, per: tr('pro:picker.porMes') }]
      : []
    : [
        hasAnnual && {
          id: 'annual',
          title: tr('pro:picker.anual'),
          p: plans.annual,
          per: tr('pro:picker.porAno'),
          anchor: annualizedMonthly(plans.monthly, plans.annual),
          detail: [monthlyEq && tr('pro:picker.porMesCurto', { value: monthlyEq }), perSession && tr('pro:picker.porTreino', { perSession: perSession })].filter(Boolean).join(' · '),
          ribbon: savings > 0 ? tr('pro:picker.melhorValorPoupa', { savings }) : tr('pro:picker.melhorValor')
        },
        plans.monthly?.priceString && { id: 'monthly', title: tr('pro:picker.mensal'), p: plans.monthly, per: tr('pro:picker.porMes') }
      ].filter(Boolean);
  const selectable = cards.length > 1;
  const ctaText = activating ? tr('pro:picker.aAtivarOTeu') : alreadySubscribed ? tr('pro:picker.gerirSubscricao') : ctaLabel({ trialDays, isTrainer: isTrainerPlan });

  const cardsBlock = (
    <>
      {cards.length > 0 && (
        <div role={selectable ? 'radiogroup' : undefined} aria-label={selectable ? tr('pro:picker.escolheOPlano') : undefined} className="space-y-3 pt-2">
          {cards.map((c) => {
            const on = !selectable || billing === c.id;
            const Tag = selectable ? motion.button : motion.div;
            return (
              <Tag
                key={c.id}
                {...(selectable ? { type: 'button', role: 'radio', 'aria-checked': on, onClick: () => pickBilling(c.id), whileTap: { scale: 0.98 } } : {})}
                className={`relative block w-full text-left rounded-2xl border px-4 pb-3.5 ${c.ribbon ? 'pt-5' : 'pt-3.5'} transition-[background-color,border-color,box-shadow] duration-300 ${selectable ? 'cursor-pointer' : ''} ${
                  on ? 'border-pro bg-pro/[0.09] shadow-[0_14px_40px_-16px_var(--color-pro-glow)]' : 'border-white/[0.10] bg-white/[0.02]'
                }`}
              >
                {/* Passagem de luz no cartão recomendado sempre que fica selecionado */}
                {on && c.ribbon && !reduce && (
                  <span aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
                    <motion.span
                      className="absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/[0.10] to-transparent will-change-transform"
                      initial={{ x: '-120%' }}
                      animate={{ x: '420%' }}
                      transition={{ duration: 1.1, delay: 0.2, ease: EASE }}
                    />
                  </span>
                )}
                {c.ribbon && (
                  <span className="absolute -top-2.5 left-4 rounded-full bg-gradient-to-r from-pro-cta to-pro-strong px-2.5 py-[3px] text-[10.5px] font-bold uppercase tracking-wider text-white tabular-nums">
                    {c.ribbon}
                  </span>
                )}
                <span className="relative flex items-center gap-3">
                  {selectable && (
                    <span aria-hidden="true" className={`shrink-0 w-[22px] h-[22px] rounded-full border-2 inline-flex items-center justify-center transition-colors ${on ? 'border-pro' : 'border-white/25'}`}>
                      {on && <motion.span layoutId={dotId} transition={SPRING} className="w-[10px] h-[10px] rounded-full bg-pro" />}
                    </span>
                  )}
                  <span className="flex-1 min-w-0">
                    <span className="block text-[16px] font-semibold text-white">{c.title}</span>
                    {c.detail && <span className="block mt-0.5 text-[12px] text-zinc-300 tabular-nums">{c.detail}</span>}
                  </span>
                  <span className="shrink-0 text-right">
                    {c.anchor && (
                      <span className="block text-[12px] text-zinc-500 tabular-nums">
                        <span className="sr-only">{tr('pro:picker.t12MesesNoMensal')} </span>
                        <s>{c.anchor}</s>
                      </span>
                    )}
                    <span className="block font-display text-[24px] leading-tight font-bold text-white tabular-nums tracking-tight">{c.p.priceString}</span>
                    <span className="block text-[11px] text-zinc-400">{c.per}</span>
                  </span>
                </span>
              </Tag>
            );
          })}
        </div>
      )}
    </>
  );
  const noticesBlock = (
    <>
      {loadError && (
        <div role="alert" className="flex items-center justify-between gap-3 text-[12px] text-zinc-200 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2">
          <span>{loadError}</span>
          <button type="button" onClick={reload} className="shrink-0 min-h-[44px] px-2 font-semibold text-white underline underline-offset-2 cursor-pointer">{tr('pro:picker.tentarDeNovo')}</button>
        </div>
      )}
      {error && <p role="alert" className="text-[12px] text-zinc-300 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2">{error}</p>}
      {message && <p role="status" className="text-[12px] text-emerald-300 bg-emerald-500/10 border-l-2 border-emerald-400 rounded-r-lg px-3 py-2">{message}</p>}
    </>
  );
  const ctaBlock = (
    <>
      {unavailable ? (
        <p className="text-[13px] text-zinc-300 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2.5">
          {tr('pro:picker.osPlanosDaApp')}
        </p>
      ) : (
        <motion.button
          ref={setCtaEl}
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={alreadySubscribed ? handleManage : handleBuy}
          disabled={busy || loading || (!webCheckout && !chosen)}
          className="relative overflow-hidden w-full min-h-[58px] inline-flex items-center justify-center gap-2 rounded-full px-4 bg-gradient-to-b from-pro-cta to-pro-strong text-white font-bold text-[17px] tracking-tight border border-white/15 shadow-[0_16px_40px_-14px_var(--color-pro-glow)] disabled:opacity-60 cursor-pointer"
        >
          {/* Passagem de luz periódica: o olhar volta ao CTA sem brilho permanente; desligada com movimento reduzido */}
          {!reduce && !loading && !busy && chosen?.priceString && (
            <motion.span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1/4 -skew-x-12 pointer-events-none bg-gradient-to-r from-transparent via-white/30 to-transparent will-change-transform"
              initial={{ x: '-150%' }}
              animate={{ x: '550%' }}
              transition={{ duration: 1.2, delay: 1.2, repeat: Infinity, repeatDelay: 3.2, ease: EASE }}
            />
          )}
          {(status === 'loading' || activating) && <Loader2 className="relative w-4 h-4 animate-spin" aria-hidden="true" />}
          <span className="relative">{ctaText}</span>
        </motion.button>
      )}
    </>
  );
  const floatingBlock = (
    <>
      {floatingCta &&
        typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {ctaOffscreen && !unavailable && !alreadySubscribed && chosen?.priceString && (
              <motion.div
                key="floating-cta"
                initial={reduce ? { opacity: 0 } : { y: '110%' }}
                animate={reduce ? { opacity: 1 } : { y: 0 }}
                exit={reduce ? { opacity: 0 } : { y: '110%' }}
                transition={SPRING}
                className="fixed inset-x-0 bottom-0 z-[96] px-6 pt-6 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] bg-gradient-to-t from-app via-app/95 to-transparent pointer-events-none"
              >
                <div className="max-w-md mx-auto pointer-events-auto">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={handleBuy}
                    disabled={busy || loading}
                    className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 rounded-full px-4 bg-gradient-to-b from-pro-cta to-pro-strong text-white font-bold text-[16px] tracking-tight border border-white/15 shadow-[0_16px_40px_-14px_var(--color-pro-glow)] disabled:opacity-60 cursor-pointer"
                  >
                    {(status === 'loading' || activating) && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    {ctaText}
                  </motion.button>
                  <p className="mt-1.5 text-center text-[11px] text-zinc-400 tabular-nums">
                    {`${trialDays > 0 ? tr('pro:picker.semCobrancaHojeDepois') : ''}${chosen.priceString} ${period === 'year' ? tr('pro:picker.porAno') : tr('pro:picker.porMes')}.`}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
  const priceBlock = (
    <>
      {!unavailable && chosen?.priceString && !alreadySubscribed && (
        <p className="-mt-1 text-[12px] text-zinc-300 text-center tabular-nums">
          {trialDays > 0 ? tr('pro:picker.semCobrancaHojeDepois') : ''}
          <AnimatedPrice plan={chosen} className="font-semibold text-white" />
          {tr('pro:picker.cancelasQuandoQuiseres', { value: period === 'year' ? tr('pro:picker.porAno') : tr('pro:picker.porMes') })}
        </p>
      )}
    </>
  );
  const continueBlock = (
    <>
      {onContinueFree && (
        <button type="button" onClick={onContinueFree} className="w-full min-h-[44px] text-[14px] font-medium text-zinc-400 hover:text-white cursor-pointer">
          {tr('pro:picker.continuarGratis')}
        </button>
      )}
    </>
  );
  const timelineBlock = (
    <>
      {timeline.length > 0 && (
        <ol className="relative pl-5 space-y-3 rounded-2xl" aria-label={tr('pro:picker.comoFuncionaOTeste')}>
          <span aria-hidden="true" className="absolute left-[5px] top-1.5 bottom-1.5 w-px bg-gradient-to-b from-pro to-white/[0.12]" />
          {timeline.map((step, i) => (
            <li key={step.label} className="relative">
              <span aria-hidden="true" className={`absolute -left-5 top-1 w-[11px] h-[11px] rounded-full border ${i === 0 ? 'bg-pro border-pro' : 'bg-app border-white/40'}`} />
              <p className="text-[13px] leading-snug"><span className="font-semibold text-white">{step.label}:</span> <span className="text-zinc-300">{step.text}</span></p>
            </li>
          ))}
        </ol>
      )}
    </>
  );
  const termsBlock = (
    <>
      {chosen?.priceString && (
        <p className="text-[11px] text-zinc-400 leading-relaxed text-center">
          {billingTerms({ priceString: chosen.priceString, period, trialDays, store: webCheckout ? 'web' : 'apple' })}
        </p>
      )}
    </>
  );
  const restoreBlock = (
    <>
      {!webCheckout && (
        <button type="button" onClick={handleRestore} disabled={busy} className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 text-[13px] font-medium text-zinc-300 hover:text-white disabled:opacity-60 cursor-pointer">
          {restoreStatus === 'loading' && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
          {tr('pro:picker.restaurarCompras')}
        </button>
      )}
    </>
  );
  // Ecrã inteiro (paywall de app): só o miolo desliza; CTA, preço, condições e Restaurar ficam fixos em baixo
  if (layout === 'screen') {
    return (
      <div className="flex flex-col flex-1 min-h-0">
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 pb-4 space-y-4">
          {header}
          {cardsBlock}
          {noticesBlock}
          {timelineBlock}
          {extra}
        </div>
        <div className="shrink-0 border-t border-white/[0.08] bg-app px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2">
          {ctaBlock}
          {continueBlock}
          {termsBlock}
          <div className="flex flex-wrap items-center justify-center gap-x-4 text-[12px] text-zinc-400">
            {!webCheckout && (
              <button type="button" onClick={handleRestore} disabled={busy} className="min-h-[44px] inline-flex items-center gap-1.5 font-medium text-zinc-200 hover:text-white disabled:opacity-60 cursor-pointer">
                {restoreStatus === 'loading' && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                {tr('pro:picker.restaurarCompras')}
              </button>
            )}
            <a href="/termos" className="min-h-[44px] inline-flex items-center underline underline-offset-2 hover:text-zinc-200">{tr('pro:picker.termos')}</a>
            <a href="/privacidade" className="min-h-[44px] inline-flex items-center underline underline-offset-2 hover:text-zinc-200">{tr('pro:picker.privacidade')}</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {cardsBlock}
      {noticesBlock}
      {ctaBlock}
      {floatingBlock}
      {priceBlock}
      {continueBlock}
      {timelineBlock}
      {termsBlock}
      {restoreBlock}
      {legalLinks}
    </div>
  );
}
