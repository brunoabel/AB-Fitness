import test from 'node:test';
import assert from 'node:assert/strict';
import { CRASH_SENTINEL_KEY, markForeground, markBackground, takeUncleanExit } from './crashSentinel.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

test('sessão que passou pelo segundo plano não conta como crash', () => {
  const s = memoryStorage();
  markForeground(s, '/treino', 1000);
  markBackground(s);
  assert.equal(takeUncleanExit(s, 5000), null);
});

test('sessão que acabou em primeiro plano é detetada uma única vez', () => {
  const s = memoryStorage();
  markForeground(s, '/corrida', 10_000);
  assert.deepEqual(takeUncleanExit(s, 70_000), { path: '/corrida', openForSec: 60 });
  assert.equal(takeUncleanExit(s, 80_000), null);
});

test('marca corrompida é descartada sem lançar', () => {
  const s = memoryStorage();
  s.setItem(CRASH_SENTINEL_KEY, '{nao-json');
  assert.equal(takeUncleanExit(s, 1), null);
  assert.equal(s.getItem(CRASH_SENTINEL_KEY), null);
});

test('storage que lança não parte a app', () => {
  const broken = {
    getItem() { throw new Error('quota'); },
    setItem() { throw new Error('quota'); },
    removeItem() { throw new Error('quota'); }
  };
  assert.doesNotThrow(() => markForeground(broken, '/', 1));
  assert.doesNotThrow(() => markBackground(broken));
  assert.equal(takeUncleanExit(broken, 1), null);
});
