import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildTodaySignals, runKindOf } from './todaySignals.js';

describe('sinais do dia', () => {
  const now = new Date(2026, 11, 9, 10, 0).getTime(); // quarta-feira
  const yesterday = new Date(2026, 11, 8, 19, 0).getTime();

  it('corrida dura ontem conta; leve não', () => {
    assert.deepEqual(buildTodaySignals({ runs: [{ timestamp: yesterday, distanceKm: 16 }], now }).runYesterday, { distanceKm: 16, kind: 'long' });
    assert.equal(buildTodaySignals({ runs: [{ timestamp: yesterday, distanceKm: 5 }], now }).runYesterday, null);
    assert.equal(runKindOf({ target: { id: 'guided_intervals_8' }, distanceKm: 7 }), 'intervals');
  });

  it('jogo de futebol na véspera ou amanhã e carga semanal', () => {
    assert.equal(buildTodaySignals({ footballMatchDayId: 2, now }).matchYesterday, true);
    assert.equal(buildTodaySignals({ footballMatchDayId: 4, now }).matchTomorrow, true);
    assert.equal(buildTodaySignals({ acwr: { ready: true, status: 'high_risk' }, now }).acwrStatus, 'high_risk');
    assert.equal(buildTodaySignals({ readiness: null, now }).readiness, null);
    assert.equal(buildTodaySignals({ readiness: 57.6, now }).readiness, 58);
  });
});
