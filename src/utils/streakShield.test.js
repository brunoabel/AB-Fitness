import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { planStreakShields, shieldStatus, weekKeyOf } from './streakShield.js';
import { computeStreak } from './streak.js';

// Quinta-feira, 26 nov 2026 (semana de segunda 23 nov)
const today = new Date(2026, 10, 26, 10, 0);
const days = (...list) => list.map((date) => ({ date }));

describe('escudo de sequência', () => {
  it('protege uma falha recente quando há sequência para trás', () => {
    // treinou 22, 23, 24; falhou 25; hoje 26 em aberto
    const completed = days('2026-11-22', '2026-11-23', '2026-11-24');
    assert.equal(computeStreak(completed, [], [], today, { shieldedDays: [] }), 0);
    const shields = planStreakShields({ completedDays: completed, canShield: true, today });
    assert.deepEqual(shields, ['2026-11-25']);
    assert.equal(computeStreak(completed, [], [], today, { shieldedDays: shields }), 3);
  });

  it('só um escudo por semana: duas falhas na mesma semana quebram', () => {
    const completed = days('2026-11-21', '2026-11-22', '2026-11-23');
    // falhou 24 e 25 (mesma semana)
    assert.deepEqual(planStreakShields({ completedDays: completed, canShield: true, today }), []);
  });

  it('não gasta escudo sem sequência, sem PRO ou fora da janela de 7 dias', () => {
    assert.deepEqual(planStreakShields({ completedDays: [], canShield: true, today }), []);
    assert.deepEqual(planStreakShields({ completedDays: days('2026-11-24'), canShield: false, today }), []);
    assert.deepEqual(planStreakShields({ completedDays: days('2026-11-10'), canShield: true, today }), []);
  });

  it('respeita escudos já usados e mostra o estado da semana', () => {
    assert.equal(weekKeyOf(today), '2026-11-23');
    const status = shieldStatus({ shieldedDays: ['2026-11-25'], canShield: true, today });
    assert.equal(status.availableThisWeek, false);
    assert.equal(status.lastUsed, '2026-11-25');
    assert.equal(shieldStatus({ shieldedDays: ['2026-11-18'], canShield: true, today }).availableThisWeek, true);
  });
});
