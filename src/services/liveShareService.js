/**
 * Localização ao vivo por segurança (grátis; RPCs da migration 20261222). Um link por corrida, válido 6 h.
 * Nunca lança: em falha a corrida continua normalmente.
 */
import { publicOrigin } from '../platform/native.js';

export const LIVE_SHARE_KEY = 'ab_live_share_v1';
export const LIVE_UPDATE_MS = 30000;

async function client() {
  const { supabase } = await import('../lib/supabase');
  return supabase || null;
}

export function liveShareUrl(token) {
  return `${publicOrigin()}/ao-vivo?t=${encodeURIComponent(token)}`;
}

export function readLiveShare() {
  try {
    const raw = localStorage.getItem(LIVE_SHARE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeLiveShare(value) {
  try {
    if (value) localStorage.setItem(LIVE_SHARE_KEY, JSON.stringify(value));
    else localStorage.removeItem(LIVE_SHARE_KEY);
  } catch {}
}

export async function startLiveShare(name) {
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('start_live_share', { p_name: name || null });
    if (error || !data) return { error: error?.message || 'Não foi possível criar o link.' };
    const share = { token: data, startedAt: Date.now() };
    writeLiveShare(share);
    return { share, url: liveShareUrl(data) };
  } catch (err) {
    return { error: err?.message || 'Não foi possível criar o link.' };
  }
}

export async function updateLiveShare(token, { lat, lng, km = null, elapsed = null }) {
  try {
    const sb = await client();
    await sb.rpc('update_live_share', { p_token: token, p_lat: lat, p_lng: lng, p_km: km, p_elapsed: elapsed });
  } catch {}
}

export async function stopLiveShare() {
  const share = readLiveShare();
  writeLiveShare(null);
  if (!share?.token) return;
  try {
    const sb = await client();
    await sb.rpc('stop_live_share', { p_token: share.token });
  } catch {}
}

export async function fetchLiveShare(token) {
  const sb = await client();
  const { data, error } = await sb.rpc('get_live_share', { p_token: token });
  if (error) throw error;
  return Array.isArray(data) ? data[0] || null : null;
}
