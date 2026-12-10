import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mapWhoopBiometrics, readWhoopNativeCallback } from './whoopService.js';
import handler from '../../../api/whoop-token.js';

const fakeRes = () => ({
  headers: {},
  setHeader(k, v) { this.headers[k] = v; },
  status(c) { this.code = c; return this; },
  json(b) { this.body = b; return this; },
  end() { return this; }
});

describe('WHOOP', () => {
  it('o retorno do OAuth da app iOS volta à app com o código e o state', async () => {
    const res = fakeRes();
    await handler({ method: 'GET', headers: {}, query: { code: 'a b&c', state: 'ios-123', scope: 'x' } }, res);
    assert.equal(res.code, 302);
    assert.ok(res.headers.Location.startsWith('app.abfitness://wearable-callback?'));
    assert.equal(readWhoopNativeCallback(res.headers.Location, 'ios-123'), 'a b&c');
  });

  it('GET sem state da app e leitura sem sessão são recusados', async () => {
    const get = fakeRes();
    await handler({ method: 'GET', headers: {}, query: { state: 'web' } }, get);
    assert.equal(get.code, 405);
    const post = fakeRes();
    await handler({ method: 'POST', headers: {}, body: { action: 'biometrics', accessToken: 'x' } }, post);
    assert.equal(post.code, 401);
  });

  it('valida o state e distingue a recusa do utilizador', () => {
    const base = 'app.abfitness://wearable-callback';
    assert.throws(() => readWhoopNativeCallback(`${base}?code=x&state=ios-outro`, 'ios-1'));
    assert.throws(() => readWhoopNativeCallback(`${base}?state=ios-1`, 'ios-1'));
    assert.equal(readWhoopNativeCallback(`${base}?error=access_denied&state=ios-1`, 'ios-1'), null);
  });

  it('lê as respostas v2 e ignora sestas no sono', () => {
    const bio = mapWhoopBiometrics({
      recovery: { records: [{ score: { recovery_score: 66, hrv_rmssd_milli: 55.26, resting_heart_rate: 51 } }] },
      cycle: { records: [{ score: { strain: 10.25, kilojoule: 1000 } }] },
      sleep: {
        records: [
          { nap: true, score: { sleep_performance_percentage: 10 } },
          {
            nap: false,
            score: {
              sleep_performance_percentage: 88,
              stage_summary: {
                total_light_sleep_time_milli: 3600000,
                total_slow_wave_sleep_time_milli: 3600000,
                total_rem_sleep_time_milli: 3600000
              }
            }
          }
        ]
      }
    });
    assert.equal(bio.recovery_score, 66);
    assert.equal(bio.hrv_ms, 55.3);
    assert.equal(bio.sleep_score, 88);
    assert.equal(bio.sleep_duration_seconds, 10800);
    assert.equal(bio.calories_burned, 239);
    assert.equal(bio.is_stale, false);
    assert.equal(mapWhoopBiometrics({}).is_stale, true);
  });
});
