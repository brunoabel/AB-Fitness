/** Chaves de preferências locais da Corrida (partilhadas entre o hub e as secções). */
export const AUTO_PAUSE_PREF_KEY = 'ab_fitness_autopause_v1';
export const PERMISSION_EXPLAINED_KEY = 'ab_fitness_gps_explained_v1';
export const WEEKLY_GOAL_PREF_KEY = 'ab_fitness_run_weekly_goal_v1';
export const RUN_TARGET_PREF_KEY = 'ab_fitness_run_target_v1';
export const SHARE_RUNS_PREF_KEY = 'ab_fitness_run_share_club_v1';
export const RACE_PLAN_PREF_KEY = 'ab_fitness_run_race_plan_v1';
export const PACE_REF_PREF_KEY = 'ab_fitness_run_pace_ref_v1';

/** Tempo de referência escrito pelo atleta ({ km, seconds }) para as zonas de ritmo, ou null. */
export function readPaceRef() {
  try {
    const raw = JSON.parse(localStorage.getItem(PACE_REF_PREF_KEY) || 'null');
    return raw && Number(raw.km) && Number(raw.seconds) ? raw : null;
  } catch {
    return null;
  }
}

export function savePaceRef(ref) {
  try {
    if (ref) localStorage.setItem(PACE_REF_PREF_KEY, JSON.stringify({ km: ref.km, seconds: ref.seconds, at: Date.now() }));
    else localStorage.removeItem(PACE_REF_PREF_KEY);
  } catch {}
}
