import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildReturnPlan, returnWeeksFor, returnWeekIndex, applyReturnWeek } from './returnToTraining.js';
import { pausePlan, resumePlan, getPlanPause, protectedAreaToday, currentReturnStep } from '../utils/planPause.js';
import { loadMesocycle } from '../utils/mesocycleState.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

describe('regresso guiado', () => {
  it('mais paragem, mais semanas; doença curta não precisa', () => {
    assert.equal(returnWeeksFor({ daysOff: 3 }), 0);
    assert.equal(returnWeeksFor({ daysOff: 10 }), 2);
    assert.equal(returnWeeksFor({ daysOff: 35 }), 4);
    assert.equal(returnWeeksFor({ daysOff: 6, reason: 'illness' }), 1);
    const plan = buildReturnPlan({ daysOff: 20, area: 'knee' });
    assert.equal(plan.length, 3);
    assert.deepEqual(plan.map((w) => w.protectArea), ['knee', 'knee', null]);
    assert.ok(plan[0].loadFactor < plan[2].loadFactor);
  });

  it('aplica a semana à sessão', () => {
    const r = applyReturnWeek({ exercises: [{ id: 'a', name: 'A', defaultSets: 4 }] }, { week: 1, loadFactor: 0.7, setFactor: 0.6, rirFloor: 4, protectArea: 'knee' }, {
      contraOf: () => ({ knee: 'caution' }),
      substitute: () => ({ id: 'b', name: 'B' })
    });
    assert.equal(r.exercises[0].id, 'b');
    assert.equal(r.exercises[0].defaultSets, 2);
    assert.equal(r.exercises[0].todayLoadFactor, 0.7);
    assert.match(r.note, /semana 1/);
    assert.equal(returnWeekIndex('2026-12-01', 2, new Date(2026, 11, 9)), 2);
    assert.equal(returnWeekIndex('2026-12-01', 2, new Date(2026, 11, 20)), null);
  });

  it('pausar congela o mesociclo e retomar mantém a semana', () => {
    const storage = memory();
    const monday = new Date(2026, 11, 7);
    loadMesocycle(monday, storage);
    pausePlan({ reason: 'injury', area: 'shoulder' }, monday, storage);
    assert.equal(getPlanPause(storage).paused, true);
    assert.equal(protectedAreaToday(monday, storage), 'shoulder');
    const later = new Date(2026, 11, 21);
    assert.equal(loadMesocycle(later, storage).weekNumber, 1);
    const res = resumePlan({ withReturn: true }, later, storage);
    assert.equal(res.daysOff, 14);
    assert.equal(loadMesocycle(later, storage).weekNumber, 1);
    assert.equal(currentReturnStep(later, storage).week, 1);
  });
});
