/**
 * Eventos do funil PRO (RPC log_funnel_event, migration 20261220). Nunca lança e nunca bloqueia a UI.
 * Eventos: pro_intro_view{scene}, paywall_view{reason}, paywall_dismiss{reason}, trial_start{plan},
 * purchase{plan}, restore, limit_hit{reason}; onboarding: onboarding_step{reason: passo, index}, onboarding_exit{reason},
 * onboarding_done{reason: objetivo} (migration 20261224 acrescenta-os à lista do servidor).
 */
const EVENTS = new Set(['pro_intro_view', 'paywall_view', 'paywall_dismiss', 'trial_start', 'purchase', 'restore', 'limit_hit', 'onboarding_step', 'onboarding_exit', 'onboarding_done']);

function platform() {
  try {
    return window.Capacitor?.getPlatform?.() || 'web';
  } catch {
    return 'web';
  }
}

export function trackFunnel(event, { reason = null, ...props } = {}) {
  try {
    if (!EVENTS.has(event)) return;
    import('../lib/supabase')
      .then(({ supabase }) => supabase?.rpc('log_funnel_event', { p_event: event, p_reason: reason, p_props: props, p_platform: platform() }))
      .catch(() => {});
  } catch {
    // métricas nunca partem a app
  }
}
