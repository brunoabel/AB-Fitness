import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startTrainingBlock,
  getActiveBlock,
  completeActiveBlock,
  getCompletedBlocks,
  computeBlockReport
} from './trainingBlocks.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

test('startTrainingBlock persists and completeActiveBlock archives summary', () => {
  const storage = createMemoryStorage();
  const wed = new Date('2026-11-25T10:00:00'); // Segunda-feira desta semana = 2026-11-23
  const started = startTrainingBlock('hybrid_10k_6w', { now: wed, storage });

  assert.equal(started.blockId, 'hybrid_10k_6w');
  assert.equal(started.startDate, '2026-11-23');
  assert.equal(started.weeks, 6);
  assert.equal(getActiveBlock(storage).uid, started.uid);

  const archived = completeActiveBlock({ workouts: [], runs: [], now: wed, storage });
  assert.equal(archived.blockId, 'hybrid_10k_6w');
  assert.equal(getActiveBlock(storage), null);
  assert.equal(getCompletedBlocks(storage).length, 1);
});

test('computeBlockReport aggregates workouts, runs, consistency, and top 1RM progressions in range', () => {
  const storage = createMemoryStorage();
  const startNow = new Date('2026-11-23T09:00:00');
  const block = startTrainingBlock('hypertrophy_6w', { now: startNow, storage });

  const workouts = [
    // Fora do bloco (semana anterior)
    {
      timestamp: new Date('2026-11-18T10:00:00').getTime(),
      totalVolumeKg: 5000,
      totalSetsCompleted: 12,
      durationMinutes: 45,
      exercisesData: { supino: [{ weight: 80, reps: 8, completed: true }] }
    },
    // Sessão 1 do bloco
    {
      timestamp: new Date('2026-11-23T18:00:00').getTime(),
      totalVolumeKg: 4200,
      totalSetsCompleted: 15,
      durationMinutes: 50,
      exercisesData: { supino: [{ exerciseName: 'Supino Reto', weight: 80, reps: 8, completed: true }] }
    },
    // Sessão 2 do bloco (progressão de força)
    {
      timestamp: new Date('2026-11-30T18:00:00').getTime(),
      totalVolumeKg: 4800,
      totalSetsCompleted: 16,
      durationMinutes: 55,
      exercisesData: { supino: [{ exerciseName: 'Supino Reto', weight: 85, reps: 10, completed: true }] }
    }
  ];

  const runs = [
    { timestamp: new Date('2026-11-24T07:00:00').getTime(), distanceKm: 6.4 },
    { timestamp: new Date('2026-11-26T07:00:00').getTime(), distanceKm: 8.2 }
  ];

  const report = computeBlockReport(block, {
    workouts,
    runs,
    now: new Date('2026-11-30T20:00:00')
  });

  assert.equal(report.workoutsCompleted, 2);
  assert.equal(report.targetWorkouts, 24);
  assert.equal(report.totalVolumeKg, 9000);
  assert.equal(report.totalSets, 31);
  assert.equal(report.runsCompleted, 2);
  assert.equal(report.totalRunKm, 14.6);
  assert.equal(report.currentWeek, 2);
  assert.equal(report.isFinished, false);
  assert.equal(report.topProgressions.length, 1);
  assert.equal(report.topProgressions[0].exerciseName, 'Supino Reto');
  assert.ok(report.topProgressions[0].deltaKg > 0);
});
