import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RUNNER_STRENGTH, runnerStrengthWorkout } from './runnerStrength.js';
import { isTimedExercise, getDefaultDurationSeconds } from './strengthMetrics.js';

describe('runnerStrength — força para corredores', () => {
  it('os dois treinos usam só exercícios do catálogo', () => {
    for (const key of Object.keys(RUNNER_STRENGTH)) {
      const w = runnerStrengthWorkout(key);
      assert.equal(w.exercises.length, RUNNER_STRENGTH[key].length, `treino ${key}`);
      assert.equal(w.id, `runner_strength_${key}`);
    }
    assert.equal(runnerStrengthWorkout('z'), null);
  });

  it('as pranchas são por tempo, com a duração indicada', () => {
    const plank = runnerStrengthWorkout('a').exercises.find((e) => e.id === 'prancha-lateral-solo');
    assert.equal(isTimedExercise(plank, plank.id), true);
    assert.equal(getDefaultDurationSeconds(plank, plank.id), 30);
    const lunge = runnerStrengthWorkout('a').exercises[0];
    assert.equal(isTimedExercise(lunge, lunge.id), false);
  });

  it('cabe em cerca de 20 min (séries × ~40 s de trabalho + descanso)', () => {
    for (const key of Object.keys(RUNNER_STRENGTH)) {
      const sec = RUNNER_STRENGTH[key].reduce((t, e) => t + e.sets * (40 + e.rest), 0);
      assert.ok(sec >= 12 * 60 && sec <= 25 * 60, `treino ${key}: ${Math.round(sec / 60)} min`);
    }
  });
});
