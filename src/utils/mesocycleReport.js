/**
 * Resumo do mesociclo terminado (PRO): o mesmo cálculo e o mesmo cartão partilhável dos blocos de treino
 * (utils/trainingBlocks.js e utils/blockReportCard.js), aplicados às datas do último mesociclo arquivado.
 */
import { localDateKey } from './dateKey.js';
import { parseKey } from './mesocycleState.js';
import { computeBlockReport } from './trainingBlocks.js';
import { tr } from '../i18n/tr.js';

const addDays = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);

/** Último mesociclo terminado (o mais recente do histórico), com a data do último dia. */
export function lastFinishedMesocycle(state) {
  const last = Array.isArray(state?.history) ? state.history[0] : null;
  if (!last?.startDate || !(Number(last.weeks) > 0)) return null;
  const weeks = Number(last.weeks);
  return {
    startDate: last.startDate,
    endDate: localDateKey(addDays(parseKey(last.startDate), weeks * 7 - 1)),
    weeks,
    reactive: Boolean(last.reactive)
  };
}

/**
 * Relatório do mesociclo, ou null quando não houve treinos nele (nada para mostrar nem partilhar).
 * `nameFor(id)`: nome legível do exercício (o histórico só guarda o id).
 */
export function computeMesocycleReport(meso, { workouts = [], runs = [], daysPerWeek = 3, nameFor = null, now = new Date() } = {}) {
  if (!meso) return null;
  const block = {
    id: `meso-${meso.startDate}`,
    title: tr('system:mesoReport.title', { a: meso.weeks }),
    badge: meso.reactive ? tr('system:mesoReport.early') : tr('system:mesoReport.with'),
    startDate: meso.startDate,
    endDate: meso.endDate,
    weeks: meso.weeks,
    targetWorkoutsPerWeek: Math.max(1, Number(daysPerWeek) || 3)
  };
  const report = computeBlockReport(block, { workouts, runs, now });
  if (!report || report.workoutsCompleted === 0) return null;
  const topProgressions = nameFor
    ? report.topProgressions.map((p) => ({ ...p, exerciseName: nameFor(p.exerciseName) || p.exerciseName }))
    : report.topProgressions;
  return { ...report, topProgressions, cardLabel: tr('system:mesoReport.card') };
}
