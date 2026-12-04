/**
 * Direitos de subscrição Stripe (lógica pura, partilhada pelo webhook e pelos testes).
 * - PRO: qualquer subscrição ativa ou em teste.
 * - Personal Trainer: subscrição ativa com o preço STRIPE_TRAINER_PRICE_ID. Inclui o PRO e dá role 'coach'.
 */

const ACTIVE_STATUSES = new Set(['active', 'trialing']);

export function subscriptionPriceIds(subscription) {
  const items = subscription?.items?.data;
  if (!Array.isArray(items)) return [];
  return items.map((item) => item?.price?.id).filter((id) => typeof id === 'string' && id);
}

/** Calcula os direitos a partir de TODAS as subscrições do cliente (o estado atual, não a ordem dos eventos). */
export function computeEntitlements(subscriptions, trainerPriceId) {
  const list = Array.isArray(subscriptions) ? subscriptions : [];
  const active = list.filter((s) => ACTIVE_STATUSES.has(s?.status));
  const trainerId = typeof trainerPriceId === 'string' ? trainerPriceId.trim() : '';
  return {
    isPro: active.length > 0,
    trainerActive: Boolean(trainerId) && active.some((s) => subscriptionPriceIds(s).includes(trainerId)),
    trialing: active.some((s) => s.status === 'trialing')
  };
}

/**
 * Patch a aplicar em public.profiles.
 * A role só muda entre 'athlete' e 'coach', e só é revertida quando foi o próprio Stripe a concedê-la
 * (trainer_role_from_stripe): um PT promovido por um admin nunca perde o acesso por causa da faturação.
 * Com a coluna trainer_free_tier, o fim da assinatura passa o PT ao plano grátis em vez de o tirar do Hub.
 * As colunas do plano Trainer só entram no patch quando já existem no perfil (migration 20261146).
 */
export function buildEntitlementPatch(profile, entitlements, { customerId = null, now = new Date().toISOString() } = {}) {
  const patch = {
    is_pro: entitlements.isPro,
    is_premium: entitlements.isPro,
    updated_at: now
  };
  if (customerId) patch.stripe_customer_id = customerId;
  if (entitlements.trialing && !profile?.trial_granted_at) patch.trial_granted_at = now;

  const hasTrainerColumns = Boolean(profile) && Object.prototype.hasOwnProperty.call(profile, 'trainer_subscription_active');
  if (!hasTrainerColumns) return patch;

  patch.trainer_subscription_active = entitlements.trainerActive;
  const role = profile.role || 'athlete';
  if (entitlements.trainerActive && role === 'athlete') {
    patch.role = 'coach';
    patch.trainer_role_from_stripe = true;
  } else if (!entitlements.trainerActive && profile.trainer_role_from_stripe) {
    // Com o plano grátis (migration 20261208) o PT continua no Hub, limitado a 3 alunos; sem ela, volta a atleta.
    const hasFreeTier = Object.prototype.hasOwnProperty.call(profile, 'trainer_free_tier');
    if (role === 'coach') {
      if (hasFreeTier) patch.trainer_free_tier = true;
      else patch.role = 'athlete';
    }
    patch.trainer_role_from_stripe = false;
  }
  return patch;
}

/**
 * Junta as outras origens de acesso ao estado da Stripe antes de gravar o perfil:
 * PRO comprado na App Store (colunas app_store_*_active, gravadas pelo webhook RevenueCat) e passes VIP ativos.
 * Sem isto, o fim de uma subscrição Stripe apagava um PRO da Apple ou de um passe VIP.
 * `vip`: { pro, coach } de loadVipGrants (api/_vipGrants.js).
 */
export function mergeOtherAccessSources(entitlements, profile, vip = null) {
  return {
    isPro: Boolean(entitlements?.isPro || profile?.app_store_pro_active || vip?.pro),
    trainerActive: Boolean(entitlements?.trainerActive || profile?.app_store_trainer_active || vip?.coach),
    trialing: Boolean(entitlements?.trialing)
  };
}

/** Plano pedido pelo cliente -> Price ID configurado no servidor (nunca aceita um Price ID arbitrário). */
export function resolveCheckoutPrice(plan, prices) {
  const map = {
    pro: prices?.pro,
    pro_annual: prices?.proAnnual,
    trainer: prices?.trainer
  };
  const key = typeof plan === 'string' && plan in map ? plan : 'pro';
  const priceId = typeof map[key] === 'string' ? map[key].trim() : '';
  return { plan: key, priceId: priceId || null };
}

/** Resumo público de um Price da Stripe: { amount (cêntimos), currency, interval } ou `null` se inválido/inativo. */
export function summarizeStripePrice(price) {
  if (!price || price.active === false) return null;
  const amount = Number(price.unit_amount);
  const interval = price.recurring?.interval;
  if (!Number.isFinite(amount) || amount <= 0 || !['month', 'year'].includes(interval)) return null;
  return { amount, currency: String(price.currency || 'eur').toLowerCase(), interval };
}

/** "4,99 €" a partir de cêntimos. */
export function formatPrice(amount, currency = 'eur') {
  try {
    return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: currency.toUpperCase() }).format(amount / 100);
  } catch {
    return `${(amount / 100).toFixed(2).replace('.', ',')} ${currency.toUpperCase()}`;
  }
}

/** Poupança do anual face a 12 meses do mensal, em % inteira (0 quando não compensa ou faltam dados). */
export function annualSavingsPct(monthly, annual) {
  if (!monthly?.amount || !annual?.amount || monthly.currency !== annual.currency) return 0;
  const pct = Math.round((1 - annual.amount / (monthly.amount * 12)) * 100);
  return pct > 0 ? pct : 0;
}
