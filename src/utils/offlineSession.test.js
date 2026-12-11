import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readStoredSession, resolveInitialSession, isNetworkAuthError } from './offlineSession.js';

const memory = (entries = {}) => {
  const m = new Map(Object.entries(entries));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};
const KEY = 'sb-test-auth-token';
const STORED = { access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'u1' } };
const networkError = { name: 'AuthRetryableFetchError', message: 'Failed to fetch' };

describe('arranque sem rede', () => {
  it('lê a sessão guardada só quando está completa', () => {
    assert.deepEqual(readStoredSession(KEY, memory({ [KEY]: JSON.stringify(STORED) })), STORED);
    assert.equal(readStoredSession(KEY, memory({ [KEY]: JSON.stringify({ user: { id: 'u1' } }) })), null);
    assert.equal(readStoredSession(KEY, memory({ [KEY]: '{lixo' })), null);
    assert.equal(readStoredSession(KEY, memory()), null);
    assert.equal(readStoredSession('', memory({ [KEY]: JSON.stringify(STORED) })), null);
  });

  it('usa a sessão do Supabase quando existe', () => {
    const live = { user: { id: 'u1' }, access_token: 'novo' };
    assert.deepEqual(resolveInitialSession({ session: live, stored: STORED }), { session: live, offline: false });
  });

  it('sem rede, continua com a sessão guardada', () => {
    assert.equal(isNetworkAuthError(networkError), true);
    assert.deepEqual(resolveInitialSession({ session: null, error: networkError, stored: STORED }), { session: STORED, offline: true });
  });

  it('sessão inválida ou revogada (não é falta de rede): sem sessão', () => {
    const revoked = { name: 'AuthApiError', status: 400, message: 'Invalid Refresh Token' };
    assert.deepEqual(resolveInitialSession({ session: null, error: revoked, stored: STORED }), { session: null, offline: false });
    assert.deepEqual(resolveInitialSession({ session: null, error: null, stored: STORED }), { session: null, offline: false });
    assert.deepEqual(resolveInitialSession({ session: null, error: networkError, stored: null }), { session: null, offline: false });
  });
});
