import { calculateNextSessionPrescription } from './strengthMetrics.js';
import { tr, decimalMark } from '../i18n/tr.js';

const fmt = (n) => String(Math.round(Number(n) * 100) / 100).replace('.', decimalMark());

/**
 * Próximo treino, a partir das séries que acabaram de ser feitas (dupla progressão do plano grátis).
 * Só mostra o que muda (subir carga ou mais uma rep); "manter" e "reduzir" não entram no resumo.
 * `configFor(ex)`: faixa de reps e incremento do exercício (engine/progressionConfig).
 * @returns {{ id: string, name: string, label: string, delta: string, type: 'OVERLOAD'|'REP_BUMP' }[]}
 */
export function nextSessionPreview(exercises, exercisesData, configFor = null, limit = 2) {
  const out = [];
  for (const ex of Array.isArray(exercises) ? exercises : []) {
    const sets = exercisesData?.[ex?.id];
    if (!Array.isArray(sets)) continue;
    const hint = calculateNextSessionPrescription(sets, configFor ? configFor(ex) : {});
    if (!hint || (hint.type !== 'OVERLOAD' && hint.type !== 'REP_BUMP')) continue;
    const lastWorking = sets.find((s) => (s.completed || s.done) && s.type !== 'W' && Number(s.weight) > 0);
    const prevWeight = Number(lastWorking?.weight) || 0;
    const delta = hint.type === 'OVERLOAD'
      ? `+${fmt(hint.suggestedWeight - prevWeight)} kg`
      : '+1 rep';
    out.push({
      id: ex.id,
      name: ex.name || ex.title || tr('workout:resultCard.exercise'),
      label: `${fmt(hint.suggestedWeight)} kg × ${hint.suggestedReps}`,
      delta,
      type: hint.type
    });
  }
  // Subir carga primeiro: é a mudança que mais se sente na barra
  out.sort((a, b) => (a.type === 'OVERLOAD' ? 0 : 1) - (b.type === 'OVERLOAD' ? 0 : 1));
  return out.slice(0, limit);
}
