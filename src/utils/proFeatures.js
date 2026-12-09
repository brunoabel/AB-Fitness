/**
 * Mapa único do que é PRO e dos limites do plano gratuito (docs/PRO_EXPERIENCE_V1.md, secção 1.2).
 * Regra: o grátis regista, cria hábito e partilha; o PRO decide, ajusta e prevê.
 * Nada aqui apaga dados: os limites travam criar ou ver mais, nunca o que já existe.
 */

/** Funcionalidades PRO (PRO ativo ou teste ativo). Cada chave tem de ser verificada em algum sítio. */
export const PRO_FEATURES = Object.freeze([
  // Plano que se ajusta a ti
  'mesocycles',
  'today_adjusted',
  'return_to_training',
  'plateau_detection',
  'interference_guard',
  'extra_workouts_unlimited',
  'plan_regenerate',
  'custom_workouts_unlimited',
  'lifting_voice',
  // Evolução completa
  'strength_history_full',
  'forecasts',
  'body_compare',
  'weekly_report_full',
  'block_report',
  // Corrida com plano
  'race_plans_long',
  'structured_voice',
  'pace_recalibration',
  // Recuperação de atleta
  'readiness_baseline',
  'habit_insights',
  'acwr_detail',
  'recovery_forecast',
  // Estatuto e Clube
  'card_themes_pro',
  'animated_card',
  'private_challenges',
  'streak_shield',
  'daily_reminders',
  'coach_daily',
  'narrative_ai'
]);

/** Limites do plano gratuito. */
export const FREE_LIMITS = Object.freeze({
  /** Treinos personalizados guardados (quem já tem mais mantém todos; só trava criar novos). */
  customWorkouts: 4,
  /** Treinos extra gerados pelo AB Coach por mês (o plano base nunca é limitado). */
  extraWorkoutsPerMonth: 3,
  /** Conversas com o AB Coach por semana. */
  coachChatsPerWeek: 3,
  /** Janela da evolução de força e dos gráficos, em dias. */
  historyDays: 90
});

/** Limites PRO de uso justo (o servidor é a fonte de verdade: migration 20261215). */
export const PRO_LIMITS = Object.freeze({
  coachChatsPerDay: 30
});

/** Planos de prova abertos a todos (os longos são PRO). */
export const FREE_RACE_DISTANCES = Object.freeze(['5k', '10k']);

/** PRO pago ou teste ativo (aluno de PT ou oferta da loja já refletida em is_pro). */
export function hasProAccess({ isPro = false, isTrialActive = false } = {}) {
  return Boolean(isPro || isTrialActive);
}

export function isProFeature(feature) {
  return PRO_FEATURES.includes(feature);
}

/** `true` quando a funcionalidade está disponível para este acesso. Chaves desconhecidas são grátis. */
export function canUseFeature(feature, access = {}) {
  if (!isProFeature(feature)) return true;
  return hasProAccess(access);
}

/**
 * Estado de um limite contável do plano gratuito.
 * @returns {{ allowed: boolean, used: number, limit: number|null, remaining: number|null }}
 */
export function freeLimitState(limitKey, used, access = {}) {
  const count = Math.max(0, Number(used) || 0);
  if (hasProAccess(access)) return { allowed: true, used: count, limit: null, remaining: null };
  const limit = FREE_LIMITS[limitKey];
  if (!Number.isFinite(limit)) return { allowed: true, used: count, limit: null, remaining: null };
  return { allowed: count < limit, used: count, limit, remaining: Math.max(0, limit - count) };
}
