import test from 'node:test';
import assert from 'node:assert/strict';
import { errorGroupKey, groupClientErrors } from './clientErrorGroups.js';

test('números, ids e hashes de chunk não separam o mesmo erro', () => {
  assert.equal(
    errorGroupKey('[restart] App fechou sozinha (aberta há 12 s)'),
    errorGroupKey('[restart] App fechou sozinha (aberta há 340 s)')
  );
  assert.equal(
    errorGroupKey('Failed to fetch /assets/App-AbC123_x.js'),
    errorGroupKey('Failed to fetch /assets/App-Zz99Yy88.js')
  );
  assert.notEqual(errorGroupKey('[window] a is undefined'), errorGroupKey('[window] b is undefined'));
});

test('agrupa, conta pessoas distintas e ordena pelo mais recente', () => {
  const rows = [
    { message: '[window] x (1)', user_id: 'u1', platform: 'ios', app_version: 'aaa1111', created_at: '2026-12-09T10:00:00Z' },
    { message: '[window] x (2)', user_id: 'u1', platform: 'ios', app_version: 'bbb2222', created_at: '2026-12-09T11:00:00Z' },
    { message: '[window] x (3)', user_id: 'u2', platform: 'web', app_version: 'bbb2222', created_at: '2026-12-09T09:00:00Z' },
    { message: '[promise] y', user_id: null, platform: 'web', created_at: '2026-12-09T12:00:00Z' },
    { message: '', created_at: '2026-12-09T12:00:00Z' }
  ];
  const groups = groupClientErrors(rows);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].message, '[promise] y');
  const x = groups[1];
  assert.equal(x.count, 3);
  assert.equal(x.users, 2);
  assert.deepEqual(x.platforms, ['ios', 'web']);
  assert.deepEqual(x.versions, ['aaa1111', 'bbb2222']);
  assert.equal(x.message, '[window] x (2)');
  assert.equal(x.firstAt, Date.parse('2026-12-09T09:00:00Z'));
});
