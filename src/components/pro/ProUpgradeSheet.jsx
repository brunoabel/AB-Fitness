import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { ModalBackdrop, ModalPanel } from '../ui/Modal';
import VerifiedBadge from '../ui/VerifiedBadge';
import { startProCheckout, openBillingPortal, getPlanPrices } from '../../services/billingService';
import { annualSavingsPct, formatPrice } from '../../utils/stripeEntitlements';
import { canSellOnWeb } from '../../platform/native.js';
import {
  isNativePurchasesConfigured,
  fetchNativeOfferings,
  purchaseNativePlan,
  restoreNativePurchases
} from '../../platform/nativePurchases.js';
import { useAuth } from '../../context';
import { triggerHaptic } from '../../utils/audio';
import { startFreeTrainer } from '../../services/trainerService';
import { L } from '../../utils/hubLocale';
import { friendlyError } from '../ui/friendlyError';

// Só o que o PRO desbloqueia hoje no app; nada de promessas de funcionalidades por lançar
const PRO_BENEFITS = [
  'Selo Respect no teu perfil: destaca-te como membro respeitado no teu grupo',
  'Mesociclo de 5 semanas com RIR alvo por semana e deload planeado',
  'AB Coach com até 50 mensagens por dia (5 no plano gratuito)',
  'Escudo de sequência: um treino falhado por semana não quebra a tua chama'
];

// Plano Personal Trainer: o que o Trainer Hub já faz hoje (inclui tudo do PRO)
const TRAINER_BENEFITS = [
  'Trainer Hub com a tua lista de atletas, código de convite e construtor de programas',
  'Alertas de risco e check-ins pós-treino de cada atleta',
  'Os teus atletas ganham 14 dias de PRO ao entrar com o teu código',
  'Alunos ilimitados (o plano grátis vai até 3) e tudo o que o PRO desbloqueia'
];

// Gestão de subscrições da Apple: abre a página da conta no iOS (o nativeBoot entrega URLs externos ao sistema)
const APPLE_SUBSCRIPTIONS_URL = 'https://apps.apple.com/account/subscriptions';
// Espera pelo webhook do RevenueCat: 6 releituras do perfil, de 2 em 2 segundos
const ACTIVATION_POLLS = 6;
const ACTIVATION_POLL_MS = 2000;

const REASON_TITLES = {
  default: 'O que o PRO desbloqueia',
  mesocycles: 'O mesociclo faz parte do PRO',
  plan_adjusted: 'O teu plano pede um ajuste',
  coach_limit: 'Mais conversas com o AB Coach',
  trial_ending: 'O teu teste PRO está a terminar',
  trial_ended: 'O teu teste PRO terminou',
  trainer: 'Acompanha os teus atletas na AB Fitness'
};

/**
 * Folha de upgrade: explica o plano e abre o Stripe Checkout. Usar dentro de <AnimatePresence>.
 * `plan`: 'pro' (por omissão) ou 'trainer' (Personal Trainer).
 */
