/**
 * Serviço de Integração com a API Oficial da WHOOP (v2).
 * Suporta OAuth 2.0 PKCE e modo Simulador de Atleta para demonstrações.
 */

import { cleanClientId } from './clientId.js';
import { localDateKey } from '../../utils/dateKey.js';
import { buildWearableTokenHeaders } from './wearableAuthHeader.js';

import { apiUrl } from '../../platform/native.js';
const WHOOP_AUTH_URL = 'https://api.prod.whoop.com/oauth/oauth2/auth';

const SCOPES = [
  'offline',
  'read:recovery',
  'read:cycles',
  'read:workout',
  'read:sleep',
  'read:profile'
].join(' ');

/**
 * Obtém o Client ID configurado nas variáveis de ambiente.
 */
export function getWhoopClientId() {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_WHOOP_CLIENT_ID) {
    return cleanClientId(import.meta.env.VITE_WHOOP_CLIENT_ID) || null;
  }
  return null;
}

/**
 * Gera o link de autenticação OAuth 2.0 da Whoop.
 * `native`: o prefixo "ios-" no state diz ao site (vercel.json) para devolver o retorno à app.
 */
export function buildWhoopAuthUrl(redirectUri, { native = false } = {}) {
  const clientId = getWhoopClientId();
  if (!clientId) return null;

  const random = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
  const state = native ? `ios-${random}` : random;
  if (typeof window !== 'undefined') {
    sessionStorage.setItem('whoop_oauth_state', state);
  }

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: SCOPES,
    state
  });

  return `${WHOOP_AUTH_URL}?${params.toString()}`;
}

/**
 * Código de autorização do URL de retorno na app iOS. Devolve null se o utilizador recusou na WHOOP;
 * lança se o state não for o do pedido.
 */
export function readWhoopNativeCallback(callbackUrl, expectedState) {
  const params = new URL(callbackUrl).searchParams;
  if (!expectedState || params.get('state') !== expectedState) throw new Error('Estado OAuth da WHOOP inválido');
  if (params.get('error') === 'access_denied') return null;
  const code = params.get('code');
  if (!code) throw new Error('A WHOOP não devolveu o código de autorização');
  return code;
}

/**
 * Troca o código de autorização pelo token de acesso.
 */
export async function exchangeWhoopCodeForToken(code, redirectUri) {
  const headers = await buildWearableTokenHeaders();
  const res = await fetch(apiUrl('/api/whoop-token'), {
    method: 'POST',
    headers,
    body: JSON.stringify({ code, redirectUri })
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error_description || errData.error || `Falha ao obter token da Whoop (${res.status})`);
  }

  return res.json();
}

/**
 * Renova o access_token da WHOOP usando o refresh_token.
 */
export async function refreshWhoopToken(_refreshToken) {
  const headers = await buildWearableTokenHeaders();
  const res = await fetch(apiUrl('/api/whoop-token'), {
    method: 'POST',
    headers,
    body: JSON.stringify({ refresh: true })
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Falha ao renovar token da WHOOP (${res.status})`);
  }

  return res.json();
}

/**
 * Converte as respostas v2 da WHOOP (recuperação, ciclo e sono) na biometria da app (lógica pura).
 */
export function mapWhoopBiometrics({ recovery = null, cycle = null, sleep = null } = {}) {
  const rec = recovery?.records?.[0]?.score;
  const cyc = cycle?.records?.[0]?.score;
  // As sestas vêm na mesma lista: interessa a última noite
  const night = sleep?.records?.find((s) => !s.nap && s.score)?.score;
  const stages = night?.stage_summary;
  const asleepMs = stages
    ? (stages.total_light_sleep_time_milli || 0) +
      (stages.total_slow_wave_sleep_time_milli || 0) +
      (stages.total_rem_sleep_time_milli || 0)
    : null;

  return {
    is_stale: rec?.recovery_score == null,
    recovery_score: rec?.recovery_score != null ? Math.round(rec.recovery_score) : null,
    hrv_ms: rec?.hrv_rmssd_milli != null ? Number(rec.hrv_rmssd_milli.toFixed(1)) : null,
    resting_hr_bpm: rec?.resting_heart_rate != null ? Math.round(rec.resting_heart_rate) : null,
    sleep_score: night?.sleep_performance_percentage != null ? Math.round(night.sleep_performance_percentage) : null,
    sleep_duration_seconds: asleepMs != null ? Math.round(asleepMs / 1000) : null,
    day_strain: cyc?.strain != null ? Number(cyc.strain.toFixed(1)) : null,
    calories_burned: cyc?.kilojoule != null ? Math.round(cyc.kilojoule * 0.239) : null,
    raw_data: { recovery, cycle, sleep }
  };
}

/**
 * Consulta a biometria mais recente da Whoop. Passa pelo nosso servidor: a API da WHOOP não envia
 * cabeçalhos CORS, por isso o browser e a webview bloqueiam a leitura direta.
 */
export async function fetchLiveWhoopBiometrics(accessToken) {
  if (!accessToken) throw new Error('Token de acesso Whoop ausente');

  const headers = await buildWearableTokenHeaders();
  const res = await fetch(apiUrl('/api/whoop-token'), {
    method: 'POST',
    headers,
    body: JSON.stringify({ action: 'biometrics', accessToken })
  });
  if (!res.ok) throw new Error(`Falha ao ler dados da WHOOP (${res.status})`);
  return mapWhoopBiometrics(await res.json());
}

/**
 * Gera métricas biométricas simuladas de alta fidelidade para testes e preview.
 * Modela um atleta de alto rendimento descansado.
 */
export function generateSimulatedWhoopData(dateIso = localDateKey()) {
  // Determinístico baseado no dia para manter consistência nas visualizações
  const seed = dateIso.split('-').reduce((acc, part) => acc + Number(part), 0);
  const recoveryScore = 82 + (seed % 15); // Entre 82% e 96% (Verde atlético)
  const hrv = 70 + (seed % 18) + 0.4;
  const restingHr = 48 + (seed % 6);
  const strain = 11.5 + ((seed % 40) / 10);
  const sleepSecs = (7 * 3600) + ((35 + (seed % 45)) * 60);

  return {
    provider: 'whoop',
    date: dateIso,
    recovery_score: Math.min(100, recoveryScore),
    hrv_ms: Number(hrv.toFixed(1)),
    resting_hr_bpm: restingHr,
    sleep_score: Math.min(100, recoveryScore + 2),
    sleep_duration_seconds: sleepSecs,
    day_strain: Number(strain.toFixed(1)),
    calories_burned: 2350 + (seed % 400),
    is_simulated: true,
    last_synced_at: new Date().toISOString()
  };
}

