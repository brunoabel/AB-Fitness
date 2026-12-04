import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { challengeProgress, computeMonthKm, monthStart } from './runChallenge.js';

describe('runChallenge — desafio mensal', () => {
  it('km do mês civil local, sem simulações nem meses vizinhos', () => {
    const now = new Date(2026, 11, 15, 10);
    const runs = [
      { distanceKm: 10, timestamp: new Date(2026, 11, 1, 7).getTime() },
      { distanceKm: 5.25, timestamp: new Date(2026, 11, 14, 7).getTime() },
      { distanceKm: 8, timestamp: new Date(2026, 10, 30, 23).getTime() },
      { distanceKm: 3, timestamp: new Date(2026, 11, 2).getTime(), isSimulation: true }
    ];
    assert.equal(computeMonthKm(runs, now), 15.3);
    assert.equal(monthStart(now).getDate(), 1);
  });

  it('níveis 25/50/100/200', () => {
    assert.deepEqual(challengeProgress(0), { km: 0, tier: null, next: 25, pct: 0, remaining: 25 });
    const p = challengeProgress(37.5);
    assert.equal(p.tier, 25);
    assert.equal(p.next, 50);
    assert.equal(p.pct, 50);
    assert.equal(p.remaining, 12.5);
    assert.equal(challengeProgress(230).next, null);
    assert.equal(challengeProgress(230).pct, 100);
  });
});
