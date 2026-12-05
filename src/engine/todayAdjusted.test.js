import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adjustTodaySession, summarizeAdjustments, formatChange } from './todayAdjusted.js';
import { jointSafeSubstitute } from './jointSafeSwap.js';

const session = {
  exercises: [
    { id: 'agachamento-livre-barra', name: 'Agachamento livre', defaultSets: 4, weight: 100 },
    { id: 'supino-reto-barra', name: 'Supino reto', defaultSets: 4, weight: 80 },
    { id: 'elevacao-lateral-halteres', name: 'Elevação lateral', defaultSets: 3 }
  ]
};

describe('Hoje, ajustado', () => {
  it('sem sinais não muda nada', () => {
    const r = adjustTodaySession(session, {});
    assert.equal(r.changes.length, 0);
    assert.equal(summarizeAdjustments(r), '');
  });

  it('longão ontem protege as pernas com o porquê', () => {
    const r = adjustTodaySession(session, { runYesterday: { distanceKm: 18, kind: 'long' } });
    const squat = r.exercises[0];
    assert.equal(squat.weight, 90);
    assert.equal(squat.defaultSets, 3);
    assert.equal(r.changes.length, 1);
    assert.equal(formatChange(r.changes[0]), 'Agachamento livre: menos 10% de carga, 3 séries em vez de 4. Longão ontem.');
  });

  it('prontidão baixa corta carga nos compostos e junta os motivos', () => {
    const r = adjustTodaySession(session, { readiness: 45, runYesterday: { kind: 'long', distanceKm: 16 } });
    assert.equal(r.exercises[1].weight, 72);
    assert.equal(r.exercises[2].defaultSets, 3);
    assert.match(r.changes[0].reason, /prontidão 45 e longão ontem/);
    assert.equal(summarizeAdjustments(r), '2 ajustes hoje: prontidão 45 e longão ontem.');
  });

  it('dor no ombro troca por uma variação segura', () => {
    const r = adjustTodaySession(session, { painAreas: ['shoulder'] }, { substitute: (ex, j) => jointSafeSubstitute(ex, j) });
    const bench = r.exercises[1];
    assert.notEqual(bench.id, 'supino-reto-barra');
    assert.equal(bench.swappedFrom, 'supino-reto-barra');
    assert.match(r.changes[0].detail, /^trocado por /);
  });
});

import { applyTodayAdjustmentToHint } from '../utils/mesocycleWeek.js';
describe('Hoje, ajustado no treino ativo', () => {
  it('corta a carga sugerida e explica', () => {
    const r = adjustTodaySession(session, { runYesterday: { kind: 'long', distanceKm: 18 } });
    const hint = applyTodayAdjustmentToHint({ suggestedWeight: 100, rationale: 'x' }, r.exercises[0], 2.5);
    assert.equal(hint.badge, 'HOJE -10%');
    assert.equal(hint.suggestedWeight, 90);
    assert.match(hint.rationale, /longão ontem/);
    assert.deepEqual(applyTodayAdjustmentToHint({ suggestedWeight: 80 }, r.exercises[1]), { suggestedWeight: 80 });
  });
});
