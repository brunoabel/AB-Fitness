/**
 * Física pura dos gestos (testável): decidir o eixo, resistência elástica e quando um gesto conta.
 * Valores no padrão iOS/Instagram: decisão aos 8 px, fecho a ~1/3 da distância ou com lançamento rápido.
 */

export const AXIS_SLOP = 8;

/** 'x' | 'y' | null (ainda indeciso). O eixo dominante ganha com uma folga de 15%. */
export function decideAxis(dx, dy, slop = AXIS_SLOP) {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.max(ax, ay) < slop) return null;
  return ax > ay * 1.15 ? 'x' : 'y';
}

/** Resistência elástica: segue o dedo 1:1 no início e endurece depois de `limit`. */
export function rubberband(distance, limit = 140) {
  if (distance <= 0) return 0;
  if (distance <= limit) return distance;
  const extra = distance - limit;
  return limit + extra * (1 - Math.min(0.85, extra / (extra + limit)));
}

/** Velocidade em px/ms a partir das últimas amostras [{ t, v }] (janela de 100 ms). */
export function velocityOf(samples) {
  if (!samples || samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  let first = samples[0];
  for (let i = samples.length - 1; i >= 0; i -= 1) {
    if (last.t - samples[i].t > 100) break;
    first = samples[i];
  }
  const dt = last.t - first.t;
  return dt > 0 ? (last.v - first.v) / dt : 0;
}

/** O gesto conta (fechar, voltar, mudar) se passou a distância ou se foi lançado rápido no mesmo sentido. */
export function passes(distance, velocity, { distance: minDistance = 110, velocity: minVelocity = 0.55 } = {}) {
  if (distance >= minDistance) return velocity > -0.2;
  return velocity >= minVelocity && distance > 16;
}
