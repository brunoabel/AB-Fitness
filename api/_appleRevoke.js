/**
 * Revogação do Sign in with Apple ao apagar a conta (exigência da Apple para apps com eliminação de conta).
 * A app pede um authorizationCode novo à Apple no momento de apagar; aqui troca-se por um token e revoga-se.
 * Variáveis no Vercel: APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (conteúdo do .p8), APPLE_CLIENT_ID (bundle id).
 */
import { createPrivateKey, sign } from 'node:crypto';

const APPLE = 'https://appleid.apple.com';
const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

/** client_secret da Apple: JWT ES256 assinado com a chave .p8 (válido 5 minutos). */
export function appleClientSecret({ teamId, keyId, clientId, privateKey, now = Math.floor(Date.now() / 1000) }) {
  const header = b64url(JSON.stringify({ alg: 'ES256', kid: keyId, typ: 'JWT' }));
  const payload = b64url(JSON.stringify({ iss: teamId, iat: now, exp: now + 300, aud: APPLE, sub: clientId }));
  const key = createPrivateKey(String(privateKey).replace(/\\n/g, '\n'));
  const sig = sign('sha256', Buffer.from(`${header}.${payload}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${header}.${payload}.${b64url(sig)}`;
}

export function appleRevokeConfig(env = process.env) {
  const cfg = {
    teamId: env.APPLE_TEAM_ID,
    keyId: env.APPLE_KEY_ID,
    clientId: env.APPLE_CLIENT_ID || 'app.abfitness',
    privateKey: env.APPLE_PRIVATE_KEY
  };
  return cfg.teamId && cfg.keyId && cfg.privateKey ? cfg : null;
}

/** Troca o código por um token e revoga-o. Devolve { ok, reason }. Nunca lança. */
export async function revokeAppleAuthorization(code, cfg, fetchImpl = fetch) {
  if (!code) return { ok: false, reason: 'sem_codigo' };
  if (!cfg) return { ok: false, reason: 'sem_configuracao' };
  try {
    const clientSecret = appleClientSecret(cfg);
    const form = (o) => new URLSearchParams(o).toString();
    const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
    const tokenRes = await fetchImpl(`${APPLE}/auth/token`, {
      method: 'POST',
      headers,
      body: form({ client_id: cfg.clientId, client_secret: clientSecret, code, grant_type: 'authorization_code' })
    });
    const tokens = await tokenRes.json().catch(() => ({}));
    const token = tokens.refresh_token || tokens.access_token;
    if (!tokenRes.ok || !token) return { ok: false, reason: `troca_${tokens.error || tokenRes.status}` };
    const revokeRes = await fetchImpl(`${APPLE}/auth/revoke`, {
      method: 'POST',
      headers,
      body: form({
        client_id: cfg.clientId,
        client_secret: clientSecret,
        token,
        token_type_hint: tokens.refresh_token ? 'refresh_token' : 'access_token'
      })
    });
    return revokeRes.ok ? { ok: true } : { ok: false, reason: `revogar_${revokeRes.status}` };
  } catch (err) {
    return { ok: false, reason: err?.message || 'erro' };
  }
}
