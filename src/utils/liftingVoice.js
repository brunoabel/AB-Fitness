/**
 * Frases faladas do descanso na musculação. O texto do ecrã usa "·" e "×", que a voz lê mal;
 * aqui tudo é dito por extenso. O grátis ouve a série seguinte no fim do descanso; o PRO ouve
 * também quanto descansa, que exercício vem a seguir e quando a carga sobe.
 */

export function spokenNumber(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '';
  return String(Math.round(v * 100) / 100).replace('.', ',');
}

export function spokenRest(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s < 60) return `${s} segundos`;
  const min = Math.floor(s / 60);
  const rest = s % 60;
  const minLabel = min === 1 ? '1 minuto' : `${min} minutos`;
  return rest ? `${minLabel} e ${rest}` : minLabel;
}

function spokenMetric(cue) {
  const kg = Number(cue?.weight);
  const hasKg = Number.isFinite(kg) && kg > 0;
  const kgLabel = hasKg ? `${spokenNumber(kg)} quilos` : '';
  if (Number(cue?.seconds) > 0) {
    const dur = spokenRest(cue.seconds);
    return hasKg ? `${dur} com ${kgLabel}` : dur;
  }
  const reps = String(cue?.reps ?? '').trim();
  const repsLabel = reps ? `${reps} repetições` : '';
  return [kgLabel, repsLabel].filter(Boolean).join(', ');
}

function spokenSet(cue) {
  if (cue?.isWarmup) return 'Série de aquecimento';
  if (cue?.setNumber > 0 && cue?.totalSets > 0) return `Série ${cue.setNumber} de ${cue.totalSets}`;
  return 'Próxima série';
}

/** Fim do descanso. Sem dados, mantém a frase de sempre. */
export function restEndLine(cue, { coach = false } = {}) {
  if (!cue) return 'Descanso concluído. Próxima série.';
  const metric = spokenMetric(cue);
  const set = metric ? `${spokenSet(cue)}: ${metric}.` : `${spokenSet(cue)}.`;
  if (!coach) return `Descanso concluído. ${set}`;
  const parts = [cue.changedExercise && cue.exerciseName ? `Agora, ${cue.exerciseName}.` : 'Vamos.', set];
  if (Number(cue.deltaKg) > 0) parts.push(`Mais ${spokenNumber(cue.deltaKg)} quilos que da última vez.`);
  return parts.join(' ');
}

/** Início do descanso, só no modo coach (PRO). */
export function restStartLine(seconds, cue) {
  const s = Number(seconds);
  if (!(s > 0)) return '';
  const base = `Descansa ${spokenRest(s)}.`;
  return cue?.changedExercise && cue?.exerciseName ? `${base} A seguir, ${cue.exerciseName}.` : base;
}
