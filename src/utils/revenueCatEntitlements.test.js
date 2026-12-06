import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  verifyRevenueCatAuthHeader,
  extractRevenueCatUserId,
  computeRevenueCatEntitlements,
  buildRevenueCatProfilePatch
} from './revenueCatEntitlements.js';
import {
  selectNativePackage,
  extractActiveEntitlements,
  isNativePurchasesConfigured
} from '../platform/nativePurchases.js';

describe('RevenueCat — direitos, webhook e pacotes nativos', () => {
  it('verifyRevenueCatAuthHeader valida segredo simples ou com prefixo Bearer', () => {
    assert.equal(verifyRevenueCatAuthHeader('Bearer segredo-123', 'segredo-123'), true);
    assert.equal(verifyRevenueCatAuthHeader('segredo-123', 'Bearer segredo-123'), true);
    assert.equal(verifyRevenueCatAuthHeader('segredo-123', 'segredo-123'), true);
    assert.equal(verifyRevenueCatAuthHeader('Bearer errado', 'segredo-123'), false);
    assert.equal(verifyRevenueCatAuthHeader('', 'segredo-123'), false);
    assert.equal(verifyRevenueCatAuthHeader('Bearer segredo-123', ''), false);
  });

  it('extractRevenueCatUserId ignora IDs anónimos e recorre a aliases', () => {
    assert.equal(extractRevenueCatUserId({ app_user_id: 'user-uuid-1' }), 'user-uuid-1');
    assert.equal(
      extractRevenueCatUserId({
        app_user_id: '$RCAnonymousID:abc123',
        original_app_user_id: '$RCAnonymousID:def456',
        aliases: ['$RCAnonymousID:xyz', 'user-uuid-2']
      }),
      'user-uuid-2'
    );
    assert.equal(extractRevenueCatUserId({ app_user_id: '$RCAnonymousID:only' }), null);
    assert.equal(extractRevenueCatUserId(null), null);
  });

  it('computeRevenueCatEntitlements trata compra, trial, cancelamento na janela e expiração', () => {
    const now = 1_700_000_000_000;
    const future = now + 86_400_000;
    const past = now - 86_400_000;

    const proTrial = computeRevenueCatEntitlements(
      { type: 'INITIAL_PURCHASE', entitlement_ids: ['pro'], period_type: 'TRIAL', expiration_at_ms: future },
      { nowMs: now }
    );
    assert.equal(proTrial.shouldApply, true);
    assert.equal(proTrial.isPro, true);
    assert.equal(proTrial.trainerActive, false);
    assert.equal(proTrial.trialing, true);

    const trainerBuy = computeRevenueCatEntitlements(
      { type: 'RENEWAL', entitlement_ids: ['trainer'], period_type: 'NORMAL', expiration_at_ms: future },
      { nowMs: now }
    );
    assert.equal(trainerBuy.isPro, true);
    assert.equal(trainerBuy.trainerActive, true);
    assert.equal(trainerBuy.trialing, false);

    // Cancelamento mantém PRO enquanto o período pago não expirou
    const cancelledStillValid = computeRevenueCatEntitlements(
      { type: 'CANCELLATION', entitlement_ids: ['pro'], expiration_at_ms: future },
      { nowMs: now }
    );
    assert.equal(cancelledStillValid.isPro, true);

    const cancelledExpired = computeRevenueCatEntitlements(
      { type: 'CANCELLATION', entitlement_ids: ['pro'], expiration_at_ms: past },
      { nowMs: now }
    );
    assert.equal(cancelledExpired.isPro, false);

    const expired = computeRevenueCatEntitlements(
      { type: 'EXPIRATION', entitlement_ids: ['pro'], expiration_at_ms: past },
      { nowMs: now }
    );
    assert.equal(expired.shouldApply, true);
    assert.equal(expired.isPro, false);

    const testEvent = computeRevenueCatEntitlements({ type: 'TEST' }, { nowMs: now });
    assert.equal(testEvent.shouldApply, false);

    // Entitlement desconhecido nunca pode conceder PRO por wildcard
    const unknownEntitlement = computeRevenueCatEntitlements(
      { type: 'INITIAL_PURCHASE', entitlement_ids: ['beta_badge'], expiration_at_ms: future },
      { nowMs: now }
    );
    assert.equal(unknownEntitlement.shouldApply, true);
    assert.equal(unknownEntitlement.isPro, false);
    assert.equal(unknownEntitlement.trainerActive, false);
  });

  it('buildRevenueCatProfilePatch preserva PRO da Stripe na web e protege role manual', () => {
    const profile = {
      id: 'u1',
      role: 'athlete',
      is_pro: true,
      trainer_subscription_active: false,
      trainer_role_from_stripe: false
    };
    const expiredRc = { isPro: false, trainerActive: false, trialing: false };
    const activeStripe = { isPro: true, trainerActive: false, trialing: false };

    const patch = buildRevenueCatProfilePatch(profile, expiredRc, {
      stripeEntitlements: activeStripe,
      now: '2026-11-30T05:00:00.000Z'
    });
    assert.equal(patch.is_pro, true);
    assert.equal(patch.is_premium, true);

    // Promoção Trainer via iOS e proteção de admin
    const adminProfile = {
      id: 'u2',
      role: 'admin',
      is_pro: false,
      trainer_subscription_active: false,
      trainer_role_from_stripe: false
    };
    const trainerPatch = buildRevenueCatProfilePatch(adminProfile, {
      isPro: true,
      trainerActive: true,
      trialing: false
    });
    assert.equal(trainerPatch.is_pro, true);
    assert.equal(trainerPatch.trainer_subscription_active, true);
    assert.equal(trainerPatch.role, undefined);
  });

  it('selectNativePackage e extractActiveEntitlements resolvem pacotes iOS com segurança', () => {
    assert.equal(isNativePurchasesConfigured(), false);
    const offerings = {
      current: {
        availablePackages: [
          { identifier: '$rc_monthly', packageType: 'MONTHLY', product: { identifier: 'app.abfitness.pro.monthly' } },
          { identifier: '$rc_annual', packageType: 'ANNUAL', product: { identifier: 'app.abfitness.pro.annual' } },
          { identifier: 'trainer_pkg', packageType: 'CUSTOM', product: { identifier: 'app.abfitness.trainer.monthly' } }
        ]
      }
    };
    assert.equal(selectNativePackage(offerings, 'pro')?.product?.identifier, 'app.abfitness.pro.monthly');
    assert.equal(selectNativePackage(offerings, 'pro_annual')?.product?.identifier, 'app.abfitness.pro.annual');
    assert.equal(selectNativePackage(offerings, 'trainer')?.product?.identifier, 'app.abfitness.trainer.monthly');
    assert.equal(selectNativePackage(null, 'pro'), null);

    assert.deepEqual(extractActiveEntitlements({ entitlements: { active: { pro: {} } } }), {
      isPro: true,
      trainerActive: false
    });
    assert.deepEqual(extractActiveEntitlements({ entitlements: { active: { trainer: {} } } }), {
      isPro: true,
      trainerActive: true
    });
    assert.deepEqual(extractActiveEntitlements(null), { isPro: false, trainerActive: false });
  });

  it('buildRevenueCatProfilePatch grava o estado da Apple à parte e mantém um passe VIP ativo', () => {
    const profile = { id: 'u1', role: 'athlete', is_pro: true, app_store_pro_active: true, trainer_subscription_active: false, trainer_role_from_stripe: false };
    const expiredRc = { isPro: false, trainerActive: false, trialing: false };
    const patch = buildRevenueCatProfilePatch(profile, expiredRc, { vip: { pro: true, coach: false }, now: '2026-12-04T10:00:00.000Z' });
    assert.equal(patch.is_pro, true);
    assert.equal(patch.app_store_pro_active, false);
    assert.equal(patch.app_store_trainer_active, false);
  });
});

describe('RevenueCat — confirmação direta pelo cliente', () => {
  const now = Date.parse('2026-12-06T12:00:00Z');
  it('pro ativo, em teste, e expirado', async () => {
    const { entitlementsFromSubscriber } = await import('./revenueCatEntitlements.js');
    const sub = {
      entitlements: { pro: { expires_date: '2026-12-13T12:00:00Z', product_identifier: 'app.abfitness.pro.annual' } },
      subscriptions: { 'app.abfitness.pro.annual': { period_type: 'trial' } }
    };
    const a = entitlementsFromSubscriber(sub, { nowMs: now });
    assert.equal(a.isPro, true);
    assert.equal(a.trialing, true);
    assert.equal(a.trainerActive, false);
    const b = entitlementsFromSubscriber({ entitlements: { pro: { expires_date: '2026-12-01T00:00:00Z' } } }, { nowMs: now });
    assert.equal(b.isPro, false);
    const c = entitlementsFromSubscriber({ entitlements: { beta: { expires_date: null } } }, { nowMs: now });
    assert.equal(c.isPro, false);
  });
});
