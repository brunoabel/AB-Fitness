/**
 * Frases faladas do descanso na musculação. O texto do ecrã usa "·" e "×", que a voz lê mal;
 * aqui tudo é dito por extenso. O grátis ouve a série seguinte no fim do descanso; o PRO ouve
 * também quanto descansa, que exercício vem a seguir e quando a carga sobe.
 */
import { tr } from '../i18n/tr.js';

export function spokenNumber(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '';
  return new Intl.NumberFormat(tr('common:localeTag'), { maximumFractionDigits: 2, useGrouping: false }).format(Math.round(v * 100) / 100);
}

export function spokenRest(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s < 60) return tr('voice:seconds', { count: s });
  const min = Math.floor(s / 60);
  const rest = s % 60;
  const minLabel = tr('voice:minutes', { count: min });
  return rest ? tr('voice:minutesAnd', { min: minLabel, rest }) : minLabel;
}

function spokenMetric(cue) {
  const kg = Number(cue?.weight);
  const hasKg = Number.isFinite(kg) && kg > 0;
  const kgLabel = hasKg ? tr('voice:kilos', { value: spokenNumber(kg) }) : '';
  if (Number(cue?.seconds) > 0) {
    const dur = spokenRest(cue.seconds);
    return hasKg ? tr('voice:durWithKg', { dur, kg: kgLabel }) : dur;
  }
  const reps = String(cue?.reps ?? '').trim();
  const repsLabel = reps ? tr('voice:reps', { value: reps }) : '';
  return [kgLabel, repsLabel].filter(Boolean).join(', ');
}

function spokenSet(cue) {
  if (cue?.isWarmup) return tr('voice:warmupSet');
  if (cue?.setNumber > 0 && cue?.totalSets > 0) return tr('voice:setOf', { n: cue.setNumber, total: cue.totalSets });
  return tr('voice:nextSet');
}

/** Fim do descanso. Sem dados, mantém a frase de sempre. */
export function restEndLine(cue, { coach = false } = {}) {
  if (!cue) return tr('voice:restDoneNext');
  const metric = spokenMetric(cue);
  const set = metric ? `${spokenSet(cue)}: ${metric}.` : `${spokenSet(cue)}.`;
  if (!coach) return tr('voice:restDone', { set });
  const parts = [cue.changedExercise && cue.exerciseName ? tr('voice:now', { name: cue.exerciseName }) : tr('voice:letsGo'), set];
  if (Number(cue.deltaKg) > 0) parts.push(tr('voice:moreKg', { value: spokenNumber(cue.deltaKg) }));
  return parts.join(' ');
}

/** Início do descanso, só no modo coach (PRO). */
export function restStartLine(seconds, cue) {
  const s = Number(seconds);
  if (!(s > 0)) return '';
  const base = tr('voice:restFor', { dur: spokenRest(s) });
  return cue?.changedExercise && cue?.exerciseName ? tr('voice:restThen', { base, name: cue.exerciseName }) : base;
}
