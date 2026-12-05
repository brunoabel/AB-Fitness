/**
 * Refazer o plano ao mudar de objetivo, local ou equipamento é PRO. Lesões, dias, duração, desportos e foco
 * mudam sempre de graça (segurança e vida real). Pura.
 */
const PRO_FIELDS = ['primaryGoal', 'trainingLocation'];

const sameSet = (a, b) => {
  const x = new Set(Array.isArray(a) ? a : []);
  const y = new Set(Array.isArray(b) ? b : []);
  return x.size === y.size && [...x].every((v) => y.has(v));
};

/** Campos PRO que mudaram entre o perfil anterior e o novo (vazio quando não há perfil anterior). */
export function proPlanChanges(prev, next) {
  if (!prev || !next) return [];
  const changed = PRO_FIELDS.filter((f) => prev[f] && next[f] && prev[f] !== next[f]);
  if (prev.trainingLocation === next.trainingLocation && !sameSet(prev.equipment, next.equipment) && (prev.equipment?.length || 0) > 0) changed.push('equipment');
  return changed;
}
