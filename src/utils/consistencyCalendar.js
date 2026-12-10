/**
 * consistencyCalendar.js — Agregação pura para o Calendário de Consistência do Perfil.
 * Junta musculação (completedDays/workoutHistory) e corrida (runsHistory) por dia do mês,
 * usando a mesma convenção de data (dia local, utils/dateKey.js) que utils/streak.js usa para o
 * streak e a meta semanal, para o calendário nunca discordar visualmente desses números.
 */
import { localDateKey, toLocalDateKey } from './dateKey.js';
import { localizedMap, tr } from '../i18n/tr.js';
import { planText } from '../i18n/exerciseNames.js';

export const MONTH_NAMES_PT = localizedMap('system:calendar.months', [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
]);

/** Letras de cabeçalho da semana, Segunda a Domingo. */
export const WEEKDAY_LETTERS_PT = localizedMap('system:calendar.letters', ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']);

const isoDateKey = (date) => localDateKey(date);

/** Segunda=0 ... Domingo=6, a partir do getDay() nativo (Domingo=0 ... Sábado=6). */
const mondayFirstIndex = (jsDay) => (jsDay + 6) % 7;

/**
 * Constrói a matriz de um mês: um array de células (semanas vazias à esquerda/direita
 * ficam `null`) com `{ day, dateKey, status, detail }`.
 *
 * `status`: 'trained_gym' | 'trained_run' | 'trained_both' | 'rest_planned' | 'missed' |
 *           'today_pending' | 'future'
 */
export function buildMonthCalendarMatrix(year, month, {
  workoutHistory = [],
  runsHistory = [],
  completedDays = [],
  schedule = [],
  today = new Date()
} = {}) {
  const todayKey = isoDateKey(today);
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  const gymDates = new Set((completedDays || []).map((c) => c?.date).filter(Boolean));
  const runDates = new Set((runsHistory || []).map((r) => toLocalDateKey(r?.date)).filter(Boolean));
  const restWeekdays = new Set((schedule || []).filter((d) => d?.isRestDay).map((d) => d.dayId));

  // Indexa o registo mais recente de cada dia (musculação e corrida) para o detalhe ao toque
  const workoutByDate = new Map();
  for (const w of workoutHistory || []) {
    const key = toLocalDateKey(w?.completedAt);
    if (key && !workoutByDate.has(key)) workoutByDate.set(key, w);
  }
  const runByDate = new Map();
  for (const r of runsHistory || []) {
    const key = toLocalDateKey(r?.date);
    if (key && !runByDate.has(key)) runByDate.set(key, r);
  }

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekdayIndex = mondayFirstIndex(new Date(year, month, 1).getDay());

  const cells = [];
  for (let i = 0; i < firstWeekdayIndex; i += 1) cells.push(null);

  for (let day = 1; day <= daysInMonth; day += 1) {
    const cellDate = new Date(year, month, day);
    const key = isoDateKey(cellDate);
    const trainedGym = gymDates.has(key);
    const trainedRun = runDates.has(key);

    let status;
    if (cellDate > todayMidnight) {
      status = 'future';
    } else if (trainedGym && trainedRun) {
      status = 'trained_both';
    } else if (trainedGym) {
      status = 'trained_gym';
    } else if (trainedRun) {
      status = 'trained_run';
    } else if (key === todayKey) {
      status = 'today_pending';
    } else if (restWeekdays.has(cellDate.getDay())) {
      status = 'rest_planned';
    } else {
      status = 'missed';
    }

    cells.push({
      day,
      dateKey: key,
      status,
      workout: workoutByDate.get(key) || null,
      run: runByDate.get(key) || null
    });
  }

  return cells;
}

/** Texto corrido de resumo do mês — nunca em caixinhas KPI. */
export function buildMonthSummary(cells) {
  const past = (cells || []).filter((c) => c && (c.status === 'trained_gym' || c.status === 'trained_run' || c.status === 'trained_both'));
  const gymCount = past.filter((c) => c.status === 'trained_gym' || c.status === 'trained_both').length;
  const runCount = past.filter((c) => c.status === 'trained_run' || c.status === 'trained_both').length;
  const activeDays = past.length;

  if (activeDays === 0) return tr('system:calendar.empty');

  const parts = [`${activeDays} ${activeDays === 1 ? tr('system:calendar.day') : tr('system:calendar.days')}`];
  if (gymCount > 0) parts.push(`${gymCount} ${gymCount === 1 ? tr('system:calendar.gym') : tr('system:calendar.gyms')}`);
  if (runCount > 0) parts.push(`${runCount} ${runCount === 1 ? tr('system:calendar.run') : tr('system:calendar.runs')}`);
  return parts.join(' · ');
}

/** Linha de detalhe de um dia, para revelar sob o calendário ao tocar numa célula. */
export function buildDayDetailLine(cell) {
  if (!cell) return '';
  const dateLabel = `${cell.day}`;

  if (cell.status === 'rest_planned') return tr('system:calendar.rest', { a: dateLabel });
  if (cell.status === 'future') return tr('system:calendar.future', { a: dateLabel });
  if (cell.status === 'today_pending') return tr('system:calendar.pending', { a: dateLabel });
  if (cell.status === 'missed') return tr('system:calendar.missed', { a: dateLabel });

  const lines = [];
  if (cell.workout) {
    const title = planText(cell.workout.workoutTitle || cell.workout.title || cell.workout.dayTitle) || tr('system:calendar.workout');
    const mins = cell.workout.durationMinutes;
    const vol = cell.workout.totalVolumeKg;
    lines.push(`${title}${mins ? ` · ${mins} min` : ''}${vol ? ` · ${vol} kg` : ''}`);
  }
  if (cell.run) {
    const km = Number(cell.run.distanceKm || 0).toFixed(1);
    lines.push(tr('system:calendar.runLine', { a: km, b: cell.run.avgPace ? ` · ${cell.run.avgPace}` : '' }));
  }
  return tr('system:calendar.line', { a: dateLabel, b: lines.join(' · ') });
}
