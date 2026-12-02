import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectWaitlistLocale, waitlistCopy } from './waitlistLocale.js';

test('utm_term do link rastreado manda sobre o idioma do aparelho', () => {
  assert.equal(detectWaitlistLocale({ attribution: { utm_term: 'br' }, languages: ['pt-PT'] }), 'pt-BR');
  assert.equal(detectWaitlistLocale({ attribution: { utm_term: 'PT' }, languages: ['pt-BR'] }), 'pt-PT');
});

test('sem utm_term usa o primeiro idioma português do aparelho', () => {
  assert.equal(detectWaitlistLocale({ languages: ['pt-BR', 'en-US'] }), 'pt-BR');
  assert.equal(detectWaitlistLocale({ languages: ['en-US', 'pt-br'] }), 'pt-BR');
  assert.equal(detectWaitlistLocale({ languages: ['pt-PT'] }), 'pt-PT');
  assert.equal(detectWaitlistLocale({ languages: ['pt'] }), 'pt-PT');
});

test('sem sinal fica em PT-PT (comportamento anterior)', () => {
  assert.equal(detectWaitlistLocale(), 'pt-PT');
  assert.equal(detectWaitlistLocale({ attribution: { utm_term: 'es' }, languages: ['en-US'] }), 'pt-PT');
});

test('as duas variantes têm as mesmas chaves', () => {
  const br = waitlistCopy('pt-BR');
  const pt = waitlistCopy('pt-PT');
  assert.deepEqual(Object.keys(br).sort(), Object.keys(pt).sort());
  assert.equal(br.shareButton, 'Compartilhar meu link');
  assert.equal(pt.shareButton, 'Partilhar o meu link');
  assert.equal(br.referralCount(1), ' 1 pessoa já entrou pelo seu link.');
});
