/** Textos de "Hoje, ajustado" sem o catálogo de exercícios (o painel importa-os sem o arrastar). Seguem o idioma da app. */
import { localizedMap, tr } from '../i18n/tr.js';
import { exerciseName } from '../i18n/exerciseNames.js';

export const PAIN_LABEL = localizedMap('workout:adjusted.pain', {
  shoulder: 'Dor no ombro',
  knee: 'Dor no joelho',
  lower_back: 'Dor lombar',
  wrist_elbow: 'Dor no pulso ou cotovelo',
  hip: 'Dor na anca'
});

/** Junta razões com "e" no idioma da app. */
export const joinAnd = (items) => items.join(` ${tr('workout:adjusted.and')} `);


/** Frase única para o cartão do painel: "2 ajustes hoje: prontidão 58 e longão ontem." */
export function summarizeAdjustments(result) {
  const n = result?.changes?.length || 0;
  if (!n) return '';
  const why = result.reasons?.length ? `: ${joinAnd(result.reasons.slice(0, 2))}` : '';
  return tr('workout:adjusted.summary', { count: n, why });
}

/** Linha legível de um ajuste: "Agachamento: menos 10% de carga. Longão ontem." */
export function formatChange(change) {
  if (!change) return '';
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  return `${exerciseName(change.name)}: ${change.detail}. ${cap(change.reason)}.`;
}
