/**
 * Passes VIP ativos de um utilizador (lidos com a service role nos webhooks de pagamento).
 * Um passe revogado deixa de contar. Erros (tabela ainda inexistente, rede) devolvem sem acesso VIP.
 */
export async function loadVipGrants(adminSupabase, userId) {
  if (!adminSupabase || !userId) return { pro: false, coach: false };
  try {
    const { data, error } = await adminSupabase
      .from('vip_pass_redemptions')
      .select('pass:vip_access_passes(grants_pro, grants_coach, revoked_at)')
      .eq('user_id', userId);
    if (error || !Array.isArray(data)) return { pro: false, coach: false };
    const active = data.map((r) => r?.pass).filter((p) => p && !p.revoked_at);
    return {
      pro: active.some((p) => p.grants_pro),
      coach: active.some((p) => p.grants_coach)
    };
  } catch {
    return { pro: false, coach: false };
  }
}
