import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGuidedTarget,
  buildStepCue,
  getLongRunKm,
  isTimeGuided,
  longRunMilestoneCue,
  parseGuidedTargetId,
  resolveGuidedStep
} from './runSessions.js';

describe('runSessions — sessões guiadas', () => {
  it('intervalados: 10 min + 6×(2+2) sem a última recuperação + 5 min', () => {
    const t = buildGuidedTarget('intervals');
    assert.equal(t.id, 'guided_intervals');
    assert.equal(t.type, 'time');
    assert.equal(t.steps.filter((s) => s.kind === 'hard').length, 6);
    assert.equal(t.steps.filter((s) => s.kind === 'recover').length, 5);
    assert.equal(t.value, (10 + 6 * 2 + 5 * 2 + 5) * 60);
  });

  it('resolve o passo atual pelo tempo em movimento', () => {
    const t = buildGuidedTarget('intervals');
    assert.equal(resolveGuidedStep(t, 0).step.kind, 'warmup');
    assert.equal(resolveGuidedStep(t, 599).remainingSec, 1);
    const first = resolveGuidedStep(t, 600);
    assert.equal(first.step.kind, 'hard');
    assert.equal(first.step.rep, 1);
    assert.equal(resolveGuidedStep(t, 720).step.kind, 'recover');
    assert.equal(resolveGuidedStep(t, t.value).done, true);
    assert.equal(resolveGuidedStep(buildGuidedTarget('long_run', { longRunKm: 12 }), 100), null);
  });

  it('falas de transição', () => {
    const t = buildGuidedTarget('intervals');
    assert.equal(buildStepCue(t.steps[1]), 'Série 1 de 6. Forte, 2 minutos.');
    assert.equal(buildStepCue(t.steps[2]), 'Recupera. Trote leve, 2 minutos.');
    assert.match(buildStepCue(null), /Sessão concluída/);
  });

  it('longão: 35% da meta semanal entre 6 e 32 km, id sobrevive ao reinício', () => {
    assert.equal(getLongRunKm(10), 6);
    assert.equal(getLongRunKm(42), 15);
    assert.equal(getLongRunKm(120), 32);
    const t = buildGuidedTarget('long_run', { weeklyGoalKm: 30 });
    assert.equal(t.id, 'guided_long_run_11');
    assert.equal(t.type, 'distance');
    assert.deepEqual(parseGuidedTargetId(t.id).value, 11);
    assert.equal(parseGuidedTargetId('guided_tempo').label, 'Limiar 20 min');
    assert.equal(parseGuidedTargetId('5km'), null);
    assert.equal(parseGuidedTargetId('guided_nada'), null);
  });

  it('marcos do longão e auto-pausa só desligada nas sessões por tempo', () => {
    const t = buildGuidedTarget('long_run', { longRunKm: 12 });
    assert.match(longRunMilestoneCue(t, 5.9, 6.01), /Metade/);
    assert.match(longRunMilestoneCue(t, 9.95, 10.02), /Faltam 2/);
    assert.equal(longRunMilestoneCue(t, 6.1, 6.2), null);
    assert.equal(isTimeGuided(t), false);
    assert.equal(isTimeGuided(buildGuidedTarget('tempo')), true);
    assert.equal(isTimeGuided({ id: '20min', type: 'time' }), false);
  });
});

describe('runSessions — parâmetros do plano', () => {
  it('ids com parâmetro sobrevivem ao reinício e o valor por defeito mantém o id curto', () => {
    assert.equal(buildGuidedTarget('intervals', { param: 6 }).id, 'guided_intervals');
    const t8 = buildGuidedTarget('intervals', { param: 8 });
    assert.equal(t8.id, 'guided_intervals_8');
    assert.equal(t8.label, 'Tiros 8×2 min');
    assert.equal(parseGuidedTargetId('guided_intervals_8').steps.filter((s) => s.kind === 'hard').length, 8);
    assert.equal(parseGuidedTargetId('guided_tempo_25').value, (10 + 25 + 10) * 60);
    assert.equal(parseGuidedTargetId('guided_z2_easy_45').label, 'Z2 45 min');
    assert.equal(parseGuidedTargetId('guided_long_run'), null);
    assert.equal(buildGuidedTarget('intervals', { param: 99 }).param, 12);
  });
});
