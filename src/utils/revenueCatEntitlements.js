/**
 * Direitos de subscrição App Store / RevenueCat (lógica pura, partilhada pelo webhook e testes).
 * Coexiste com o Stripe Web sem revogar o PRO de quem mantém subscrição ativa na web.
 */
import { buildEntitlementPatch } from './stripeEntitlements.js';

export const DEFAULT_PRO_ENTITLEMENT = 'pro';
export const DEFAULT_TRAINER_ENTITLEMENT = 'trainer';

const GRANT_EVENT_TYPES = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'UNCANCELLATION',
  'PRODUCT_CHANGE',
  'NON_RENEWING_PURCHASE',
  'SUBSCRIPTION_EXTENDED',
  'TEMPORARY_ENTITLEMENT_GRANT',
  'TRANSFER'
]);

const GRACE_EVENT_TYPES = new Set([
  'CANCELLATION',
  'BILLING_ISSUE',
  'SUBSCRIPTION_PAUSED'
]);

const REVOKE_EVENT_TYPES = new Set(['EXPIRATION']);

function stripBearer(value) {
  const str = typeof value === 'string' ? value.trim() : '';
  return str.toLowerCase().startsWith('bearer ') ? str.slice(7).trim() : str;
}

/** Valida o cabeçalho Authorization do webhook RevenueCat em tempo constante. */
export function verifyRevenueCatAuthHeader(authHeader, expectedSecret) {
  const provided = stripBearer(authHeader);
  const expected = stripBearer(expectedSecret);
  if (!provided || !expected) return false;

  const encoder = new TextEncoder();
  const a = encoder.encode(provided);
  const b = encoder.encode(expected);
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= a[i % a.length] ^ b[i % b.length];
  }
  return diff === 0;
}

/** Extrai o UUID do utilizador Supabase ignorando IDs anónimos `$RCAnonymousID:...`. */
export function extractRevenueCatUserId(event) {
  if (!event || typeof event !== 'object') return null;
  const candidates = [
    event.app_user_id,
    event.original_app_user_id,
    ...(Array.isArray(event.aliases) ? event.aliases : [])
  ];
  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('$RCAnonymousID:')) continue;
    return trimmed;
  }
  return null;
}

function collectEntitlementIds(event) {
  const set = new Set();
  if (Array.isArray(event?.entitlement_ids)) {
    for (const id of event.entitlement_ids) {
      if (typeof id === 'string' && id.trim()) set.add(id.trim());
    }
  }
  if (typeof event?.entitlement_id === 'string' && event.entitlement_id.trim()) {
    set.add(event.entitlement_id.trim());
  }
  return set;
}

/** Calcula os direitos derivados de um evento webhook do RevenueCat. */
export function computeRevenueCatEntitlements(
  event,
  {
    proEntitlementId = DEFAULT_PRO_ENTITLEMENT,
    trainerEntitlementId = DEFAULT_TRAINER_ENTITLEMENT,
    nowMs = Date.now()
  } = {}
) {
  const type = String(event?.type || '').toUpperCase();
  const expRaw = Number(event?.expiration_at_ms);
  const hasExp = Number.isFinite(expRaw) && expRaw > 0;
  const expiresAt = hasExp ? new Date(expRaw).toISOString() : null;

  if (REVOKE_EVENT_TYPES.has(type)) {
    return { shouldApply: true, isPro: false, trainerActive: false, trialing: false, expiresAt };
  }

  const isGrant = GRANT_EVENT_TYPES.has(type);
  const isGrace = GRACE_EVENT_TYPES.has(type);
  if (!isGrant && !isGrace) {
    return { shouldApply: false, isPro: false, trainerActive: false, trialing: false, expiresAt };
  }

  const active = isGrant
    ? !hasExp || expRaw > nowMs
    : hasExp && expRaw > nowMs;

  const entitlements = collectEntitlementIds(event);
  const trainerId = typeof trainerEntitlementId === 'string' ? trainerEntitlementId.trim() : DEFAULT_TRAINER_ENTITLEMENT;
  const proId = typeof proEntitlementId === 'string' ? proEntitlementId.trim() : DEFAULT_PRO_ENTITLEMENT;

  const trainerActive = active && Boolean(trainerId) && entitlements.has(trainerId);
  const isPro = active && (trainerActive || (Boolean(proId) && entitlements.has(proId)));
  const trialing = active && String(event?.period_type || '').toUpperCase() === 'TRIAL';

  return { shouldApply: true, isPro, trainerActive, trialing, expiresAt };
}

/** Constrói o patch para `public.profiles` combinando RevenueCat (iOS) + Stripe (Web). */
export function buildRevenueCatProfilePatch(
  profile,
  rcEntitlements,
  { stripeEntitlements = null, vip = null, now = new Date().toISOString() } = {}
) {
  const effective = {
    isPro: Boolean(rcEntitlements?.isPro || stripeEntitlements?.isPro || vip?.pro),
    trainerActive: Boolean(rcEntitlements?.trainerActive || stripeEntitlements?.trainerActive || vip?.coach),
    trialing: Boolean(rcEntitlements?.trialing || stripeEntitlements?.trialing)
  };
  const patch = buildEntitlementPatch(profile, effective, { now });
  // Estado da Apple guardado à parte (migration 20261211) para o webhook Stripe não o apagar
  if (profile && Object.prototype.hasOwnProperty.call(profile, 'app_store_pro_active')) {
    patch.app_store_pro_active = Boolean(rcEntitlements?.isPro);
    patch.app_store_trainer_active = Boolean(rcEntitlements?.trainerActive);
  }
  return patch;
}

/**
 * Estado a partir do cliente da RevenueCat (GET /v1/subscribers/{id}), para a confirmação direta depois da compra.
 * Um direito conta como ativo sem data de fim ou com fim no futuro; só `pro` e `trainer` dão acesso.
 */
export function entitlementsFromSubscriber(
  subscriber,
  { proEntitlementId = DEFAULT_PRO_ENTITLEMENT, trainerEntitlementId = DEFAULT_TRAINER_ENTITLEMENT, nowMs = Date.now() } = {}
) {
  const ents = subscriber?.entitlements && typeof subscriber.entitlements === 'object' ? subscriber.entitlements : {};
  const subs = subscriber?.subscriptions && typeof subscriber.subscriptions === 'object' ? subscriber.subscriptions : {};
  const activeOf = (id) => {
    const e = ents[id];
    if (!e) return null;
    const end = e.expires_date ? Date.parse(e.expires_date) : Infinity;
    return end > nowMs ? e : null;
  };
  const pro = activeOf(proEntitlementId);
  const trainer = activeOf(trainerEntitlementId);
  const main = trainer || pro;
  const product = main?.product_identifier ? subs[main.product_identifier] : null;
  return {
    shouldApply: true,
    isPro: Boolean(pro || trainer),
    trainerActive: Boolean(trainer),
    trialing: String(product?.period_type || '').toLowerCase() === 'trial',
    expiresAt: main?.expires_date || null
  };
}
