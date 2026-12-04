import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { apiUrl, isNativeApp, canSellOnWeb, nativeSpeak, nativeStopSpeech } from './native.js';
import { internalPathForLink, externalUrlForInternalLink } from './nativeBoot.js';
import { buildHydrationDailySlots, HYDRATION_NOTIFICATION_MAX_SLOTS } from './nativeNotifications.js';
import {
  buildRestLiveActivityPayload,
  syncRestLiveActivity,
  endRestLiveActivity,
  onRestAction,
  buildStreakLiveActivityPayload,
  syncStreakLiveActivity,
  endStreakLiveActivity
} from './nativeLiveActivity.js';
import {
  isNativeBackgroundLocationAvailable,
  normalizeNativeLocation,
  mapNativeLocationError,
  getNativeBufferedLocations,
  clearNativeLocationBuffer
} from './nativeLocation.js';
import { isAppleHealthPlatform, getAppleHealthCoachConsent } from '../services/wearables/appleHealthService.js';
import { isSpeechSupported } from '../utils/speech.js';
import { isAllowedOrigin } from '../../api/_cors.js';

describe('ponte de plataforma', () => {
  it('na web mantém caminhos relativos e vende pela web', () => {
    assert.equal(isNativeApp(), false);
    assert.equal(apiUrl('/api/stripe-prices'), '/api/stripe-prices');
    assert.equal(canSellOnWeb(), true);
  });

  it('voz nativa: devolve false fora da app nativa e isSpeechSupported não falha em Node', () => {
    assert.equal(nativeSpeak('Olá atleta'), false);
    assert.equal(nativeStopSpeech(), false);
    assert.equal(isSpeechSupported(), false);
  });

  it('slots de hidratação: respeita janela, intervalos e limite máximo do iOS', () => {
    assert.deepEqual(buildHydrationDailySlots({ enabled: false }), []);
    assert.deepEqual(
      buildHydrationDailySlots({ enabled: true, startHour: 8, endHour: 21, intervalMinutes: 120 }),
      [
        { hour: 8, minute: 0 },
        { hour: 10, minute: 0 },
        { hour: 12, minute: 0 },
        { hour: 14, minute: 0 },
        { hour: 16, minute: 0 },
        { hour: 18, minute: 0 },
        { hour: 20, minute: 0 }
      ]
    );
    assert.deepEqual(
      buildHydrationDailySlots({ enabled: true, startHour: 8, endHour: 12, intervalMinutes: 90 }),
      [
        { hour: 8, minute: 0 },
        { hour: 9, minute: 30 },
        { hour: 11, minute: 0 }
      ]
    );
    assert.equal(
      buildHydrationDailySlots({ enabled: true, startHour: 0, endHour: 24, intervalMinutes: 30 }).length,
      HYDRATION_NOTIFICATION_MAX_SLOTS
    );
  });

  it('Live Activity do descanso: monta payload ativo/pausa e devolve false fora da app nativa', () => {
    const active = buildRestLiveActivityPayload({
      endAt: 1700000090000.4,
      totalSeconds: 90,
      exerciseName: '  Remada Apoiada  ',
      nextSetInfo: 'Série 1 de 3 · 22 kg × 10',
      nextSetShort: 'série 1'
    });
    assert.deepEqual(active, {
      endAt: 1700000090000,
      totalSeconds: 90,
      exerciseName: 'Remada Apoiada',
      nextSetInfo: 'Série 1 de 3 · 22 kg × 10',
      nextSetShort: 'série 1'
    });

    const paused = buildRestLiveActivityPayload({
      totalSeconds: 60,
      pausedRemainingSeconds: 75,
      exerciseName: 'A'.repeat(80),
      nextSetInfo: 'B'.repeat(100),
      nextSetShort: 'C'.repeat(50)
    });
    assert.equal(paused.totalSeconds, 75);
    assert.equal(paused.pausedRemainingSeconds, 75);
    assert.equal(paused.exerciseName.length, 60);
    assert.equal(paused.nextSetInfo.length, 80);
    assert.equal(paused.nextSetShort.length, 32);

    assert.equal(buildRestLiveActivityPayload({}), null);
    assert.equal(syncRestLiveActivity({ endAt: Date.now() + 30000, totalSeconds: 30 }), false);
    assert.equal(endRestLiveActivity({ immediate: true }), false);
    const unsubscribe = onRestAction(() => {});
    assert.equal(typeof unsubscribe, 'function');
    unsubscribe();

    assert.deepEqual(
      buildStreakLiveActivityPayload({ midnightAt: 1700006400000.6, streakDays: 12 }),
      { midnightAt: 1700006400001, streakDays: 12 }
    );
    assert.equal(buildStreakLiveActivityPayload({ midnightAt: 1700006400000, streakDays: 0 }), null);
    assert.equal(syncStreakLiveActivity({ midnightAt: Date.now() + 60000, streakDays: 5 }), false);
    assert.equal(endStreakLiveActivity({ immediate: true }), false);
  });

  it('GPS em segundo plano e Apple Health: normalização e no-op seguro fora do iOS', () => {
    assert.equal(isNativeBackgroundLocationAvailable(), false);
    assert.equal(isAppleHealthPlatform(), false);
    assert.equal(getAppleHealthCoachConsent().granted, false);

    assert.equal(normalizeNativeLocation(null), null);
    assert.equal(normalizeNativeLocation({ latitude: 'abc', longitude: -9.1 }), null);

    const norm = normalizeNativeLocation({
      latitude: 38.7223,
      longitude: -9.1393,
      accuracy: 4.5,
      altitude: 32,
      speed: 3.4,
      timestamp: 1700000000000
    });
    assert.deepEqual(norm, {
      coords: {
        latitude: 38.7223,
        longitude: -9.1393,
        accuracy: 4.5,
        altitude: 32,
        speed: 3.4
      },
      timestamp: 1700000000000
    });

    assert.deepEqual(mapNativeLocationError({ code: 1, message: 'Negado' }), { code: 1, message: 'Negado' });
    assert.equal(mapNativeLocationError({ code: 99 }).code, 2);
  });

  it('Universal Links: só aceita o domínio público e mantém caminho, query e hash', () => {
    assert.equal(internalPathForLink('https://www.abfitness.app/auth/callback/wearable?code=abc&state=x'), '/auth/callback/wearable?code=abc&state=x');
    assert.equal(internalPathForLink('https://abfitness.app/?u=bruno'), '/?u=bruno');
    assert.equal(internalPathForLink('https://www.abfitness.app/#access_token=t&type=recovery'), '/#access_token=t&type=recovery');
    assert.equal(internalPathForLink('https://evil.example/auth/callback/wearable?code=abc'), null);
    assert.equal(internalPathForLink('http://www.abfitness.app/'), null);
    assert.equal(internalPathForLink('lixo'), null);
  });

  it('links internos na app: páginas legais e novas janelas abrem o domínio público no Safari', () => {
    const app = 'capacitor://localhost';
    assert.equal(externalUrlForInternalLink('/termos', app), 'https://www.abfitness.app/termos');
    assert.equal(externalUrlForInternalLink('/privacidade/', app), 'https://www.abfitness.app/privacidade');
    assert.equal(externalUrlForInternalLink('/aviso-medico#ia', app), 'https://www.abfitness.app/aviso-medico#ia');
    assert.equal(externalUrlForInternalLink('/suporte', app), 'https://www.abfitness.app/suporte');
    assert.equal(externalUrlForInternalLink('/', app), null);
    assert.equal(externalUrlForInternalLink('/?u=bruno', app, { newWindow: true }), 'https://www.abfitness.app/?u=bruno');
    assert.equal(externalUrlForInternalLink('https://api.whatsapp.com/send?text=x', app, { newWindow: true }), null);
    assert.equal(externalUrlForInternalLink('capacitor://localhost/termos', app), 'https://www.abfitness.app/termos');
  });

  it('CORS aceita o site, previews, localhost e a app nativa', () => {
    for (const o of ['https://www.abfitness.app', 'https://abfitness.app', 'https://bafitness-git-x-brunoabels-projects.vercel.app', 'http://localhost:5173', 'capacitor://localhost', 'http://localhost']) {
      assert.equal(isAllowedOrigin(o), true, o);
    }
    for (const o of ['https://evil.example', 'capacitor://evil', 'https://abfitness.app.evil.com', 'https://evil.vercel.app', 'https://bafitness-x-outra-equipa.vercel.app', undefined]) {
      assert.equal(isAllowedOrigin(o), false, String(o));
    }
  });

  it('buffer de GPS nativo: na web devolve lista vazia e limpar não falha', async () => {
    assert.deepEqual(await getNativeBufferedLocations(0), []);
    await clearNativeLocationBuffer();
  });
});
