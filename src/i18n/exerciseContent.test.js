import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contentKey, loadExerciseContent, translateContent } from './exerciseContent.js';

const en = JSON.parse(readFileSync(new URL('./content/en.json', import.meta.url), 'utf8'));

test('ficha técnica: traduz texto e listas e ignora diferenças de espaços', () => {
  assert.equal(translateContent(en, 'Peito aberto'), 'Open chest');
  assert.equal(contentKey('Peito  aberto'), contentKey('Peito aberto'));
  assert.deepEqual(translateContent(en, ['Peito aberto', 'Joelhos juntos']), ['Open chest', 'Knees together']);
});

test('ficha técnica: sem tradução ou sem dicionário fica o texto original', async () => {
  assert.equal(translateContent(en, 'Texto que não existe'), 'Texto que não existe');
  assert.equal(translateContent(null, 'Peito aberto'), 'Peito aberto');
  assert.equal(translateContent(en, undefined), undefined);
  assert.equal(await loadExerciseContent('pt-PT'), null);
});

test('ficha técnica: nenhuma tradução vazia', () => {
  assert.deepEqual(Object.keys(en).filter((k) => !en[k].trim()), []);
});
