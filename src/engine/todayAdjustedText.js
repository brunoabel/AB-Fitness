/** Textos de "Hoje, ajustado" sem dependências (o painel importa-os sem arrastar o catálogo de exercícios). */

export const PAIN_LABEL = {
  shoulder: 'Dor no ombro',
  knee: 'Dor no joelho',
  lower_back: 'Dor lombar',
  wrist_elbow: 'Dor no pulso ou cotovelo',
  hip: 'Dor na anca'
};


/** Frase única para o cartão do painel: "2 ajustes hoje: prontidão 58 e longão ontem." */
export function summarizeAdjustments(result) {
  const n = result?.changes?.length || 0;
  if (!n) return '';
  const why = result.reasons?.length ? `: ${result.reasons.slice(0, 2).join(' e ')}` : '';
  return `${n} ${n === 1 ? 'ajuste' : 'ajustes'} hoje${why}.`;
}

/** Linha legível de um ajuste: "Agachamento: menos 10% de carga. Longão ontem." */
export function formatChange(change) {
  if (!change) return '';
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  return `${change.name}: ${change.detail}. ${cap(change.reason)}.`;
}
