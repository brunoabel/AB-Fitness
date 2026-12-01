import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISE_CUES_BY_ID, getExerciseCues } from './exerciseCues.js';
import { getBiomechanicsForExercise } from './exerciseBiomechanics.js';

describe('exerciseCues (mapa leve gerado em build)', () => {
  it('devolve até 3 dicas para id numérico, slug, alias legado e objeto de exercício', () => {
    const byNum = getExerciseCues(1);
    assert.ok(Array.isArray(byNum) && byNum.length > 0 && byNum.length <= 3);

    const byAlias = getExerciseCues('supino-reto-barra');
    assert.deepEqual(byAlias, byNum);

    const bio1 = getBiomechanicsForExercise(1);
    const byObj = getExerciseCues({ nome: bio1.nome });
    assert.deepEqual(byObj, byNum);
  });

  it('devolve lista vazia para exercício desconhecido sem arrastar o catálogo completo', () => {
    assert.deepEqual(getExerciseCues(null), []);
    assert.deepEqual(getExerciseCues('exercicio-que-nao-existe-xyz'), []);
    assert.ok(Object.keys(EXERCISE_CUES_BY_ID).length > 300);
  });
});
