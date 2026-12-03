import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeVipCode,
  isValidVipCodeFormat,
  buildVipInviteUrl,
  buildVipShareMessage,
  getVipPassStatus,
  isRepeatedSignupResponse,
} from './vipPass.js';

test('normalizeVipCode limpa espacos e caracteres invalidos em maiusculas', () => {
  assert.equal(normalizeVipCode('  ab-7k9p-q2m4  '), 'AB-7K9P-Q2M4');
  assert.equal(normalizeVipCode('ab$12!@#cd'), 'AB12CD');
  assert.equal(normalizeVipCode(null), '');
  assert.equal(normalizeVipCode('A'.repeat(40)).length, 32);
});

test('isValidVipCodeFormat aceita 4..32 caracteres alfanumericos com hifen', () => {
  assert.equal(isValidVipCodeFormat('AB-7K9P-Q2M4'), true);
  assert.equal(isValidVipCodeFormat('vip1'), true);
  assert.equal(isValidVipCodeFormat('abc'), false);
  assert.equal(isValidVipCodeFormat(''), false);
});

test('buildVipInviteUrl gera link magico com query ?vip=', () => {
  assert.equal(
    buildVipInviteUrl(' ab-1234-5678 ', 'https://www.abfitness.app/'),
    'https://www.abfitness.app/?vip=AB-1234-5678',
  );
  assert.equal(
    buildVipInviteUrl('', 'https://www.abfitness.app/'),
    'https://www.abfitness.app',
  );
});

test('buildVipShareMessage gera convite claro para atleta e trainer sem emojis nem travessoes', () => {
  const proMsg = buildVipShareMessage({ code: 'ab-pro1-test', grantsCoach: false, label: 'Amigos' });
  assert.match(proMsg, /Atleta PRO/);
  assert.match(proMsg, /\(Amigos\)/);
  assert.match(proMsg, /\?vip=AB-PRO1-TEST/);
  assert.equal(proMsg.includes('—'), false);

  const coachMsg = buildVipShareMessage({ code: 'pt-beta', grantsCoach: true });
  assert.match(coachMsg, /Personal Trainer PRO/);
});

test('getVipPassStatus distingue active, exhausted, expired e revoked', () => {
  const now = Date.parse('2026-12-03T18:00:00Z');
  assert.equal(
    getVipPassStatus({ uses_count: 0, max_uses: 3, revoked_at: null, expires_at: null }, now),
    'active',
  );
  assert.equal(
    getVipPassStatus({ uses_count: 3, max_uses: 3, revoked_at: null, expires_at: null }, now),
    'exhausted',
  );
  assert.equal(
    getVipPassStatus({ uses_count: 0, max_uses: 3, revoked_at: null, expires_at: '2026-12-01T00:00:00Z' }, now),
    'expired',
  );
  assert.equal(
    getVipPassStatus({ uses_count: 0, max_uses: 3, revoked_at: '2026-12-02T00:00:00Z', expires_at: null }, now),
    'revoked',
  );
});

test('isRepeatedSignupResponse deteta conta existente mascarada pelo Supabase', () => {
  assert.equal(
    isRepeatedSignupResponse({ session: null, user: { id: 'u-1', identities: [] } }),
    true,
  );
  assert.equal(
    isRepeatedSignupResponse({ session: null, user: { id: 'u-2', identities: [{ id: 'id-1' }] } }),
    false,
  );
  assert.equal(
    isRepeatedSignupResponse({ session: { access_token: 'tok' }, user: { id: 'u-3', identities: [] } }),
    false,
  );
  assert.equal(isRepeatedSignupResponse(null), false);
});
