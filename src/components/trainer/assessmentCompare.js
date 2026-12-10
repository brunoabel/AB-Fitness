import {
  CIRCUMFERENCE_SITES,
  bodyMassIndex,
  waistHipRatio
} from '../../utils/bodyComposition.js';
import { decimalMark } from '../../i18n/tr.js';

const round1 = (n) => Math.round(n * 10) / 10;
const round2 = (n) => Math.round(n * 100) / 100;

const toPos = (val) => {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Massa magra (kg) a partir do peso e % de gordura corporal. */
export function leanMassKg(row) {
  const w = toPos(row?.weight_kg);
  const bf = toPos(row?.body_fat_pct);
  if (w == null || bf == null || bf >= 100) return null;
  const fat = round1((w * bf) / 100);
  return round1(w - fat);
}

/** Massa gorda (kg) a partir do peso e % de gordura corporal. */
export function fatMassKg(row) {
  const w = toPos(row?.weight_kg);
  const bf = toPos(row?.body_fat_pct);
  if (w == null || bf == null || bf >= 100) return null;
  return round1((w * bf) / 100);
}

/** Formata variação assinada em PT-PT (ex.: "+1,2 kg", "-1,8%", "0,0 kg"). */
export function formatSignedDelta(value, unit = '', digits = 1) {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const factor = 10 ** digits;
  const rounded = Math.round(n * factor) / factor;
  const fixed = rounded === 0 ? 0 : rounded;
  const sign = fixed > 0 ? '+' : fixed < 0 ? '-' : '';
  const body = Math.abs(fixed).toFixed(digits).replace('.', decimalMark());
  return `${sign}${body}${unit}`;
}

function metricPair(beforeVal, afterVal, roundFn = round1) {
  const before = beforeVal != null && Number.isFinite(Number(beforeVal)) ? roundFn(Number(beforeVal)) : null;
  const after = afterVal != null && Number.isFinite(Number(afterVal)) ? roundFn(Number(afterVal)) : null;
  const delta = before != null && after != null ? roundFn(after - before) : null;
  return { before, after, delta };
}

/**
 * Compara duas avaliações físicas (Antes -> Depois) e devolve deltas de peso,
 * composição corporal, IMC, RCQ, perímetros, fotos disponíveis e intervalo em dias.
 */
export function compareAssessments(beforeRow, afterRow) {
  if (!beforeRow || !afterRow) {
    return {
      daysBetween: 0,
      weightKg: { before: null, after: null, delta: null },
      bodyFatPct: { before: null, after: null, delta: null },
      leanMassKg: { before: null, after: null, delta: null },
      fatMassKg: { before: null, after: null, delta: null },
      bmi: { before: null, after: null, delta: null },
      whr: { before: null, after: null, delta: null },
      circumferences: [],
      photoViews: []
    };
  }

  const tBefore = beforeRow.assessed_at ? new Date(beforeRow.assessed_at).getTime() : NaN;
  const tAfter = afterRow.assessed_at ? new Date(afterRow.assessed_at).getTime() : NaN;
  const daysBetween = Number.isFinite(tBefore) && Number.isFinite(tAfter)
    ? Math.max(0, Math.round((tAfter - tBefore) / 86400000))
    : 0;

  const weightKg = metricPair(toPos(beforeRow.weight_kg), toPos(afterRow.weight_kg));
  const bodyFatPct = metricPair(toPos(beforeRow.body_fat_pct), toPos(afterRow.body_fat_pct));
  const leanMass = metricPair(leanMassKg(beforeRow), leanMassKg(afterRow));
  const fatMass = metricPair(fatMassKg(beforeRow), fatMassKg(afterRow));
  const bmi = metricPair(
    bodyMassIndex(beforeRow.weight_kg, beforeRow.height_cm),
    bodyMassIndex(afterRow.weight_kg, afterRow.height_cm)
  );
  const whr = metricPair(
    waistHipRatio(beforeRow.circumferences),
    waistHipRatio(afterRow.circumferences),
    round2
  );

  const circumferences = Object.entries(CIRCUMFERENCE_SITES)
    .map(([key, label]) => {
      const b = toPos(beforeRow.circumferences?.[key]);
      const a = toPos(afterRow.circumferences?.[key]);
      if (b == null && a == null) return null;
      return {
        key,
        label,
        ...metricPair(b, a)
      };
    })
    .filter(Boolean);

  const photoViews = ['front', 'side', 'back'].filter(
    (view) => Boolean(beforeRow.photos?.[view] || afterRow.photos?.[view])
  );

  return {
    daysBetween,
    weightKg,
    bodyFatPct,
    leanMassKg: leanMass,
    fatMassKg: fatMass,
    bmi,
    whr,
    circumferences,
    photoViews
  };
}
