/**
 * Pontos da curva do mesociclo (pura): estímulo semanal = séries x multiplicador de carga, normalizado a 0..1.
 * Com o plano real (generateMesocyclePlan) usa as séries do atleta; sem ele usa as regras de mesocycleWeek.js.
 */
import { MESO_TOTAL_WEEKS, mesoSetCount, mesoWeekParams } from './mesocycleWeek.js';

function normalize(rows) {
  const max = Math.max(...rows.map((r) => r.raw), 0) || 1;
  return rows.map(({ raw, ...r }) => ({ ...r, value: Number((raw / max).toFixed(3)) }));
}

export function mesocycleCurvePoints(mesoPlan) {
  const weeks = Array.isArray(mesoPlan?.weeks) ? mesoPlan.weeks : [];
  if (!weeks.length) return defaultCurvePoints();
  return normalize(
    weeks.map((w) => {
      const sets = (w.plan || []).reduce(
        (acc, d) => acc + (Array.isArray(d.exercises) ? d.exercises.reduce((a, e) => a + (Number(e.defaultSets) || 0), 0) : 0),
        0
      );
      return { week: w.weekNumber, isDeload: Boolean(w.isDeload), targetRir: w.targetRir, loadMultiplier: w.loadMultiplier, raw: sets * (Number(w.loadMultiplier) || 1) };
    })
  );
}

export function defaultCurvePoints(total = MESO_TOTAL_WEEKS) {
  const rows = [];
  for (let w = 1; w <= total; w++) {
    const p = mesoWeekParams(w, total);
    const sets = [0, 1, 2, 3, 4].reduce((a, i) => a + mesoSetCount(3, i, p), 0);
    rows.push({ week: w, isDeload: p.isDeload, targetRir: p.targetRir, loadMultiplier: p.loadMultiplier, raw: sets * p.loadMultiplier });
  }
  return normalize(rows);
}

/** Descrição para leitores de ecrã. */
export function describeCurve(points) {
  if (!points?.length) return '';
  const up = points.filter((p) => !p.isDeload).length;
  const rir = points.filter((p) => !p.isDeload).map((p) => p.targetRir).join(', ');
  return `Mesociclo de ${points.length} semanas: ${up} semanas a subir com RIR ${rir} e uma semana de deload no fim.`;
}
