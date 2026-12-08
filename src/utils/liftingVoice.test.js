import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spokenNumber, spokenRest, restEndLine, restStartLine } from './liftingVoice.js';

describe('liftingVoice: frases do descanso por extenso', () => {
  it('diz números com vírgula e descansos em minutos', () => {
    assert.equal(spokenNumber(82.5), '82,5');
    assert.equal(spokenNumber(80), '80');
    assert.equal(spokenRest(45), '45 segundos');
    assert.equal(spokenRest(60), '1 minuto');
    assert.equal(spokenRest(150), '2 minutos e 30');
  });

  it('grátis: fim do descanso sem símbolos', () => {
    const line = restEndLine({ setNumber: 2, totalSets: 4, weight: 80, reps: '8' });
    assert.equal(line, 'Descanso concluído. Série 2 de 4: 80 quilos, 8 repetições.');
    assert.doesNotMatch(line, /[·×]/);
    assert.equal(restEndLine(null), 'Descanso concluído. Próxima série.');
  });

  it('coach: novo exercício e subida de carga', () => {
    const cue = { exerciseName: 'Remada curvada', changedExercise: true, setNumber: 1, totalSets: 3, weight: 62.5, reps: '10', deltaKg: 2.5 };
    assert.equal(
      restEndLine(cue, { coach: true }),
      'Agora, Remada curvada. Série 1 de 3: 62,5 quilos, 10 repetições. Mais 2,5 quilos que da última vez.'
    );
    assert.equal(restStartLine(150, cue), 'Descansa 2 minutos e 30. A seguir, Remada curvada.');
    assert.equal(restStartLine(90, { changedExercise: false }), 'Descansa 1 minuto e 30.');
    assert.equal(restStartLine(0, cue), '');
  });

  it('aquecimento e séries por tempo', () => {
    assert.equal(restEndLine({ isWarmup: true, weight: 40, reps: '12' }), 'Descanso concluído. Série de aquecimento: 40 quilos, 12 repetições.');
    assert.equal(restEndLine({ setNumber: 1, totalSets: 3, seconds: 45 }), 'Descanso concluído. Série 1 de 3: 45 segundos.');
  });
});
