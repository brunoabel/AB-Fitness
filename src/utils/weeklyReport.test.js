import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeWeekSummary, nextWeekAdvice, reportWeekRange } from './weeklyReport.js';

describe('relatório semanal', () => {
  const sunday = new Date(2026, 11, 13, 18).getTime();
  const tuesday = new Date(2026, 11, 8, 18).getTime();
  it('soma a semana em curso ao domingo', () => {
    const s = computeWeekSummary({
      workouts: [{ timestamp: tuesday, exercisesData: { a: [{ weight: 100, reps: 5, completed: true }, { weight: 60, reps: 10, type: 'W', completed: true }] } }],
      runs: [{ timestamp: tuesday, distanceKm: 8.04 }],
      now: sunday
    });
    assert.deepEqual([s.sessions, s.workouts, s.tonnageKg, s.runKm], [2, 1, 500, 8]);
    assert.equal(new Date(reportWeekRange(sunday).start).getDay(), 1);
  });
  it('próxima semana segue o mesociclo e a carga', () => {
    assert.match(nextWeekAdvice({ mesoWeek: 4 })[0], /deload/);
    assert.match(nextWeekAdvice({ mesoWeek: 1 })[0], /RIR 2/);
    assert.match(nextWeekAdvice({ mesoWeek: 2, acwrStatus: 'high_risk' })[1], /mantém o volume/);
  });
});
