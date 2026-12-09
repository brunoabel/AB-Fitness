/**
 * Leitura de public.client_errors para o painel de admin (RLS: só admin e ceo leem; migration 20261211).
 */
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const MAX_ROWS = 1000;

export async function listRecentClientErrors({ hours = 24 } = {}) {
  if (!isSupabaseConfigured() || !supabase) return { data: [], error: 'Supabase não configurado.' };
  const since = new Date(Date.now() - hours * 3600000).toISOString();
  const { data, error } = await supabase
    .from('client_errors')
    .select('id, user_id, message, stack, url, platform, app_version, created_at')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(MAX_ROWS);
  return { data: Array.isArray(data) ? data : [], error: error?.message || '', capped: (data?.length || 0) >= MAX_ROWS };
}
