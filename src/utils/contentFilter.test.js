import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { containsOffensiveContent, validateCleanText } from './contentFilter.js';

describe('contentFilter — moderação preventiva no Clube', () => {
  it('bloqueia insultos e discurso ofensivo em PT e EN, com ou sem acentos e maiúsculas', () => {
    assert.equal(containsOffensiveContent('Que treino FODA-SE'), true);
    assert.equal(containsOffensiveContent('És um CABRÃO'), true);
    assert.equal(containsOffensiveContent('Vai-te foder'), true);
    assert.equal(containsOffensiveContent('Fucking idiot'), true);
    assert.equal(containsOffensiveContent('Retardado completo'), true);
  });

  it('valida usernames compostos sem falsos positivos em palavras normais', () => {
    assert.equal(containsOffensiveContent('cabrao_fit', { isUsername: true }), true);
    assert.equal(containsOffensiveContent('nazi.99', { isUsername: true }), true);
    assert.equal(containsOffensiveContent('bruno.passada', { isUsername: true }), false);
    assert.equal(containsOffensiveContent('analise.treino', { isUsername: true }), false);
    assert.equal(containsOffensiveContent('computador_fit', { isUsername: true }), false);
    assert.equal(containsOffensiveContent('nazira.run', { isUsername: true }), false);
    assert.equal(containsOffensiveContent('puta_fit', { isUsername: true }), true);
  });

  it('não bloqueia termos normais de treino e português', () => {
    assert.equal(containsOffensiveContent('Passada com halteres e massa muscular'), false);
    assert.equal(containsOffensiveContent('Análise semanal de carga no computador'), false);
    assert.equal(containsOffensiveContent('Treino concluído: 4 séries de supino reto!'), false);
    assert.equal(containsOffensiveContent(''), false);
    assert.equal(containsOffensiveContent('O meu puto ficou na bicha do ginásio'), false);
    assert.equal(containsOffensiveContent('Não vou violar a regra do descanso'), false);
  });

  it('validateCleanText devolve mensagem clara em pt-PT quando bloqueia', () => {
    const blocked = validateCleanText('és um otário', { label: 'A legenda' });
    assert.equal(blocked.ok, false);
    assert.match(blocked.error, /linguagem imprópria/i);

    const ok = validateCleanText('Novo PR no agachamento!', { label: 'A legenda' });
    assert.deepEqual(ok, { ok: true, error: null });
  });
});
