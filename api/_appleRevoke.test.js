import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { appleClientSecret, appleRevokeConfig, revokeAppleAuthorization } from './_appleRevoke.js';

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
const cfg = { teamId: 'TEAM123', keyId: 'KEY123', clientId: 'app.abfitness', privateKey: pem };
const decode = (s) => JSON.parse(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());

describe('Revogação Apple ao apagar conta', () => {
  it('assina o client_secret ES256 com os campos que a Apple pede', () => {
    const jwt = appleClientSecret({ ...cfg, now: 1000 });
    const [h, p, s] = jwt.split('.');
    assert.deepEqual(decode(h), { alg: 'ES256', kid: 'KEY123', typ: 'JWT' });
    assert.deepEqual(decode(p), { iss: 'TEAM123', iat: 1000, exp: 1300, aud: 'https://appleid.apple.com', sub: 'app.abfitness' });
    const sig = Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    assert.equal(verify('sha256', Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, sig), true);
  });

  it('aceita a chave com \\n escapado (como fica numa variável de ambiente)', () => {
    assert.ok(appleClientSecret({ ...cfg, privateKey: pem.replace(/\n/g, '\\n') }));
  });

  it('sem configuração ou sem código não chama a Apple', async () => {
    assert.equal(appleRevokeConfig({}), null);
    assert.deepEqual(await revokeAppleAuthorization('', cfg), { ok: false, reason: 'sem_codigo' });
    assert.deepEqual(await revokeAppleAuthorization('c', null), { ok: false, reason: 'sem_configuracao' });
  });

  it('troca o código e revoga o refresh token', async () => {
    const calls = [];
    const fake = async (url, opts) => {
      calls.push([url, new URLSearchParams(opts.body)]);
      if (url.endsWith('/auth/token')) return { ok: true, json: async () => ({ refresh_token: 'rt', access_token: 'at' }) };
      return { ok: true, json: async () => ({}) };
    };
    const r = await revokeAppleAuthorization('code1', cfg, fake);
    assert.deepEqual(r, { ok: true });
    assert.equal(calls[0][1].get('code'), 'code1');
    assert.equal(calls[1][0], 'https://appleid.apple.com/auth/revoke');
    assert.equal(calls[1][1].get('token'), 'rt');
    assert.equal(calls[1][1].get('token_type_hint'), 'refresh_token');
  });

  it('falha da troca não lança', async () => {
    const fake = async () => ({ ok: false, status: 400, json: async () => ({ error: 'invalid_grant' }) });
    assert.deepEqual(await revokeAppleAuthorization('x', cfg, fake), { ok: false, reason: 'troca_invalid_grant' });
  });
});
