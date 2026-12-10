import { useCallback, useEffect, useState } from 'react';
import { getPlanPrices } from '../../services/billingService';
import { canSellOnWeb } from '../../platform/native.js';
import { isNativePurchasesConfigured, fetchNativeOfferings } from '../../platform/nativePurchases.js';
import { useAuth } from '../../context';
import { WEB_TRIAL_DAYS } from '../../utils/stripeEntitlements';
import { savingsPct } from '../../utils/priceDisplay';
import { friendlyError } from '../ui/friendlyError';
import { tr } from '../../i18n/tr.js';
import { currentLocale } from '../../i18n/tr.js';

/** Preço web da Stripe ({ amount em cêntimos, currency, interval }) no mesmo formato do StoreKit. */
function fromStripe(p, trialDays = 0) {
  if (!p?.amount) return null;
  const currencyCode = String(p.currency || 'eur').toUpperCase();
  const price = p.amount / 100;
  let priceString = '';
  try {
    priceString = new Intl.NumberFormat(currentLocale() === 'en' ? 'en' : currencyCode === 'BRL' ? 'pt-BR' : 'pt-PT', { style: 'currency', currency: currencyCode }).format(price);
  } catch {
    priceString = `${price.toFixed(2).replace('.', ',')} ${currencyCode}`;
  }
  return { identifier: '', priceString, price, currencyCode, pricePerMonthString: null, trialDays };
}

/**
 * Oferta do PRO para este utilizador: preços da App Store (RevenueCat, com elegibilidade do teste) dentro da app iOS,
 * preços da Stripe na web. Nunca há preços fixos no código (Guideline 3.1.2).
 */
export function useProOffer({ enabled = true } = {}) {
  const { user, hasSubscription, trialEndsAt } = useAuth();
  const webCheckout = canSellOnWeb();
  const nativeReady = !webCheckout && isNativePurchasesConfigured();
  const [plans, setPlans] = useState({ monthly: null, annual: null, trainer: null });
  const [loading, setLoading] = useState(enabled && (webCheckout || nativeReady));
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    if (webCheckout) {
      // Teste web: só no anual e só para quem nunca teve cliente Stripe nem teste de PT (o servidor confirma)
      const webTrial = !hasSubscription && !trialEndsAt ? WEB_TRIAL_DAYS : 0;
      getPlanPrices().then((p) => {
        if (!alive) return;
        setPlans({ monthly: fromStripe(p?.pro), annual: fromStripe(p?.proAnnual, webTrial), trainer: fromStripe(p?.trainer) });
        setLoading(false);
      });
    } else if (nativeReady) {
      fetchNativeOfferings(user?.id)
        .then((o) => {
          if (!alive) return;
          if (!o) throw new Error(tr('pro:offer.naoFoiPossivelCarregar'));
          setPlans({ monthly: o.pro, annual: o.proAnnual, trainer: o.trainer });
        })
        .catch((err) => alive && setError(friendlyError(err, tr('pro:offer.naoFoiPossivelCarregar'))))
        .finally(() => alive && setLoading(false));
    }
    return () => {
      alive = false;
    };
  }, [enabled, webCheckout, nativeReady, user?.id, hasSubscription, trialEndsAt, tick]);

  const reload = useCallback(() => {
    setError('');
    setLoading(true);
    setTick((t) => t + 1);
  }, []);

  return {
    webCheckout,
    nativeReady,
    loading,
    error,
    reload,
    plans,
    savings: savingsPct(plans.monthly, plans.annual),
    trialDays: plans.annual?.trialDays || 0
  };
}
