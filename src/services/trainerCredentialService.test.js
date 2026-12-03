import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRegistry, credentialLabel } from './trainerCredentialService.js';

test('normaliza CREF e cédula: tira o prefixo, espaços e põe em maiúsculas', () => {
  assert.deepEqual(normalizeRegistry('  cref 012345-g/sp '), { value: '012345-G/SP', valid: true });
  assert.deepEqual(normalizeRegistry('CREF: 7890-P/RJ'), { value: '7890-P/RJ', valid: true });
  assert.deepEqual(normalizeRegistry('Cédula nº 12345'), { value: '12345', valid: true });
});

test('recusa números sem pelo menos 3 dígitos', () => {
  assert.equal(normalizeRegistry('abc').valid, false);
  assert.equal(normalizeRegistry('12').valid, false);
  assert.equal(normalizeRegistry('').valid, false);
});

test('rótulo do selo por país', () => {
  assert.equal(credentialLabel({ country: 'BR', registry: '012345-G/SP' }), 'CREF 012345-G/SP');
  assert.equal(credentialLabel({ country: 'PT', registry: '12345' }), 'Cédula TPTD 12345');
  assert.equal(credentialLabel(null), '');
});
