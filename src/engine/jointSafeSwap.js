/**
 * Troca segura para uma articulação com dor: o substituto biomecânico mais próximo que não tem a articulação
 * como contraindicação ('avoid' ou 'caution'). Usado por "Hoje, ajustado" e pela pausa/regresso pós-lesão.
 */
import { getBiomechanicalSubstitutes } from '../services/abCoach/catalog.js';
import { getExerciseMeta } from './exerciseMeta.js';

export function jointSafeSubstitute(exercise, joint, excludeIds = []) {
  const id = typeof exercise === 'object' ? exercise?.id : exercise;
  if (!id || !joint) return null;
  const candidates = getBiomechanicalSubstitutes(id, new Set(excludeIds));
  const safe = candidates.find((c) => {
    const contra = getExerciseMeta(c.id)?.contra || {};
    return !contra[joint];
  });
  return safe ? { id: safe.id, name: safe.nome } : null;
}