export default function ProUpgradeSheet({ reason = 'default', plan = 'pro', onClose }) {
  const { user, refreshProfile, isTrainer, isPro, hasSubscription, trainerSubscriptionActive } = useAuth();
  const [status, setStatus] = useState('idle');
  const [freeStatus, setFreeStatus] = useState('idle');
  const [restoreStatus, setRestoreStatus] = useState('idle');
  const [error, setError] = useState('');
  const [restoreMessage, setRestoreMessage] = useState('');
  const [alreadySubscribed, setAlreadySubscribed] = useState(false);
  const [prices, setPrices] = useState(null);
  const [nativeOfferings, setNativeOfferings] = useState(null);
  const [nativeLoadError, setNativeLoadError] = useState('');
  const [billing, setBilling] = useState('annual'); // 'annual' | 'monthly' (só no PRO, quando há preço anual)
  // Depois de uma compra/restauro na App Store o PRO chega ao perfil pelo webhook do RevenueCat (segundos):
  // a folha espera e relê o perfil em vez de fechar com o plano ainda por mostrar
  const [activating, setActivating] = useState(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  const isTrainerPlan = plan === 'trainer';
  const planActivated = isTrainerPlan ? Boolean(trainerSubscriptionActive) : Boolean(isPro);

  useEffect(() => {
    if (!activating) return undefined;
    // Plano já no perfil: fecha a folha (desmonta, por isso não é preciso limpar o estado)
    if (planActivated) {
      onCloseRef.current?.();
      return undefined;
    }
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      refreshProfile?.();
      if (tries >= ACTIVATION_POLLS) {
        clearInterval(timer);
        setActivating(false);
        setRestoreMessage('Compra concluída. O plano fica ativo em instantes; se não aparecer, toca em Restaurar compras.');
      }
    }, ACTIVATION_POLL_MS);
    return () => clearInterval(timer);
  }, [activating, planActivated, refreshProfile]);
  // Dentro da app iOS a subscrição é vendida pela Apple (Guideline 3.1.1): sem checkout Stripe nem preços web
  const webCheckout = canSellOnWeb();
  const nativePurchasesReady = !webCheckout && isNativePurchasesConfigured();
  const benefits = isTrainerPlan ? TRAINER_BENEFITS : PRO_BENEFITS;
  // Quem já tem PRO (loja, Stripe, PT ou passe) vê o estado e a gestão, nunca um segundo botão de compra
  const proActive = !isTrainerPlan && Boolean(isPro);
  const title = isTrainerPlan
    ? REASON_TITLES.trainer
    : proActive
      ? 'O teu PRO está ativo'
      : (REASON_TITLES[reason] || REASON_TITLES.default);

  useEffect(() => {
    if (!webCheckout) return undefined;
    let alive = true;
    getPlanPrices().then((p) => alive && setPrices(p));
    return () => {
      alive = false;
    };
  }, [webCheckout]);

  const loadNativeOfferings = async () => {
    if (!nativePurchasesReady) return;
    setNativeLoadError('');
    try {
      const o = await fetchNativeOfferings(user?.id);
      setNativeOfferings(o);
    } catch (err) {
      setNativeLoadError(friendlyError(err, 'Não foi possível carregar os planos da App Store.'));
    }
  };

  useEffect(() => {
    if (!nativePurchasesReady) return undefined;
    let alive = true;
    fetchNativeOfferings(user?.id)
      .then((o) => {
        if (alive) setNativeOfferings(o);
      })
      .catch((err) => {
        if (alive) setNativeLoadError(friendlyError(err, 'Não foi possível carregar os planos da App Store.'));
      });
    return () => {
      alive = false;
    };
  }, [nativePurchasesReady, user?.id]);

  const hasWebAnnual = webCheckout && !isTrainerPlan && Boolean(prices?.proAnnual);
  const hasNativeAnnual = !webCheckout && !isTrainerPlan && Boolean(nativeOfferings?.proAnnual?.priceString);
  const hasAnnual = hasWebAnnual || hasNativeAnnual;
  const chosen = isTrainerPlan ? 'trainer' : hasAnnual && billing === 'annual' ? 'pro_annual' : 'pro';
  const savings = annualSavingsPct(prices?.pro, prices?.proAnnual);
  const chosenPrice = chosen === 'trainer' ? prices?.trainer : chosen === 'pro_annual' ? prices?.proAnnual : prices?.pro;
  const chosenNativePrice = chosen === 'trainer'
    ? nativeOfferings?.trainer?.priceString
    : chosen === 'pro_annual'
      ? nativeOfferings?.proAnnual?.priceString
      : nativeOfferings?.pro?.priceString;

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCheckout = async () => {
    triggerHaptic(12);
    setStatus('loading');
    setError('');
    const { error: err, code } = await startProCheckout(chosen);
    if (err) {
      setStatus('idle');
      setError(friendlyError(err, 'Não foi possível iniciar a subscrição. Tenta de novo.'));
      setAlreadySubscribed(code === 'already_subscribed');
    }
  };

  const handleManage = async () => {
    triggerHaptic(12);
    setStatus('loading');
    const { error: err } = await openBillingPortal();
    if (err) {
      setStatus('idle');
      setError(friendlyError(err, 'Não foi possível abrir a gestão da subscrição. Tenta de novo.'));
    }
  };

  const handleManageNative = () => {
    triggerHaptic(10);
    window.open(APPLE_SUBSCRIPTIONS_URL, '_blank');
  };

  const handleStartFree = async () => {
    triggerHaptic(12);
    setFreeStatus('loading');
    setError('');
    const { error: err } = await startFreeTrainer();
    setFreeStatus('idle');
    if (err) {
      setError(friendlyError(err, 'Não foi possível ativar a conta de treinador. Tenta de novo.'));
      return;
    }
    refreshProfile?.();
    onClose?.();
  };

  const handleNativePurchase = async () => {
    triggerHaptic(12);
    setStatus('loading');
    setError('');
    setRestoreMessage('');
    const res = await purchaseNativePlan(chosen, user?.id);
    setStatus('idle');
    if (res.purchased && res.isPro) {
      refreshProfile?.();
      setActivating(true);
      return;
    }
    if (res.error) setError(friendlyError(res.error, 'Não foi possível concluir a compra. Tenta de novo.'));
  };

  const handleRestorePurchases = async () => {
    triggerHaptic(10);
    setRestoreStatus('loading');
    setError('');
    setRestoreMessage('');
    const res = await restoreNativePurchases(user?.id);
    setRestoreStatus('idle');
    if (res.restored && res.isPro) {
      refreshProfile?.();
      setRestoreMessage('Compras restauradas com sucesso.');
      setActivating(true);
      return;
    }
    if (res.error) setError(friendlyError(res.error, 'Não foi possível restaurar compras. Tenta de novo.'));
  };

  return (
    <ModalBackdrop
      className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <ModalPanel
        onClose={onClose}
        ariaLabel={title}
        className="w-full sm:max-w-md max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] overflow-y-auto overscroll-contain bg-surface border border-white/[0.08] rounded-t-3xl sm:rounded-3xl p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-400">{isTrainerPlan ? 'AB Fitness Personal Trainer' : 'AB Fitness PRO'}</p>
            <h2 className="font-display text-xl font-black text-white tracking-tight">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 inline-flex items-center justify-center rounded-full text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <ul className="space-y-2.5">
          {benefits.map((b, idx) => (
            <li key={b} className="flex items-start gap-2.5 text-[13px] text-zinc-200">
              {!isTrainerPlan && idx === 0 ? (
                <VerifiedBadge size={16} className="mt-0.5" />
              ) : (
                <Check className="w-4 h-4 text-white shrink-0 mt-0.5" aria-hidden="true" />
              )}
              {b}
            </li>
          ))}
        </ul>

        {hasAnnual && !proActive && (
          <div role="radiogroup" aria-label="Periodicidade" className="grid grid-cols-2 gap-2">
            {[
              {
                id: 'annual',
                label: 'Anual',
                price: prices?.proAnnual,
                nativePrice: nativeOfferings?.proAnnual?.priceString,
                note: webCheckout && savings > 0 ? `Poupa ${savings}%` : null
              },
              {
                id: 'monthly',
                label: 'Mensal',
                price: prices?.pro,
                nativePrice: nativeOfferings?.pro?.priceString,
                note: null
              }
            ].map((opt) => {
              const on = billing === opt.id;
              const priceLabel = webCheckout
                ? (opt.price ? formatPrice(opt.price.amount, opt.price.currency) : '–')
                : (opt.nativePrice || '–');
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    triggerHaptic(8);
                    setBilling(opt.id);
                  }}
                  className={`relative min-h-[64px] rounded-2xl border px-3.5 py-2.5 text-left cursor-pointer transition-colors ${
                    on ? 'bg-accent/70 border-accent-hover' : 'bg-white/[0.03] border-white/[0.08] hover:border-white/[0.16]'
                  }`}
                >
                  <span className="block text-[12px] font-semibold text-zinc-300">{opt.label}</span>
                  <span className="block text-[15px] font-bold text-white tabular-nums">
                    {priceLabel}
                    <span className="text-[11px] font-medium text-zinc-400">{opt.id === 'annual' ? ' /ano' : ' /mês'}</span>
                  </span>
                  {opt.note && (
                    <span className="absolute top-2 right-2.5 text-[10px] font-bold text-white bg-white/[0.12] rounded-full px-2 py-0.5">{opt.note}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {proActive && (
          <p className="text-[12px] text-zinc-400">
            {webCheckout
              ? hasSubscription
                ? 'Mudas de plano, atualizas o cartão ou cancelas no portal de pagamento.'
                : 'O acesso PRO está incluído na tua conta.'
              : 'Se assinaste pela App Store, geres ou cancelas a subscrição nas Definições da conta Apple.'}
          </p>
        )}

        {webCheckout && !proActive && (
          <p className="text-[12px] text-zinc-400">
            {chosenPrice
              ? `Começa com 14 dias grátis. Depois, ${formatPrice(chosenPrice.amount, chosenPrice.currency)} ${chosenPrice.interval === 'year' ? 'por ano' : 'por mês'}. Cancelas quando quiseres.`
              : 'A subscrição começa com 14 dias grátis. O preço aparece na página de pagamento, antes de confirmares.'}
          </p>
        )}

        {!webCheckout && !proActive && (
          <p className="text-[12px] text-zinc-400">
            {chosenNativePrice
              ? `Subscrição App Store (${chosenNativePrice} ${chosen === 'pro_annual' ? 'por ano' : 'por mês'}). Renovação automática; podes cancelar a qualquer momento nas Definições da conta Apple.`
              : 'Subscrição gerida pela App Store com renovação automática. Podes cancelar a qualquer momento nas Definições da conta Apple.'}
          </p>
        )}

        {nativeLoadError && (
          <div role="alert" className="flex items-center justify-between gap-3 text-[12px] text-zinc-200 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2">
            <span>{nativeLoadError}</span>
            <button type="button" onClick={loadNativeOfferings} className="shrink-0 min-h-[44px] px-2 font-semibold text-white underline underline-offset-2 cursor-pointer">
              Tentar de novo
            </button>
          </div>
        )}
        {error && <p role="alert" className="text-[12px] text-zinc-300 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2">{error}</p>}
        {restoreMessage && <p role="status" className="text-[12px] text-emerald-300 bg-emerald-500/10 border-l-2 border-emerald-400 rounded-r-lg px-3 py-2">{restoreMessage}</p>}

        {webCheckout && proActive ? (
          hasSubscription && (
            <button
              type="button"
              onClick={handleManage}
              disabled={status === 'loading'}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 bg-primary text-app font-semibold text-sm rounded-xl px-4 py-3.5 disabled:opacity-60 cursor-pointer"
            >
              {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              Gerir subscrição
            </button>
          )
        ) : webCheckout ? (
          <button
            type="button"
            onClick={alreadySubscribed ? handleManage : handleCheckout}
            disabled={status === 'loading'}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 bg-primary text-app font-semibold text-sm rounded-xl px-4 py-3.5 disabled:opacity-60"
          >
            {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {alreadySubscribed ? 'Gerir subscrição' : isTrainerPlan ? 'Assinar Personal Trainer' : 'Assinar PRO'}
          </button>
        ) : (
          <div className="space-y-2.5">
            {proActive ? (
              <button
                type="button"
                onClick={handleManageNative}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 bg-primary text-app font-semibold text-sm rounded-xl px-4 py-3.5 cursor-pointer"
              >
                Gerir na App Store
              </button>
            ) : nativePurchasesReady ? (
              <button
                type="button"
                onClick={handleNativePurchase}
                disabled={status === 'loading' || restoreStatus === 'loading' || activating}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 bg-primary text-app font-semibold text-sm rounded-xl px-4 py-3.5 disabled:opacity-60 cursor-pointer"
              >
                {(status === 'loading' || activating) && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                {activating ? 'A ativar o teu plano' : isTrainerPlan ? 'Assinar Personal Trainer' : 'Assinar PRO'}
              </button>
            ) : (
              <p className="text-[13px] text-zinc-300 bg-surface-2 border-l-2 border-accent-hover rounded-r-lg px-3 py-2.5">
                Os planos da App Store não estão disponíveis neste momento. Tenta novamente dentro de instantes ou usa Restaurar compras.
              </p>
            )}

            <button
              type="button"
              onClick={handleRestorePurchases}
              disabled={restoreStatus === 'loading' || status === 'loading'}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200 font-medium text-[13px] rounded-xl px-4 py-2.5 disabled:opacity-60 cursor-pointer transition-colors"
            >
              {restoreStatus === 'loading' && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              Restaurar compras
            </button>

            <div className="flex items-center justify-center gap-4 pt-1 text-[11px] text-zinc-400">
              <a href="/termos" className="hover:text-zinc-200 underline underline-offset-2">
                Termos de Utilização
              </a>
              <span aria-hidden="true">·</span>
              <a href="/privacidade" className="hover:text-zinc-200 underline underline-offset-2">
                Política de Privacidade
              </a>
            </div>
          </div>
        )}

        {isTrainerPlan && !isTrainer && (
          <div className="pt-1 space-y-1.5">
            <button
              type="button"
              onClick={handleStartFree}
              disabled={freeStatus === 'loading' || status === 'loading'}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 glass-btn text-zinc-100 font-semibold text-[13px] rounded-xl px-4 py-3 disabled:opacity-60 cursor-pointer"
            >
              {freeStatus === 'loading' && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              {L('Começar grátis com até 3 alunos', 'Começar grátis com até 3 alunos')}
            </button>
            <p className="text-[11px] text-zinc-400 text-center">
              {L('Sem cartão. Assinas quando quiseres alunos ilimitados.', 'Sem cartão. Assine quando quiser alunos ilimitados.')}
            </p>
          </div>
        )}
      </ModalPanel>
    </ModalBackdrop>
  );
}
