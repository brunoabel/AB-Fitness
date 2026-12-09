import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGuidedTarget,
  buildStepCue,
  describeGuidedTarget,
  guidedTypeFromTargetId,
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

describe('runSessions — variantes dos planos', () => {
  it('Z2 com acelerações: 6 × 20 s no fim, continua grátis como Z2', () => {
    const t = buildGuidedTarget('z2_easy', { param: 40, variant: 's' });
    assert.equal(t.id, 'guided_z2_easy_40_s');
    assert.equal(t.label, 'Z2 40 min + 6 acelerações');
    assert.equal(t.steps.filter((s) => s.kind === 'stride').length, 6);
    assert.equal(t.value, 40 * 60 + 6 * 20 + 5 * 60);
    assert.equal(guidedTypeFromTargetId(t.id), 'z2_easy');
    assert.equal(parseGuidedTargetId('guided_z2_easy_30_s').strides, true);
    assert.match(buildStepCue(t.steps[1]), /^Aceleração 1 de 6/);
    assert.match(describeGuidedTarget(t), /6 acelerações de 20 s/);
  });

  it('limiar em blocos arredonda para blocos inteiros e fala o bloco', () => {
    const t = buildGuidedTarget('tempo', { param: 25, variant: 'b10' });
    assert.equal(t.id, 'guided_tempo_30_b10');
    assert.equal(t.label, 'Limiar 3×10 min');
    assert.equal(t.steps.filter((s) => s.kind === 'tempo').length, 3);
    assert.equal(t.value, (10 + 30 + 2 * 2 + 10) * 60);
    assert.match(buildStepCue(t.steps[1]), /^Bloco 1 de 3 de limiar/);
    assert.equal(parseGuidedTargetId('guided_tempo_30_b10').id, 'guided_tempo_30_b10');
  });

  it('tiros de outra duração; a variante de 2 min volta ao id antigo', () => {
    const t = buildGuidedTarget('intervals', { param: 5, variant: 'm3' });
    assert.equal(t.id, 'guided_intervals_5_m3');
    assert.equal(t.label, 'Tiros 5×3 min');
    assert.equal(t.value, (10 + 5 * 3 + 4 * 2 + 5) * 60);
    assert.equal(buildGuidedTarget('intervals', { param: 8, variant: 'm1' }).steps.find((s) => s.kind === 'recover').seconds, 60);
    assert.equal(buildGuidedTarget('intervals', { param: 8, variant: 'm2' }).id, 'guided_intervals_8');
  });

  it('longão com final no ritmo de prova: id, marcos e fala', () => {
    const t = buildGuidedTarget('long_run', { longRunKm: 24, variant: 'mp6' });
    assert.equal(t.id, 'guided_long_run_24_mp6');
    assert.equal(t.label, 'Longão 24 km · 6 no ritmo de prova');
    assert.equal(parseGuidedTargetId(t.id).mp, 6);
    assert.equal(guidedTypeFromTargetId(t.id), 'long_run');
    assert.match(longRunMilestoneCue(t, 11.9, 12.05), /Metade/);
    assert.match(longRunMilestoneCue(t, 17.95, 18.02), /últimos 6 quilómetros/);
    assert.match(longRunMilestoneCue(t, 21.95, 22.02), /Mantém o ritmo da prova/);
    assert.equal(isTimeGuided(t), false);
  });

  it('ids inválidos não passam', () => {
    assert.equal(parseGuidedTargetId('guided_tempo_b10'), null);
    assert.equal(parseGuidedTargetId('guided_tempo_30_s'), null);
    assert.equal(parseGuidedTargetId('guided_long_run_20_mp'), null);
    assert.equal(guidedTypeFromTargetId('guided_intervals_6_x9'), null);
  });
});

describe('runSessions — corrida e caminhada', () => {
  it('semana 1: 5 min a andar, 8 × 1 min a correr com 1:30 a andar, 5 min a andar', () => {
    const t = buildGuidedTarget('run_walk', { param: 1 });
    assert.equal(t.id, 'guided_run_walk');
    assert.equal(t.guided, 'run_walk');
    assert.equal(t.type, 'time');
    assert.equal(t.steps.filter((st) => st.kind === 'run').length, 8);
    assert.equal(t.value, 300 + 8 * 60 + 7 * 90 + 300);
    assert.equal(guidedTypeFromTargetId(t.id), 'run_walk');
  });

  it('semana 9 é corrida contínua de 30 min e o id sobrevive a um reinício', () => {
    const t = buildGuidedTarget('run_walk', { param: 9 });
    assert.equal(t.id, 'guided_run_walk_9');
    assert.deepEqual(t.steps.map((st) => st.kind), ['walk', 'run', 'walk']);
    assert.equal(parseGuidedTargetId('guided_run_walk_9').value, t.value);
    assert.equal(parseGuidedTargetId('guided_run_walk_9_s'), null);
    assert.ok(describeGuidedTarget(t).length > 0);
  });

  it('as falas de correr e andar dizem os segundos quando não são minutos inteiros', () => {
    const t = buildGuidedTarget('run_walk', { param: 2 });
    const walk = t.steps.find((st) => st.kind === 'walk' && st.seconds === 90);
    assert.ok(buildStepCue(walk).length > 0);
    assert.ok(buildStepCue(t.steps.find((st) => st.kind === 'run')).length > 0);
  });
});
