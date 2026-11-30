/**
 * Opt-in do resumo semanal por e-mail (profiles.weekly_recap_opt_in, migration 20261150).
 * O envio é feito à segunda-feira pela edge function weekly-recap.
 */
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const canUse = (userId) => Boolean(isSupabaseConfigured() && supabase && userId && userId !== 'guest-local-user');

/** `true` / `false`, ou `null` quando não dá para saber (convidado, offline ou migration por aplicar). */
export async function getWeeklyRecapOptIn(userId) {
  if (!canUse(userId)) return null;
  const { data, error } = await supabase.from('profiles').select('weekly_recap_opt_in').eq('id', userId).maybeSingle();
  if (error || !data) return null;
  return Boolean(data.weekly_recap_opt_in);
}

export async function setWeeklyRecapOptIn(userId, value) {
  if (!canUse(userId)) return { error: 'Inicia sessão para receber o resumo por e-mail.' };
  const { error } = await supabase.from('profiles').update({ weekly_recap_opt_in: Boolean(value) }).eq('id', userId);
  return { error: error ? 'Não foi possível guardar. Tenta de novo.' : null };
}
