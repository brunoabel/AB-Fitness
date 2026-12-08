import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeMesocycleReport, lastFinishedMesocycle } from './mesocycleReport.js';

const session = (dateIso, weight, reps = 8) => ({
  timestamp: new Date(`${dateIso}T18:00:00`).getTime(),
  totalVolumeKg: weight * reps * 3,
  exercisesData: { bench: [{ weight, reps, type: 'N', done: true }] }
});

describe('resumo do mesociclo', () => {
  it('usa o mesociclo mais recente do histórico e calcula o último dia', () => {
    const meso = lastFinishedMesocycle({ history: [{ startDate: '2026-11-02', weeks: 5, reactive: false }, { startDate: '2026-09-28', weeks: 5 }] });
    assert.deepEqual(meso, { startDate: '2026-11-02', endDate: '2026-12-06', weeks: 5, reactive: false });
    assert.equal(lastFinishedMesocycle({ history: [] }), null);
    assert.equal(lastFinishedMesocycle(null), null);
  });

  it('conta só os treinos dentro do mesociclo e dá nome aos exercícios', () => {
    const meso = { startDate: '2026-11-02', endDate: '2026-12-06', weeks: 5, reactive: true };
    const workouts = [session('2026-10-30', 70), session('2026-11-03', 80), session('2026-11-20', 85), session('2026-12-08', 90)];
    const report = computeMesocycleReport(meso, { workouts, daysPerWeek: 4, nameFor: (id) => (id === 'bench' ? 'Supino Reto' : null), now: new Date('2026-12-08T12:00:00') });
    assert.equal(report.workoutsCompleted, 2);
    assert.equal(report.targetWorkouts, 20);
    assert.equal(report.isFinished, true);
    assert.equal(report.block.badge, 'Deload antecipado');
    assert.equal(report.topProgressions[0].exerciseName, 'Supino Reto');
    assert.equal(report.cardLabel, 'RESUMO DO MESOCICLO · PRO');
  });

  it('sem treinos no mesociclo não há resumo', () => {
    const meso = { startDate: '2026-11-02', endDate: '2026-12-06', weeks: 5, reactive: false };
    assert.equal(computeMesocycleReport(meso, { workouts: [session('2026-12-08', 90)] }), null);
  });
});
