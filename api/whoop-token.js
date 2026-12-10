/**
 * Vercel Serverless Function: Troca segura do código OAuth pelo token de acesso da WHOOP.
 * Mantém o Client Secret protegido no lado do servidor.
 * Também lê a biometria (a API da WHOOP não tem CORS) e devolve o retorno do OAuth à app iOS.
 * Tudo na mesma função para não aumentar o número de funções na Vercel.
 */

import { requireSupabaseUser } from './_auth.js';

import { applyCors } from './_cors.js';
import { fetchWithTimeout } from './_fetch.js';
import { loadServerRefreshToken } from './_wearableRefresh.js';
const ALLOWED_REDIRECT_URI_PATTERNS = [
  /^https:\/\/(www\.)?abfitness\.app\/auth\/callback\/wearable$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/auth\/callback\/wearable$/
];

function isAllowedRedirectUri(uri) {
  return typeof uri === 'string' && ALLOWED_REDIRECT_URI_PATTERNS.some((re) => re.test(uri));
}

const NATIVE_CALLBACK_URL = 'app.abfitness://wearable-callback';
const WHOOP_API_BASE = 'https://api.prod.whoop.com/developer/v2';

/** GET /auth/callback/wearable?state=ios-... (redirect no vercel.json): fecha a folha segura e volta à app. */
function redirectToNativeApp(req, res) {
  const params = new URLSearchParams();
  for (const key of ['code', 'state', 'error']) {
    const value = req.query?.[key];
    if (typeof value === 'string' && value.length <= 1024) params.set(key, value);
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Location', `${NATIVE_CALLBACK_URL}?${params.toString()}`);
  return res.status(302).end();
}

async function sendBiometrics(accessToken, res) {
  if (typeof accessToken !== 'string' || !accessToken.trim() || accessToken.length > 4096) {
    return res.status(400).json({ error: 'Token de acesso inválido' });
  }
  const read = (path) =>
    fetchWithTimeout(`${WHOOP_API_BASE}${path}`, { headers: { Authorization: `Bearer ${accessToken.trim()}` } })
      .then(async (r) => ({ status: r.status, data: r.ok ? await r.json() : null }))
      .catch(() => ({ status: 502, data: null }));
  const [recovery, cycle, sleep] = await Promise.all([
    read('/recovery?limit=1'),
    read('/cycle?limit=1'),
    read('/activity/sleep?limit=5')
  ]);
  if (!recovery.data && !cycle.data && !sleep.data) {
    console.error('Erro na API Whoop v2:', recovery.status, cycle.status, sleep.status);
    return res.status(502).json({ error: 'Falha ao ler dados da WHOOP' });
  }
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ recovery: recovery.data, cycle: cycle.data, sleep: sleep.data });
}

export default async function handler(req, res) {
  // CORS preflight
  if (applyCors(req, res, 'POST, OPTIONS')) return;

  if (req.method === 'GET' && String(req.query?.state || '').startsWith('ios-')) return redirectToNativeApp(req, res);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const { user, error: authError } = await requireSupabaseUser(req);
  if (authError || !user) {
    return res.status(401).json({ error: authError || 'Autenticação necessária' });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  } catch {
    return res.status(400).json({ error: 'Corpo JSON inválido' });
  }
  if (body.action === 'biometrics') return sendBiometrics(body.accessToken, res);

  const { code, refreshToken: clientRefreshFlag, refresh, grantType, redirectUri } = body;

  const isRefresh = refresh === true || grantType === 'refresh_token' || (typeof clientRefreshFlag === 'string' && clientRefreshFlag.trim().length > 0);
  const hasValidCode = !isRefresh && typeof code === 'string' && code.trim().length > 0 && code.length <= 1024;

  if (!hasValidCode && !isRefresh) {
    return res.status(400).json({ error: 'Código de autorização ou pedido de renovação inválido' });
  }

  if (redirectUri !== undefined && redirectUri !== null && !isAllowedRedirectUri(redirectUri)) {
    return res.status(400).json({ error: 'redirect_uri inválido' });
  }

  let serverRefreshToken = null;
  if (isRefresh) {
    const loaded = await loadServerRefreshToken(req, user.id, 'whoop');
    if (loaded.error || !loaded.refreshToken) {
      return res.status(loaded.status).json({ error: loaded.error });
    }
    serverRefreshToken = loaded.refreshToken;
  }

  const clientId = process.env.VITE_WHOOP_CLIENT_ID;
  const clientSecret = process.env.WHOOP_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.error('WHOOP_CLIENT_SECRET ou VITE_WHOOP_CLIENT_ID em falta nas variáveis de ambiente do servidor.');
    return res.status(500).json({ error: 'Configuração do servidor incompleta' });
  }

  try {
    const tokenUrl = 'https://api.prod.whoop.com/oauth/oauth2/token';
    const params = new URLSearchParams(
      isRefresh
        ? {
            grant_type: 'refresh_token',
            refresh_token: serverRefreshToken,
            client_id: clientId,
            client_secret: clientSecret,
            scope: 'offline read:recovery read:cycles read:workout read:sleep read:profile'
          }
        : {
            grant_type: 'authorization_code',
            code: code.trim(),
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri || 'https://www.abfitness.app/auth/callback/wearable'
          }
    );

    const response = await fetchWithTimeout(tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error('Erro na API Whoop Token:', response.status);
      return res.status(response.status).json({ error: 'Falha ao validar credenciais na WHOOP' });
    }

    return res.status(200).json(data);
  } catch (err) {
    console.error('Exceção ao trocar token Whoop:', err);
    return res.status(500).json({ error: 'Erro interno ao processar autenticação com a WHOOP' });
  }
}

