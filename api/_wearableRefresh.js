import { createClient } from '@supabase/supabase-js';
import { fetchWithTimeout } from './_fetch.js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

/**
 * Lê o refresh_token guardado em `wearable_connections` no servidor usando o JWT do próprio utilizador.
 */
export async function loadServerRefreshToken(req, userId, provider) {
  const token = (req.headers?.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return { refreshToken: null, status: 500, error: 'Configuração do servidor incompleta' };
  }
  const authedSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` }, fetch: fetchWithTimeout },
    auth: { persistSession: false }
  });
  const { data, error } = await authedSupabase
    .from('wearable_connections')
    .select('refresh_token')
    .eq('user_id', userId)
    .eq('provider', provider)
    .maybeSingle();

  if (error) {
    return { refreshToken: null, status: 500, error: 'Não foi possível ler a ligação do dispositivo.' };
  }
  const rt = typeof data?.refresh_token === 'string' ? data.refresh_token.trim() : '';
  if (!rt) {
    return { refreshToken: null, status: 400, error: `Ligação ${provider} sem refresh token guardado.` };
  }
  return { refreshToken: rt, status: 200, error: null };
}
