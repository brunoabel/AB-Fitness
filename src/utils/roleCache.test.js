import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readRoleCache, writeRoleCache, trialFields, ROLE_CACHE_MAX_AGE_MS } from './roleCache.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const DAY = 86400000;
const NOW = Date.UTC(2026, 11, 11);

describe('estatuto da conta guardado no aparelho', () => {
  it('devolve o PRO da última leitura desta conta', () => {
    const storage = memory();
    writeRoleCache({ userId: 'u1', role: 'coach', isPro: true, hasActiveTrainer: false }, NOW, storage);
    const cached = readRoleCache('u1', NOW + DAY, storage);
    assert.equal(cached.isPro, true);
    assert.equal(cached.role, 'coach');
    assert.equal(cached.userId, 'u1');
    assert.equal('savedAt' in cached, false);
  });

  it('nunca serve a outra conta, nem depois de 14 dias', () => {
    const storage = memory();
    writeRoleCache({ userId: 'u1', isPro: true }, NOW, storage);
    assert.equal(readRoleCache('u2', NOW, storage), null);
    assert.equal(readRoleCache('u1', NOW + ROLE_CACHE_MAX_AGE_MS + 1, storage), null);
    assert.equal(readRoleCache(null, NOW, storage), null);
    assert.equal(readRoleCache('u1', NOW, memory()), null);
  });

  it('o teste é recalculado pela data de fim', () => {
    const storage = memory();
    const end = new Date(NOW + 2 * DAY).toISOString();
    writeRoleCache({ userId: 'u1', isPro: false, trialEndsAt: end, isTrialActive: true, trialDaysLeft: 2 }, NOW, storage);
    assert.equal(readRoleCache('u1', NOW + DAY, storage).isTrialActive, true);
    const later = readRoleCache('u1', NOW + 3 * DAY, storage);
    assert.equal(later.isTrialActive, false);
    assert.deepEqual(trialFields(null, NOW), { trialEndsAt: null, isTrialActive: false, trialDaysLeft: null });
  });
});
