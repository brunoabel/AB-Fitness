/**
 * Lê o URL de retorno do Supabase depois de entrar com o Google (ou outro OAuth).
 * Fluxo implícito: tokens no fragmento (#access_token=...). PKCE: ?code=... Erros: error_description.
 */
export function parseAuthCallback(url) {
  const out = { accessToken: '', refreshToken: '', code: '', error: '' };
  if (typeof url !== 'string' || !url) return out;
  const hashIdx = url.indexOf('#');
  const qIdx = url.indexOf('?');
  const query = qIdx >= 0 ? url.slice(qIdx + 1, hashIdx > qIdx ? hashIdx : undefined) : '';
  const hash = hashIdx >= 0 ? url.slice(hashIdx + 1) : '';
  for (const part of [query, hash]) {
    const p = new URLSearchParams(part);
    out.accessToken ||= p.get('access_token') || '';
    out.refreshToken ||= p.get('refresh_token') || '';
    out.code ||= p.get('code') || '';
    out.error ||= p.get('error_description') || p.get('error') || '';
  }
  return out;
}

/** Nonce aleatório (hex) para o pedido à Apple. */
export function randomNonce(bytes = 32) {
  const arr = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** SHA-256 em hex: a Apple recebe o nonce cifrado e o Supabase o original. */
export async function sha256Hex(text) {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}
