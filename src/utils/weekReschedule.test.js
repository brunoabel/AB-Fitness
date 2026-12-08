import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { proposeReschedule, applyWeekReschedule, readWeekReschedule, writeWeekReschedule } from './weekReschedule.js';

const day = (dayId, training, title = `Treino ${dayId}`) => ({ dayId, name: `Dia ${dayId}`, shortName: `D${dayId}`, title, isRestDay: !training, exercises: training ? [{ id: `ex${dayId}` }] : [] });
// Seg-Sex treino, Sáb e Dom descanso
const schedule = [day(1, true), day(2, true), day(3, true), day(4, true), day(5, true), day(6, false), day(0, false)];
// Quinta, 26 nov 2026
const thursday = new Date(2026, 10, 26, 10, 0);

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

describe('reorganizar semana', () => {
  it('passa o treino falhado para o próximo dia livre', () => {
    const completed = [{ date: '2026-11-23' }, { date: '2026-11-25' }]; // falhou terça (24)
    const move = proposeReschedule({ schedule, completedDays: completed, today: thursday });
    assert.deepEqual(move, { fromDayId: 2, toDayId: 6 });
    const week = applyWeekReschedule(schedule, [move]);
    const saturday = week.find((d) => d.dayId === 6);
    assert.equal(saturday.title, 'Treino 2');
    assert.equal(saturday.name, 'Dia 6');
    assert.equal(saturday.exercises.length, 1);
    assert.equal(week.find((d) => d.dayId === 2).isRestDay, true);
  });

  it('ignora os dias anteriores ao início do plano (utilizador novo não falhou nada)', () => {
    // Plano criado na quarta (25): segunda e terça não contam; a quarta falhada já conta
    assert.equal(proposeReschedule({ schedule, completedDays: [{ date: '2026-11-25' }], today: thursday, planStart: '2026-11-25T08:00:00' }), null);
    assert.deepEqual(proposeReschedule({ schedule, completedDays: [], today: thursday, planStart: '2026-11-25T08:00:00' }), { fromDayId: 3, toDayId: 6 });
  });

  it('nada a propor sem falhas, sem dia livre ou com o treino já movido', () => {
    const all = ['2026-11-23', '2026-11-24', '2026-11-25'].map((date) => ({ date }));
    assert.equal(proposeReschedule({ schedule, completedDays: all, today: thursday }), null);
    const noFree = schedule.map((d) => ({ ...d, isRestDay: false, exercises: [{ id: 'x' }] }));
    assert.equal(proposeReschedule({ schedule: noFree, completedDays: [], today: thursday }), null);
    const moves = [{ fromDayId: 1, toDayId: 6 }, { fromDayId: 2, toDayId: 0 }];
    assert.equal(proposeReschedule({ schedule, completedDays: [{ date: '2026-11-25' }], moves, today: thursday }), null);
  });

  it('o estado só vale para a semana em que foi guardado', () => {
    const store = memory();
    writeWeekReschedule({ weekKey: '2026-11-23', moves: [{ fromDayId: 2, toDayId: 6 }], dismissed: false }, store);
    assert.equal(readWeekReschedule(thursday, store).moves.length, 1);
    assert.equal(readWeekReschedule(new Date(2026, 11, 2), store).moves.length, 0);
  });
});
