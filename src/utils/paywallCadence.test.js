import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canShowTrigger, markTriggerShown, snoozeTrigger, pickTrigger, hasSeenOnce, markSeenOnce, SOFT_GAP_MS } from './paywallCadence.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

describe('cadência dos soft paywalls', () => {
  it('nunca a PRO, durante treino ou antes da 3.ª sessão', () => {
    const storage = memory();
    assert.equal(canShowTrigger('forecast', { sessions: 5, hasPro: true, storage }), false);
    assert.equal(canShowTrigger('forecast', { sessions: 5, busy: true, storage }), false);
    assert.equal(canShowTrigger('forecast', { sessions: 2, storage }), false);
    assert.equal(canShowTrigger('forecast', { sessions: 3, storage }), true);
  });

  it('um gatilho novo a cada 72 h; o atual continua visível', () => {
    const storage = memory();
    const now = Date.now();
    markTriggerShown('forecast', now, storage);
    assert.equal(canShowTrigger('forecast', { now: now + 3600000, sessions: 4, storage }), true);
    assert.equal(canShowTrigger('race_plan', { now: now + 3600000, sessions: 4, storage }), false);
    assert.equal(canShowTrigger('race_plan', { now: now + SOFT_GAP_MS + 1, sessions: 4, storage }), true);
  });

  it('"Agora não" silencia 7 dias e pickTrigger respeita a prioridade', () => {
    const storage = memory();
    const now = Date.now();
    snoozeTrigger('plan_adjusted', now, storage);
    assert.equal(pickTrigger(['forecast', 'plan_adjusted'], { now, sessions: 4, storage }), 'forecast');
    assert.equal(pickTrigger(['forecast', 'plan_adjusted'], { now: now + 8 * 86400000, sessions: 4, storage }), 'plan_adjusted');
    assert.equal(pickTrigger([], { now, sessions: 4, storage }), null);
  });

  it('momentos únicos ficam marcados', () => {
    const storage = memory();
    assert.equal(hasSeenOnce('pro_intro', storage), false);
    markSeenOnce('pro_intro', Date.now(), storage);
    assert.equal(hasSeenOnce('pro_intro', storage), true);
  });
});
