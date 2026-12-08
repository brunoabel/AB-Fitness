import { PRO_FEATURES } from './proFeatures.js';
import { tr } from '../i18n/tr.js';

/**
 * AB Fitness: Sistema de Níveis de Acesso, Verificação e Status Executivo
 */

/**
 * Determina se o utilizador é o CEO & Fundador do AB Fitness (Bruno Araújo).
 * Possui acesso supremo a todas as ferramentas, painéis e funcionalidades do ecossistema.
 */
export function isAthleteCeo(profileOrUser, contextUser) {
  if (!profileOrUser && !contextUser) return false;

  // Só o papel guardado na base (protegido por trigger) conta; nunca o e-mail
  const role = (profileOrUser?.role || contextUser?.role || '').toLowerCase();
  return role === 'ceo';
}

/**
 * Determina se o utilizador possui plano PRO / Premium ativo.
 * O CEO usufrui de status PRO vitalício de forma automática.
 */
export function isAthletePro(profileOrUser, contextUser) {
  if (isAthleteCeo(profileOrUser, contextUser)) return true;
  if (profileOrUser?.is_premium === true || profileOrUser?.is_pro === true) return true;
  return false;
}

/** Funcionalidades PRO: lista única em proFeatures.js (reexportada para compatibilidade). */
export { PRO_FEATURES };

/**
 * Avalia acesso granular a funcionalidades restritas ao plano PRO ou período de Trial ativo.
 * @param {string} feature chave de PRO_FEATURES (proFeatures.js)
 * @param {object} [profileOrUser]
 * @param {object} [contextUser]
 * @returns {boolean}
 */
export function canAccessFeature(feature, profileOrUser, contextUser) {
  if (!PRO_FEATURES.includes(feature)) return true;
  if (isAthletePro(profileOrUser, contextUser)) return true;
  const trialEnds = profileOrUser?.trial_ends_at;
  return Boolean(trialEnds && new Date(trialEnds).getTime() > Date.now());
}

/**
 * Determina se um utilizador ou perfil de atleta é Verificado (selo azul).
 */
export function isAthleteVerified(profileOrUser, contextUser, isAdmin = false) {
  if (isAthleteCeo(profileOrUser, contextUser)) return true;
  if (isAthletePro(profileOrUser, contextUser)) return true;
  if (profileOrUser?.is_verified === true) return true;
  if (isAdmin || profileOrUser?.role === 'admin') return true;

  return false;
}

/** Calcula a patente atlética com base na consistência e volume histórico de sessões. */
export function getAthleteRank({ totalWorkouts = 0, streak = 0, isCeo = false } = {}) {
  const count = Math.max(0, Number(totalWorkouts) || 0);
  const days = Math.max(0, Number(streak) || 0);

  if (isCeo) {
    return { id: 'founder', label: tr('profile:rank.founder'), tone: 'gold' };
  }
  if (count >= 50 || days >= 14) {
    return { id: 'elite', label: tr('profile:rank.elite'), tone: 'gold' };
  }
  if (count >= 20 || days >= 7) {
    return { id: 'veteran', label: tr('profile:rank.veteran'), tone: 'platinum' };
  }
  if (count >= 5 || days >= 3) {
    return { id: 'consistent', label: tr('profile:rank.consistent'), tone: 'emerald' };
  }
  return { id: 'starter', label: tr('profile:rank.starter'), tone: 'neutral' };
}
