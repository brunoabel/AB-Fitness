import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseAuthCallback, randomNonce, sha256Hex } from './authCallback.js';

describe('authCallback: retorno do OAuth e nonce da Apple', () => {
  it('lê tokens do fragmento (fluxo implícito)', () => {
    const r = parseAuthCallback('app.abfitness://login-callback#access_token=aaa&expires_in=3600&refresh_token=bbb&token_type=bearer');
    assert.equal(r.accessToken, 'aaa');
    assert.equal(r.refreshToken, 'bbb');
    assert.equal(r.error, '');
  });

  it('lê o código PKCE e os erros', () => {
    assert.equal(parseAuthCallback('app.abfitness://login-callback?code=xyz').code, 'xyz');
    assert.equal(parseAuthCallback('app.abfitness://login-callback#error=access_denied&error_description=Negado').error, 'Negado');
    assert.deepEqual(parseAuthCallback(''), { accessToken: '', refreshToken: '', code: '', error: '' });
  });

  it('gera nonce hex e o SHA-256 certo', async () => {
    assert.match(randomNonce(), /^[0-9a-f]{64}$/);
    assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
