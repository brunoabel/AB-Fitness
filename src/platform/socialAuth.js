import { registerPlugin } from '@capacitor/core';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../lib/supabase';
import { isNativeApp } from './native.js';
import { parseAuthCallback, randomNonce, sha256Hex } from '../utils/authCallback.js';

/** Esquema da app (bundle id): o Supabase devolve o Google para aqui na app iOS. */
export const NATIVE_CALLBACK_SCHEME = 'app.abfitness';
export const NATIVE_REDIRECT_URL = `${NATIVE_CALLBACK_SCHEME}://login-callback`;

let plugin = null;
const socialPlugin = () => plugin || (plugin = registerPlugin('SocialAuth'));

let providersPromise = null;
/**
 * Que fornecedores estão ligados no Supabase (GET /auth/v1/settings, público).
 * Os botões só aparecem quando o fornecedor está configurado, para nunca mostrar um botão que falha.
 * A Apple só na app iOS: no site precisaria de um Services ID à parte.
 */
export function enabledSocialProviders() {
  if (!providersPromise) {
    providersPromise = fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => ({ apple: Boolean(d?.external?.apple) && isNativeApp(), google: Boolean(d?.external?.google) }))
      .catch(() => {
        providersPromise = null;
        return { apple: false, google: false };
      });
  }
  return providersPromise;
}

export const isAuthCanceled = (err) => err?.code === 'CANCELED';

/** Folha nativa da Apple: devolve o token, o nonce original e o nome (a Apple só o envia na primeira vez). */
export async function appleCredential() {
  const nonce = randomNonce();
  const hashed = await sha256Hex(nonce);
  const res = await socialPlugin().signInWithApple({ nonce: hashed });
  const fullName = [res?.givenName, res?.familyName].filter(Boolean).join(' ').trim();
  return { token: res?.identityToken || '', nonce, fullName };
}

/** Conta criada com a Apple (identidade apple ligada ao utilizador). */
export function usesAppleSignIn(user) {
  const providers = user?.app_metadata?.providers || [user?.app_metadata?.provider];
  return providers.includes('apple');
}

/** Pede à Apple um código novo para o servidor revogar a autorização ao apagar a conta. */
export async function appleAuthorizationCode() {
  const res = await socialPlugin().signInWithApple({});
  return res?.authorizationCode || '';
}

/** Abre um URL de OAuth na folha segura do iOS e devolve o URL de retorno tal como chegou. */
export async function nativeWebAuthUrl(url) {
  const res = await socialPlugin().startWebAuth({ url, callbackScheme: NATIVE_CALLBACK_SCHEME });
  return res?.url || '';
}

/** Abre o URL do Supabase na folha segura do iOS e devolve o que vier no retorno. */
export async function nativeWebAuth(url) {
  return parseAuthCallback(await nativeWebAuthUrl(url));
}
