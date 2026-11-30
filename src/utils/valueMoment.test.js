import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { valueMomentPaywall, isValuePaywallSnoozed, snoozeValuePaywall } from './valueMoment.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

describe('paywall no momento de valor', () => {
  const deload = { recommend: true, signals: [{ code: 'E1RM_DROP', label: 'o 1RM estimado caiu' }, { code: 'HIGH_EFFORT', label: 'treinos muito duros' }] };

  it('aparece a quem não tem PRO quando há fadiga', () => {
    const res = valueMomentPaywall({ hasAccount: true, canUseMesocycle: false, deloadAdvice: deload });
    assert.equal(res.show, true);
    assert.deepEqual(res.signals, ['o 1RM estimado caiu', 'treinos muito duros']);
    assert.equal(valueMomentPaywall({ hasAccount: true, canUseMesocycle: false, acwr: { ready: true, status: 'high_risk' } }).show, true);
  });

  it('não aparece a PRO, convidados, sem sinais ou em pausa', () => {
    assert.equal(valueMomentPaywall({ hasAccount: true, canUseMesocycle: true, deloadAdvice: deload }).show, false);
    assert.equal(valueMomentPaywall({ hasAccount: false, canUseMesocycle: false, deloadAdvice: deload }).show, false);
    assert.equal(valueMomentPaywall({ hasAccount: true, canUseMesocycle: false }).show, false);
    assert.equal(valueMomentPaywall({ hasAccount: true, canUseMesocycle: false, deloadAdvice: deload, snoozed: true }).show, false);
  });

  it('"Agora não" esconde durante 7 dias', () => {
    const store = memory();
    const now = Date.now();
    assert.equal(isValuePaywallSnoozed(now, store), false);
    snoozeValuePaywall(now, store);
    assert.equal(isValuePaywallSnoozed(now + 6 * 86400000, store), true);
    assert.equal(isValuePaywallSnoozed(now + 8 * 86400000, store), false);
  });
});
