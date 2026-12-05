/** Desafios privados entre amigos (RPCs da migration 20261223). Criar é PRO; entrar com o código é grátis. */
async function client() {
  const { supabase } = await import('../lib/supabase');
  return supabase || null;
}

export async function listPrivateChallenges() {
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('get_my_private_challenges');
    return error ? [] : Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createPrivateChallenge({ title, metric, days }) {
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('create_private_challenge', { p_title: title, p_metric: metric, p_days: days });
    if (error) return { error: error.hint === 'pro_required' ? 'pro_required' : error.message };
    return { data };
  } catch (err) {
    return { error: err?.message || 'Não foi possível criar o desafio.' };
  }
}

export async function joinPrivateChallenge(code) {
  try {
    const sb = await client();
    const { data, error } = await sb.rpc('join_private_challenge', { p_code: code });
    return error ? { error: error.message } : { data };
  } catch (err) {
    return { error: err?.message || 'Não foi possível entrar no desafio.' };
  }
}
