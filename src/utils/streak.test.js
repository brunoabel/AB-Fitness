import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStreak, streakTodayState } from './streak.js';

// Segunda 7/12/2026 às 20h; plano com treino de segunda a sexta e descanso ao fim de semana
const MON = new Date(2026, 11, 7, 20, 0, 0);
const schedule = [0, 1, 2, 3, 4, 5, 6].map((dayId) => ({ dayId, isRestDay: dayId === 0 || dayId === 6 }));
const opts = { shieldedDays: [], footballDates: [] };
const day = (d) => ({ date: d });

test('hoje por treinar não quebra a contagem, mas fica pendente', () => {
  const done = [day('2026-12-04'), day('2026-12-03')]; // sexta e quinta
  assert.equal(computeStreak(done, schedule, [], MON, opts), 2);
  assert.equal(streakTodayState(done, schedule, [], MON, opts), 'pending');
});

test('um dia de treino falhado ontem quebra a sequência', () => {
  const tue = new Date(2026, 11, 8, 9, 0, 0);
  const done = [day('2026-12-04'), day('2026-12-03')]; // segunda (7) falhada
  assert.equal(computeStreak(done, schedule, [], tue, opts), 0);
});

test('a data passada conta: com o dia de ontem, a mesma lista dava outra sequência', () => {
  const done = [day('2026-12-04')];
  assert.equal(computeStreak(done, schedule, [], MON, opts), 1);
  assert.equal(computeStreak(done, schedule, [], new Date(2026, 11, 9, 9), opts), 0);
});

test('treino ou corrida hoje dá estado done; descanso ou escudo dá rest', () => {
  assert.equal(streakTodayState([day('2026-12-07')], schedule, [], MON, opts), 'done');
  assert.equal(streakTodayState([], schedule, [{ date: '2026-12-07T08:00:00' }], MON, opts), 'done');
  assert.equal(streakTodayState([], schedule, [], new Date(2026, 11, 6, 10), opts), 'rest');
  assert.equal(streakTodayState([], schedule, [], MON, { ...opts, shieldedDays: ['2026-12-07'] }), 'rest');
});
