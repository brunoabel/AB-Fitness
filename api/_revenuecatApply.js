/**
 * Aplica ao perfil o estado da App Store (RevenueCat), respeitando uma subscrição Stripe ativa e os passes VIP.
 * Partilhado pelo webhook (api/revenuecat-webhook.js) e pela confirmação direta depois da compra (api/revenuecat-sync.js).
 */
import { computeEntitlements } from '../src/utils/stripeEntitlements.js';
import { buildRevenueCatProfilePatch } from '../src/utils/revenueCatEntitlements.js';
import { fetchWithTimeout } from './_fetch.js';
import { loadVipGrants } from './_vipGrants.js';

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const STRIPE_TRAINER_PRICE_IDS = [process.env.STRIPE_TRAINER_PRICE_ID, process.env.STRIPE_TRAINER_BRL_PRICE_ID]
  .filter((v) => typeof v === 'string' && v.trim() !== '')
  .map((v) => v.trim());

async function listStripeSubscriptions(customerId) {
  if (!STRIPE_SECRET_KEY || !customerId) return null;
  const url = `https://api.stripe.com/v1/subscriptions?customer=${encodeURIComponent(customerId)}&status=all&limit=100`;
  const res = await fetchWithTimeout(url, { headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` } });
  if (!res.ok) return null;
  const body = await res.json().catch(() => null);
  return Array.isArray(body?.data) ? body.data : null;
}

/** Devolve o patch aplicado (ou lança em erro de escrita). `extraPatch` junta campos próprios do chamador. */
export async function applyRevenueCatToProfile(supabase, profile, rcEntitlements, extraPatch = {}) {
  let stripeEntitlements = null;
  if ((!rcEntitlements.isPro || !rcEntitlements.trainerActive) && profile.stripe_customer_id) {
    const subs = await listStripeSubscriptions(profile.stripe_customer_id).catch(() => null);
    if (subs) stripeEntitlements = computeEntitlements(subs, STRIPE_TRAINER_PRICE_IDS);
  }
  const vip = rcEntitlements.isPro && rcEntitlements.trainerActive ? null : await loadVipGrants(supabase, profile.id);
  const patch = { ...buildRevenueCatProfilePatch(profile, rcEntitlements, { stripeEntitlements, vip }), ...extraPatch };
  const { error } = await supabase.from('profiles').update(patch).eq('id', profile.id);
  if (error) throw new Error(`Falha ao atualizar perfil ${profile.id}: ${error.message}`);
  return patch;
}
