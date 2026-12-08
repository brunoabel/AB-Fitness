import test from 'node:test';
import assert from 'node:assert/strict';
import { detectLocale, resolveLocale } from './locale.js';

test('pt-BR do aparelho abre em português do Brasil', () => {
  assert.equal(resolveLocale(['pt-BR', 'en-US']), 'pt-BR');
  assert.equal(resolveLocale(['pt_BR']), 'pt-BR');
});

test('outro português abre em PT-PT', () => {
  assert.equal(resolveLocale(['pt-PT']), 'pt-PT');
  assert.equal(resolveLocale(['pt']), 'pt-PT');
  assert.equal(resolveLocale(['pt-AO', 'en']), 'pt-PT');
});

test('o primeiro idioma decide e o resto cai em inglês', () => {
  assert.equal(resolveLocale(['en-GB', 'pt-BR']), 'en');
  assert.equal(resolveLocale(['es-ES']), 'en');
  assert.equal(resolveLocale([]), 'en');
  assert.equal(resolveLocale(['', null, 'pt-BR']), 'pt-BR');
});

test('a escolha guardada ganha ao aparelho, se for suportada', () => {
  assert.equal(detectLocale({ stored: 'pt-PT', languages: ['en-US'] }), 'pt-PT');
  assert.equal(detectLocale({ stored: 'fr', languages: ['pt-BR'] }), 'pt-BR');
});
