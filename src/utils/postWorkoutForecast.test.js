import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { postWorkoutForecast } from './postWorkoutForecast.js';

const DAY = 86400000;
const NOW = Date.UTC(2026, 11, 10);
const set = (weight, reps) => ({ weight, reps, done: true });
const session = (daysAgo, sets) => ({ timestamp: NOW - daysAgo * DAY, exercisesData: { supino: sets } });

describe('previsão bloqueada no fim do treino', () => {
  const exercises = [{ id: 'supino', name: 'Supino' }];

  it('prevê a subida quando há 3 sessões em 14 dias ou mais', () => {
    const history = [session(21, [set(60, 8)]), session(14, [set(62.5, 8)]), session(7, [set(65, 8)])];
    const f = postWorkoutForecast(history, exercises, { supino: [set(67.5, 8)] }, NOW);
    assert.equal(f.id, 'supino');
    assert.equal(f.weeks, 8);
    assert.ok(f.gainPct > 0);
    assert.equal(f.sessions, 4);
  });

  it('sem dados suficientes ou sem subida, não há previsão', () => {
    assert.equal(postWorkoutForecast([session(3, [set(60, 8)])], exercises, { supino: [set(60, 8)] }, NOW), null);
    const flat = [session(21, [set(70, 8)]), session(14, [set(65, 8)]), session(7, [set(62.5, 8)])];
    assert.equal(postWorkoutForecast(flat, exercises, { supino: [set(60, 8)] }, NOW), null);
  });
});
