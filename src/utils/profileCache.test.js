import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readProfileCache, writeProfileCache, writeCachedAvatar, hasCachedAvatar, avatarForDisplay } from './profileCache.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

describe('perfil guardado no aparelho', () => {
  it('devolve o último perfil desta conta', () => {
    const storage = memory();
    const profile = { full_name: 'Rita', avatar_url: 'https://x/a.webp' };
    writeProfileCache('u1', profile, { total_workouts: 4 }, storage);
    assert.deepEqual(readProfileCache('u1', storage), { profile, stats: { total_workouts: 4 } });
  });

  it('nunca serve a outra conta nem guarda um perfil vazio', () => {
    const storage = memory();
    writeProfileCache('u1', { full_name: 'Rita' }, null, storage);
    assert.equal(readProfileCache('u2', storage), null);
    writeProfileCache('u2', null, null, storage);
    assert.equal(readProfileCache('u2', storage), null);
    assert.equal(readProfileCache(null, storage), null);
    assert.deepEqual(readProfileCache('u1', storage), { profile: { full_name: 'Rita' }, stats: null });
  });
});

describe('foto guardada para aparecer sem rede', () => {
  const URL_A = 'https://x/a.webp';
  const DATA = 'data:image/webp;base64,AAAA';

  it('mostra a cópia guardada da mesma foto, mas o perfil guarda sempre o endereço real', () => {
    const storage = memory();
    writeProfileCache('u1', { full_name: 'Rita', avatar_url: URL_A }, null, storage);
    assert.equal(avatarForDisplay('u1', URL_A, storage), URL_A);
    writeCachedAvatar('u1', URL_A, DATA, storage);
    assert.equal(hasCachedAvatar('u1', URL_A, storage), true);
    assert.equal(avatarForDisplay('u1', URL_A, storage), DATA);
    assert.equal(readProfileCache('u1', storage).profile.avatar_url, URL_A);
    assert.equal(avatarForDisplay('u2', URL_A, storage), URL_A);
  });

  it('foto nova ou de outra conta: a cópia antiga deixa de valer', () => {
    const storage = memory();
    writeProfileCache('u1', { avatar_url: URL_A }, null, storage);
    writeCachedAvatar('u1', URL_A, DATA, storage);
    writeProfileCache('u1', { avatar_url: 'https://x/b.webp' }, null, storage);
    assert.equal(avatarForDisplay('u1', 'https://x/b.webp', storage), 'https://x/b.webp');
    assert.equal(hasCachedAvatar('u1', URL_A, storage), false);
    writeCachedAvatar('u1', URL_A, DATA, storage);
    assert.equal(hasCachedAvatar('u1', URL_A, storage), false);
    writeCachedAvatar('u1', 'https://x/b.webp', 'javascript:alert(1)', storage);
    assert.equal(hasCachedAvatar('u1', 'https://x/b.webp', storage), false);
    assert.equal(avatarForDisplay('u1', null, storage), null);
  });
});
