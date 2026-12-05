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

/** Calcula os direitos a partir de TODAS as subscrições do cliente (o estado atual, não a ordem dos eventos).
 * `trainerPriceIds` aceita uma string única ou uma lista (ex.: EUR + BRL). */
export function computeEntitlements(subscriptions, trainerPriceIds) {
  const list = Array.isArray(subscriptions) ? subscriptions : [];
  const active = list.filter((s) => ACTIVE_STATUSES.has(s?.status));
  const trainerIds = (Array.isArray(trainerPriceIds) ? trainerPriceIds : [trainerPriceIds])
    .filter((id) => typeof id === 'string' && id.trim() !== '')
    .map((id) => id.trim());
  return {
    isPro: active.length > 0,
    trainerActive: trainerIds.length > 0 && active.some((s) => subscriptionPriceIds(s).some((id) => trainerIds.includes(id))),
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

/** Determina a moeda de faturação web ('brl' ou 'eur') a partir dos cabeçalhos HTTP.
 * Prioriza o país real da ligação (x-vercel-ip-country) para evitar spoofing; só recorre a Accept-Language fora da Vercel (dev). */
export function resolveBillingCurrency(headers = {}) {
  const get = (name) => {
    const raw = headers?.[name] ?? headers?.[name.toLowerCase()];
    return typeof raw === 'string' ? raw.trim() : '';
  };
  const country = get('x-vercel-ip-country').toUpperCase();
  if (country) return country === 'BR' ? 'brl' : 'eur';
  const lang = get('accept-language').toLowerCase();
  if (/(^|[,\s;])pt-br\b/.test(lang)) return 'brl';
  return 'eur';
}

/** Seleciona o conjunto de Price IDs para a moeda pedida sem misturar moedas entre PRO mensal e anual.
 * Se não houver preço PRO em BRL configurado, cai de forma segura para EUR. */
export function selectRegionalPrices(currency, allPrices = {}) {
  const clean = (v) => (typeof v === 'string' ? v.trim() : '');
  const eur = {
    pro: clean(allPrices.pro),
    proAnnual: clean(allPrices.proAnnual),
    trainer: clean(allPrices.trainer)
  };
  if (String(currency || '').toLowerCase() !== 'brl') return eur;
  const brlPro = clean(allPrices.proBrl);
  const brlProAnnual = clean(allPrices.proAnnualBrl);
  const brlTrainer = clean(allPrices.trainerBrl);
  return {
    pro: brlPro || eur.pro,
    // Só mostra anual em BRL se o PRO mensal também estiver em BRL (evita misturar R$ mensal com € anual)
    proAnnual: brlPro ? brlProAnnual : eur.proAnnual,
    trainer: brlTrainer || eur.trainer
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

/** "3,99 €" ou "R$ 9,90" a partir de cêntimos/centavos. */
export function formatPrice(amount, currency = 'eur') {
  const code = String(currency || 'eur').toUpperCase();
  const locale = code === 'BRL' ? 'pt-BR' : 'pt-PT';
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(amount / 100);
  } catch {
    return `${(amount / 100).toFixed(2).replace('.', ',')} ${code}`;
  }
}

/** Poupança do anual face a 12 meses do mensal, em % inteira (0 quando não compensa ou faltam dados). */
export function annualSavingsPct(monthly, annual) {
  if (!monthly?.amount || !annual?.amount || monthly.currency !== annual.currency) return 0;
  const pct = Math.round((1 - annual.amount / (monthly.amount * 12)) * 100);
  return pct > 0 ? pct : 0;
}

/** Teste grátis na web: 7 dias, só no anual e só para quem nunca teve teste nem cliente Stripe. */
export const WEB_TRIAL_DAYS = 7;
export function checkoutTrialDays(plan, eligible) {
  return eligible && plan === 'pro_annual' ? WEB_TRIAL_DAYS : 0;
}
