import { supabase, isSupabaseConfigured } from '../lib/supabase';

import { apiUrl } from '../platform/native.js';
async function getAccessToken() {
  if (!isSupabaseConfigured() || !supabase) return { token: null, error: 'Pagamentos indisponíveis neste momento.' };
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  return token ? { token, error: null } : { token: null, error: 'Inicia sessão com a tua conta para continuar.' };
}

/**
 * Abre o Stripe Checkout (api/stripe-checkout.js valida o JWT e cria a sessão).
 * `plan`: 'pro' (mensal), 'pro_annual' ou 'trainer' (Personal Trainer).
 * Devolve { error, code } quando não dá para seguir; em sucesso redireciona o browser.
 */
export async function startProCheckout(plan = 'pro') {
  const { token, error } = await getAccessToken();
  if (!token) return { error };

  try {
    const res = await fetch(apiUrl('/api/stripe-checkout'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ plan })
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.url) {
      return { error: body.error || 'Não foi possível abrir o pagamento. Tenta novamente.', code: body.code || null };
    }
    window.location.assign(body.url);
    return { error: null };
  } catch {
    return { error: 'Sem ligação ao servidor de pagamentos.' };
  }
}

/** Abre o portal da Stripe para cancelar, mudar de plano ou atualizar o cartão (api/stripe-portal.js). */
export async function openBillingPortal() {
  const { token, error } = await getAccessToken();
  if (!token) return { error };

  try {
    const res = await fetch(apiUrl('/api/stripe-portal'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: '{}'
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.url) return { error: body.error || 'Não foi possível abrir a gestão da subscrição.' };
    window.location.assign(body.url);
    return { error: null };
  } catch {
    return { error: 'Sem ligação ao servidor de pagamentos.' };
  }
}

/**
 * Confirma no servidor uma compra ou restauro da App Store (api/revenuecat-sync.js): o PRO fica no perfil na hora,
 * sem esperar pelo webhook da RevenueCat. Devolve { isPro, trainerActive } ou { error }.
 */
export async function syncNativePurchase() {
  const { token, error } = await getAccessToken();
  if (!token) return { error };
  try {
    const res = await fetch(apiUrl('/api/revenuecat-sync'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: '{}'
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { error: body.error || 'Não foi possível confirmar a compra.' };
    return { isPro: Boolean(body.isPro), trainerActive: Boolean(body.trainerActive), error: null };
  } catch {
    return { error: 'Sem ligação ao servidor.' };
  }
}

let pricesPromise = null;

/**
 * Preços dos planos (api/stripe-prices.js): { pro, proAnnual, trainer }, cada um { amount, currency, interval } ou null.
 * Fica em memória durante a sessão; em erro devolve tudo a null (o paywall esconde valores e o seletor anual).
 */
export function getPlanPrices() {
  if (!pricesPromise) {
    pricesPromise = fetch(apiUrl('/api/stripe-prices'))
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((body) => {
        const out = { pro: body?.pro || null, proAnnual: body?.proAnnual || null, trainer: body?.trainer || null };
        if (!out.pro && !out.proAnnual && !out.trainer) {
          pricesPromise = null;
        }
        return out;
      })
      .catch(() => {
        pricesPromise = null;
        return { pro: null, proAnnual: null, trainer: null };
      });
  }
  return pricesPromise;
}
