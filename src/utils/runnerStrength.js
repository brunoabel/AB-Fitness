/**
 * runnerStrength.js — Força para corredores: dois treinos de ~20 min (A e B), 2 vezes por semana.
 * Pernas unilaterais, gémeos e tibial (absorção do impacto), posteriores excêntricos e tronco lateral.
 * Sem material ou com pouco: abre no treino ativo normal, como um treino personalizado.
 */

import { findExerciseIn100 } from '../data/exercises100.js';
import { tr } from '../i18n/tr.js';

/** slug do catálogo, séries, reps (ou segundos com "s") e descanso. */
export const RUNNER_STRENGTH = {
  a: [
    { slug: 'afundo-reverso-peso-corporal', sets: 3, reps: '8', rest: 45 },
    { slug: 'stiff-unilateral-peso-corporal', sets: 3, reps: '8', rest: 45 },
    { slug: 'gemeos-unilateral-step-sem-carga', sets: 3, reps: '15', rest: 30 },
    { slug: 'elevacao-tibial-parede', sets: 2, reps: '15', rest: 30 },
    { slug: 'prancha-lateral-solo', sets: 2, reps: '30s', rest: 30 }
  ],
  b: [
    { slug: 'ponte-gluteos-unilateral', sets: 3, reps: '10', rest: 45 },
    { slug: 'flexao-nordica-nordic-hamstring', sets: 3, reps: '4', rest: 90 },
    { slug: 'agachamento-bulgaro', sets: 3, reps: '8', rest: 60 },
    { slug: 'prancha-copenhagen-adutores', sets: 2, reps: '20s', rest: 45 },
    { slug: 'deadbug-controle-respiratorio', sets: 2, reps: '10', rest: 30 }
  ]
};

/** Treino pronto a abrir no treino ativo ("a" ou "b"); null para uma chave desconhecida. */
export function runnerStrengthWorkout(key) {
  const list = RUNNER_STRENGTH[key];
  if (!list) return null;
  const id = `runner_strength_${key}`;
  const title = tr('running:strength.titulo', { key: key.toUpperCase() });
  return {
    id,
    dayId: id,
    name: title,
    shortName: tr('running:strength.curto', { key: key.toUpperCase() }),
    title,
    focus: tr('running:strength.foco'),
    duration: '20 min',
    badge: tr('running:strength.curto', { key: key.toUpperCase() }),
    isRestDay: false,
    isRunnerStrength: true,
    exercises: list
      .map((item) => {
        const ex = findExerciseIn100(item.slug);
        if (!ex) return null;
        return {
          id: item.slug,
          slug: item.slug,
          name: ex.nome,
          target: ex.grupo,
          reps: item.reps,
          suggestedReps: Number.parseInt(item.reps, 10),
          defaultSets: item.sets,
          restTime: item.rest
        };
      })
      .filter(Boolean)
  };
}
