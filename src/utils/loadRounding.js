/**
 * Cargas alcançáveis com o equipamento real (sem dependências, usado pelo motor e pelo mesociclo).
 * O motor nunca sugere uma carga que não existe no ginásio, como halteres de 23,5 kg numa grelha de 2 kg.
 */
export const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Passo de carga efetivo: o do equipamento, ou o que mantém a carga atual numa grelha real.
 * Ex.: halteres de 12,5 kg não estão na grelha de 2 kg, por isso o passo passa a 2,5 kg.
 * Sem passo (peso corporal com carga extra): 0,5 kg.
 */
export function effectiveLoadStep(weight, step) {
  if (!(Number(step) > 0)) return 0.5;
  const w = Number(weight) || 0;
  const onGrid = (st) => Math.abs(w / st - Math.round(w / st)) < 1e-6;
  if (!(w > 0) || onGrid(step)) return Number(step);
  for (const st of [2.5, 2, 1.25, 1, 0.5]) if (onGrid(st)) return st;
  return Number(step);
}

/** Carga alcançável mais próxima de `target`, em passos inteiros a partir da carga anterior (nunca 23,5 kg em halteres de 2 em 2). */
export function roundToEquipment(target, prevWeight, step) {
  const st = effectiveLoadStep(prevWeight, step);
  const prev = Number(prevWeight) || 0;
  if (!(prev > 0)) return Math.max(0, round2(Math.round(Number(target) / st) * st));
  const k = Math.round((Number(target) - prev) / st);
  return Math.max(st, round2(prev + k * st));
}

/** Carga reduzida (deload) para a carga alcançável abaixo: pelo menos um passo, sem descer abaixo de um passo. */
export function reduceToEquipment(prevWeight, multiplier, step) {
  const prev = Number(prevWeight) || 0;
  if (!(prev > 0)) return prev;
  const st = effectiveLoadStep(prev, step);
  const drop = Math.max(st, Math.round((prev * (1 - multiplier)) / st) * st);
  const next = round2(prev - drop);
  return next >= st ? next : prev;
}

