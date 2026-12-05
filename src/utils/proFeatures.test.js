import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canUseFeature, freeLimitState, hasProAccess, PRO_FEATURES, FREE_LIMITS } from './proFeatures.js';
import { canAccessFeature } from './userVerification.js';

describe('mapa Free vs. PRO', () => {
  it('PRO ou teste ativo abrem tudo; grátis só o que não é PRO', () => {
    assert.equal(hasProAccess({ isPro: true }), true);
    assert.equal(hasProAccess({ isTrialActive: true }), true);
    assert.equal(hasProAccess({}), false);
    assert.equal(canUseFeature('mesocycles', {}), false);
    assert.equal(canUseFeature('mesocycles', { isTrialActive: true }), true);
    assert.equal(canUseFeature('log_workout', {}), true);
  });

  it('limites contáveis do grátis e ilimitado no PRO', () => {
    assert.deepEqual(freeLimitState('customWorkouts', 3, {}), { allowed: true, used: 3, limit: 4, remaining: 1 });
    assert.equal(freeLimitState('customWorkouts', 4, {}).allowed, false);
    assert.equal(freeLimitState('customWorkouts', 40, { isPro: true }).allowed, true);
    assert.equal(FREE_LIMITS.historyDays, 90);
  });

  it('canAccessFeature usa a mesma lista', () => {
    for (const f of PRO_FEATURES) assert.equal(canAccessFeature(f, { is_pro: false }), false);
    assert.equal(canAccessFeature('race_plans_long', { is_pro: true }), true);
  });
});
