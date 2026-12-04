import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildRacePlan, currentWeekIndex, describePlan, weekProgress } from './runPlan.js';

const today = new Date(2026, 11, 7, 9); // segunda, 7 dez 2026

describe('runPlan — plano de prova', () => {
  it('maratona com 20 semanas disponíveis usa 16, acaba na semana da prova e respeita os 32 km', () => {
    const plan = buildRacePlan({ raceId: 'marathon', raceDate: '2027-04-25', today });
    assert.equal(plan.ok, true);
    assert.equal(plan.weeks.length, 16);
    const last = plan.weeks.at(-1);
    assert.equal(last.phase, 'race');
    assert.ok(last.sessions.some((s) => s.kind === 'race'));
    const longs = plan.weeks.map((w) => w.sessions.find((s) => s.kind === 'long_run')?.target.value || 0);
    assert.equal(Math.max(...longs), 32);
    // Redução: as duas semanas antes da prova descem
    assert.deepEqual(plan.weeks.slice(-3, -1).map((w) => w.phase), ['taper', 'taper']);
    assert.ok(longs[13] < longs[12] && longs[14] < longs[13]);
    // Semana de alívio a cada 4
    assert.equal(plan.weeks[3].phase, 'recovery');
    assert.ok(longs[3] < longs[2]);
    assert.match(describePlan(plan), /16 semanas · longão até 32 km · redução nas 3 últimas/);
  });

  it('80/20: só uma sessão de qualidade por semana', () => {
    const plan = buildRacePlan({ raceId: 'half', raceDate: '2027-03-14', runsPerWeek: 4, today });
    for (const w of plan.weeks.filter((x) => x.phase !== 'race')) {
      assert.equal(w.sessions.filter((s) => s.kind === 'intervals' || s.kind === 'tempo').length, 1);
      assert.equal(w.sessions.length, 4);
    }
  });

  it('recusa datas impossíveis', () => {
    assert.equal(buildRacePlan({ raceId: 'marathon', raceDate: '2027-01-10', today }).error, 'too_soon');
    assert.equal(buildRacePlan({ raceId: '5k', raceDate: '2026-11-01', today }).error, 'past');
    assert.equal(buildRacePlan({ raceId: '5k', raceDate: '2029-01-01', today }).error, 'too_far');
    assert.equal(buildRacePlan({ raceId: 'x', raceDate: '2027-01-10', today }).error, 'invalid');
  });

  it('semana atual e sessões feitas a partir das corridas', () => {
    const plan = buildRacePlan({ raceId: '10k', raceDate: '2027-01-31', today });
    assert.equal(plan.weeks.length, 8);
    assert.equal(currentWeekIndex(plan, today), 0);
    assert.equal(currentWeekIndex(plan, new Date(2026, 11, 1)), -1);
    const w0 = plan.weeks[0];
    const quality = w0.sessions[0];
    const ts = (d) => new Date(2026, 11, d, 8).getTime();
    const prog = weekProgress(w0, [
      { id: 'a', timestamp: ts(8), targetId: quality.target.id, distanceKm: 6 },
      { id: 'b', timestamp: ts(10), targetId: 'free', distanceKm: 5 },
      { id: 'c', timestamp: ts(11), targetId: 'free', distanceKm: 1 },
      { id: 'd', timestamp: ts(20), targetId: 'free', distanceKm: 8 }
    ], plan.race);
    assert.deepEqual(prog.sessions.map((s) => s.done), [true, true, false]);
    assert.equal(prog.doneCount, 2);
  });
});
