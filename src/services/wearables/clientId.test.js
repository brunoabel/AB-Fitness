import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cleanClientId } from './clientId.js';

describe('cleanClientId', () => {
  it('trata valores de exemplo como não configurados', () => {
    for (const v of ['your_strava_client_id', 'YOUR-FITBIT-ID', 'garmin_client_id', 'placeholder', 'changeme', '<client>', 'xxx']) {
      assert.equal(cleanClientId(v), '', v);
    }
  });

  it('trata vazio e tipos inválidos como não configurados', () => {
    assert.equal(cleanClientId(''), '');
    assert.equal(cleanClientId('   '), '');
    assert.equal(cleanClientId(undefined), '');
    assert.equal(cleanClientId(null), '');
    assert.equal(cleanClientId(12345), '');
  });

  it('mantém IDs reais (numérico da Strava, curto da Fitbit, UUID da WHOOP/Garmin)', () => {
    assert.equal(cleanClientId('123456'), '123456');
    assert.equal(cleanClientId('23QXYZ'), '23QXYZ');
    assert.equal(cleanClientId(' 0f8fad5b-d9cb-469f-a165-70867728950e '), '0f8fad5b-d9cb-469f-a165-70867728950e');
  });
});
