import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contentKey, loadExerciseContent, translateContent } from './exerciseContent.js';

const read = (file) => JSON.parse(readFileSync(new URL(`./content/${file}.json`, import.meta.url), 'utf8'));
const en = read('en');
const ptBR = read('pt-BR');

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
  for (const dict of [en, ptBR]) assert.deepEqual(Object.keys(dict).filter((k) => !dict[k].trim()), []);
});

test('ficha técnica PT-BR: trata por você e não usa vocabulário de Portugal', () => {
  assert.equal(translateContent(ptBR, 'Deita-te de costas.'), 'Deite-se de costas.');
  assert.equal(translateContent(ptBR, 'Peito aberto'), 'Peito aberto');
  const ptPT = /(?<!\p{L})(abdómen|ancas?|omoplatas?|aterragem|controlo|contacto|gémeos|fletidos?|desportos?|teu|tua|\p{L}+-te)(?!\p{L})/iu;
  assert.deepEqual(Object.values(ptBR).filter((v) => ptPT.test(v)), []);
});
