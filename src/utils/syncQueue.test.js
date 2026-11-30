/**
 * syncQueue.test.js — Testes Unitários da Fila de Sincronização Offline Genérica
 * Executado nativamente com Node.js test runner (`node --test`)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  upsertJob,
  removeJobByKey,
  removeJobIfUnchanged,
  enqueueJob,
  readQueue,
  flushQueue,
  registerPermanentFailure,
  MAX_PERMANENT_ATTEMPTS
} from './syncQueue.js';

describe('syncQueue — upsertJob', () => {
  it('acrescenta um job novo a uma lista vazia', () => {
    const result = upsertJob([], { key: 'a', value: 1 });
    assert.deepEqual(result, [{ key: 'a', value: 1 }]);
  });

  it('acrescenta um job com key diferente, preservando os existentes', () => {
    const result = upsertJob([{ key: 'a', value: 1 }], { key: 'b', value: 2 });
    assert.deepEqual(result, [{ key: 'a', value: 1 }, { key: 'b', value: 2 }]);
  });

  it('substitui (não duplica) um job com a mesma key, mantendo a versão mais recente', () => {
    const result = upsertJob([{ key: 'a', value: 1 }, { key: 'b', value: 2 }], { key: 'a', value: 99 });
    assert.deepEqual(result, [{ key: 'b', value: 2 }, { key: 'a', value: 99 }]);
  });

  it('trata lista inválida (não-array) como vazia, sem lançar erro', () => {
    const result = upsertJob(null, { key: 'a', value: 1 });
    assert.deepEqual(result, [{ key: 'a', value: 1 }]);
  });
});

describe('syncQueue — removeJobByKey', () => {
  it('remove apenas o job com a key indicada', () => {
    const list = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
    assert.deepEqual(removeJobByKey(list, 'b'), [{ key: 'a' }, { key: 'c' }]);
  });

  it('não falha e devolve a lista intacta quando a key não existe', () => {
    const list = [{ key: 'a' }];
    assert.deepEqual(removeJobByKey(list, 'inexistente'), [{ key: 'a' }]);
  });

  it('trata lista inválida (não-array) como vazia', () => {
    assert.deepEqual(removeJobByKey(undefined, 'a'), []);
  });
});

describe('syncQueue — erros definitivos não bloqueiam a fila', () => {
  it('conta tentativas e move para a dead-letter à última', () => {
    let state = { queue: [{ key: 'a' }, { key: 'b' }], deadLetter: [] };
    for (let i = 1; i < MAX_PERMANENT_ATTEMPTS; i++) {
      state = registerPermanentFailure(state.queue, state.deadLetter, 'a', 'check violado', 1);
    }
    assert.equal(state.queue.find((j) => j.key === 'a').attempts, MAX_PERMANENT_ATTEMPTS - 1);
    state = registerPermanentFailure(state.queue, state.deadLetter, 'a', 'check violado', 1);
    assert.deepEqual(state.queue.map((j) => j.key), ['b']);
    assert.equal(state.deadLetter[0].key, 'a');
    assert.equal(state.deadLetter[0].lastError, 'check violado');
  });
});

describe('syncQueue — race condition com queuedAt', () => {
  it('removeJobIfUnchanged não remove um job mais recente com a mesma key', () => {
    const list = [{ key: 'a', queuedAt: 200, v: 2 }, { key: 'b', queuedAt: 150 }];
    assert.deepEqual(removeJobIfUnchanged(list, 'a', 100), list);
    assert.deepEqual(removeJobIfUnchanged(list, 'a', 200), [{ key: 'b', queuedAt: 150 }]);
  });

  it('flushQueue preserva uma versão mais recente enfileirada durante o envio em curso', async () => {
    const store = new Map();
    const prevWindow = globalThis.window;
    const prevLocalStorage = globalThis.localStorage;
    const mockStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k)
    };
    globalThis.window = { localStorage: mockStorage };
    globalThis.localStorage = mockStorage;
    try {
      const storageKey = 'test_queue_race_v1';
      enqueueJob(storageKey, { key: 'job-1', payload: 'antigo' });

      const sent = await flushQueue(storageKey, {
        sendFn: async () => {
          enqueueJob(storageKey, { key: 'job-1', payload: 'novo' });
          return true;
        }
      });

      assert.equal(sent, 1);
      const remaining = readQueue(storageKey);
      assert.equal(remaining.length, 1);
      assert.equal(remaining[0].payload, 'novo');
    } finally {
      globalThis.window = prevWindow;
      globalThis.localStorage = prevLocalStorage;
    }
  });
});
