/**
 * milestoneCard.js · Cartão de evolução do Portfólio Corporal (AB Fitness).
 * Mesma linguagem da base comum (utils/shareCardKit.js): fundo preto com brilho navy,
 * um número grande como herói (a maior mudança), antes/depois lado a lado e melhores marcas.
 * Story 1080x1920.
 */

import {
  CARD_W,
  PAD,
  FONT,
  WHITE,
  MUTED,
  createShareCard,
  paintBackground,
  drawHeader,
  drawFooter,
  drawStatRow,
  text,
  wrapText,
  canvasToBlob,
  shareImageBlob,
  shortDatePt
} from './shareCardKit.js';
import { tr } from '../i18n/tr.js';

function loadBlobImage(blob) {
  if (!blob) return Promise.resolve(null);
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function drawCover(ctx, img, x, y, w, h, r) {
  if (!img) return;
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

const decimal = (n) => n.toLocaleString(tr('common:localeTag'), { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false });

function shortIsoDate(iso) {
  if (typeof iso !== 'string') return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  return shortDatePt(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

/** Formata um valor numérico no idioma da app (vírgula decimal em PT, ponto em EN; sem ",0" quando inteiro). */
export function formatValuePt(value) {
  const n = Math.round((Number(value) || 0) * 10) / 10;
  if (Object.is(n, -0) || n === 0) return '0';
  return Number.isInteger(n) ? String(n) : decimal(n);
}

/** Formata uma variação com sinal (+ / -) em pt-PT, sem ",0" quando inteiro. */
export function formatSignedDelta(value) {
  const n = Math.round((Number(value) || 0) * 10) / 10;
  if (Object.is(n, -0) || n === 0) return '0';
  const abs = Number.isInteger(n) ? String(Math.abs(n)) : decimal(Math.abs(n));
  return n > 0 ? `+${abs}` : `-${abs}`;
}

/**
 * Deriva o conteúdo do cartão de evolução (lógica pura testável):
 * escolhe a maior mudança como herói sem repetir números nas linhas secundárias.
 */
export function buildMilestoneCardContent({ deltas = [], lifts = [], days = 0, hasPhotos = false } = {}) {
  const safeDeltas = Array.isArray(deltas)
    ? deltas.filter((d) => d && Number.isFinite(Number(d.first)) && Number.isFinite(Number(d.last)))
    : [];
  const safeLifts = Array.isArray(lifts)
    ? lifts.filter((l) => l && Number.isFinite(Number(l.e1RM)))
    : [];
  const roundedDays = Math.max(0, Math.round(Number(days) || 0));

  let bestDeltaIndex = -1;
  let bestRel = -1;
  safeDeltas.forEach((d, idx) => {
    const first = Number(d.first);
    const diff = Number(d.last) - first;
    if (diff === 0) return;
    const rel = first > 0 ? Math.abs(diff / first) : Math.abs(diff);
    if (rel > bestRel) {
      bestRel = rel;
      bestDeltaIndex = idx;
    }
  });

  let hero;
  let heroLiftIndex = -1;

  if (bestDeltaIndex >= 0) {
    const d = safeDeltas[bestDeltaIndex];
    const diff = Number(d.last) - Number(d.first);
    hero = {
      kind: 'delta',
      deltaIndex: bestDeltaIndex,
      liftIndex: -1,
      value: formatSignedDelta(diff),
      unit: d.unit || '',
      label: d.label || tr('profile:milestoneCard.evolution'),
      detail: tr('profile:milestoneCard.fromTo', { from: formatValuePt(d.first), to: formatValuePt(d.last), unit: d.unit || '' }).trim()
    };
  } else if (safeLifts.length > 0) {
    let bestGainIdx = -1;
    let bestGainPct = 0;
    safeLifts.forEach((l, idx) => {
      const pct = Number(l.deltaPct);
      if (Number.isFinite(pct) && pct > bestGainPct) {
        bestGainPct = pct;
        bestGainIdx = idx;
      }
    });
    if (bestGainIdx >= 0) {
      const l = safeLifts[bestGainIdx];
      heroLiftIndex = bestGainIdx;
      hero = {
        kind: 'lift-gain',
        deltaIndex: -1,
        liftIndex: bestGainIdx,
        value: `+${Math.round(bestGainPct)}`,
        unit: '%',
        label: l.name || tr('profile:milestoneCard.maxStrength'),
        detail: `${formatValuePt(l.e1RM)} kg · ${tr('profile:milestoneCard.est1rm')}`
      };
    } else {
      const l = safeLifts[0];
      heroLiftIndex = 0;
      hero = {
        kind: 'lift',
        deltaIndex: -1,
        liftIndex: 0,
        value: formatValuePt(l.e1RM),
        unit: 'kg',
        label: l.name || tr('profile:milestoneCard.bestMark'),
        detail: `${formatValuePt(l.weight)} kg x ${Number(l.reps) || 0} · ${tr('profile:milestoneCard.est1rm')}`
      };
    }
  } else if (roundedDays > 0) {
    hero = {
      kind: 'days',
      deltaIndex: -1,
      liftIndex: -1,
      value: String(roundedDays),
      unit: roundedDays === 1 ? tr('profile:milestoneCard.day') : tr('profile:milestoneCard.days'),
      label: tr('profile:milestoneCard.recorded'),
      detail: ''
    };
  } else {
    hero = {
      kind: 'empty',
      deltaIndex: -1,
      liftIndex: -1,
      value: '0',
      unit: 'kg',
      label: tr('profile:milestoneCard.recorded'),
      detail: ''
    };
  }

  const title =
    hero.kind === 'days' || roundedDays <= 0
      ? tr('profile:milestoneCard.myProgress')
      : tr('profile:milestoneCard.daysOf', { n: roundedDays, unit: roundedDays === 1 ? tr('profile:milestoneCard.day') : tr('profile:milestoneCard.days') });

  const maxSecondaryDeltas = hasPhotos ? 2 : 3;
  const secondaryDeltas = safeDeltas
    .filter((_, idx) => idx !== hero.deltaIndex)
    .slice(0, maxSecondaryDeltas)
    .map((d) => [d.label, `${formatSignedDelta(Number(d.last) - Number(d.first))} ${d.unit || ''}`.trim()]);

  const maxLifts = hasPhotos && secondaryDeltas.length > 0 ? 2 : 3;
  const topLifts = safeLifts
    .filter((_, idx) => idx !== heroLiftIndex)
    .slice(0, maxLifts)
    .map((l) => ({
      name: l.name || tr('profile:milestoneCard.exercise'),
      detail: `${formatValuePt(l.weight)} kg x ${Number(l.reps) || 0}`,
      value: `${formatValuePt(l.e1RM)} kg`
    }));

  return { title, hero, secondaryDeltas, topLifts };
}

/**
 * @param {object} p
 * @param {{blob: Blob, date: string}|null} p.before
 * @param {{blob: Blob, date: string}|null} p.after
 * @param {Array<{label: string, unit: string, first: number, last: number}>} p.deltas
 * @param {Array<{name: string, e1RM: number, weight: number, reps: number}>} p.lifts
 * @param {number} p.days
 */
export async function buildMilestoneCard({ before, after, deltas = [], lifts = [], days = 0 } = {}) {
  const hasPhotoInputs = Boolean(before?.blob && after?.blob);
  const [{ canvas, ctx, logo }, imgA, imgB] = await Promise.all([
    createShareCard(),
    hasPhotoInputs ? loadBlobImage(before.blob) : Promise.resolve(null),
    hasPhotoInputs ? loadBlobImage(after.blob) : Promise.resolve(null)
  ]);
  const hasPhotos = Boolean(imgA && imgB);
  const content = buildMilestoneCardContent({ deltas, lifts, days, hasPhotos });

  paintBackground(ctx, { glowY: hasPhotos ? 620 : 760 });
  drawHeader(ctx, logo);

  text(ctx, tr('profile:milestoneCard.portfolioCaps'), PAD, 276, { size: 28, weight: 700, color: MUTED, spacing: 3 });
  text(ctx, content.title, PAD, 346, { size: 54, weight: 700 });

  // Herói
  const heroTop = hasPhotos ? 426 : 490;
  const numSize = hasPhotos
    ? content.hero.value.length >= 5 ? 164 : 192
    : content.hero.value.length >= 5 ? 200 : 240;
  const numOffset = hasPhotos ? 172 : 215;
  const unitSize = hasPhotos ? 66 : 82;

  text(ctx, content.hero.label, PAD, heroTop, { size: hasPhotos ? 36 : 40, weight: 600, color: MUTED });
  text(ctx, content.hero.value, PAD, heroTop + numOffset, { size: numSize, weight: 800 });
  ctx.font = `800 ${numSize}px ${FONT}`;
  const numW = ctx.measureText(content.hero.value).width;
  if (content.hero.unit) {
    text(ctx, content.hero.unit, PAD + numW + 18, heroTop + numOffset, { size: unitSize, weight: 600 });
  }
  if (content.hero.detail) {
    text(ctx, content.hero.detail, PAD, heroTop + numOffset + (hasPhotos ? 56 : 64), {
      size: hasPhotos ? 30 : 34,
      weight: 600,
      color: MUTED
    });
  }

  if (hasPhotos) {
    const gap = 28;
    const pw = (CARD_W - PAD * 2 - gap) / 2;
    const ph = 566;
    const photoY = 706;
    drawCover(ctx, imgA, PAD, photoY, pw, ph, 24);
    drawCover(ctx, imgB, PAD + pw + gap, photoY, pw, ph, 24);

    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(PAD, photoY, pw, ph, 24);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.beginPath();
    ctx.roundRect(PAD + pw + gap, photoY, pw, ph, 24);
    ctx.stroke();

    const labelY = photoY + ph + 44;
    const beforeLabel = before.date ? `${tr('profile:milestoneCard.before')} · ${shortIsoDate(before.date)}` : tr('profile:milestoneCard.before');
    const afterLabel = after.date ? `${tr('profile:milestoneCard.after')} · ${shortIsoDate(after.date)}` : tr('profile:milestoneCard.after');
    text(ctx, beforeLabel, PAD, labelY, { size: 28, weight: 600, color: MUTED });
    text(ctx, afterLabel, PAD + pw + gap, labelY, { size: 28, weight: 700, color: WHITE });

    if (content.secondaryDeltas.length > 0 && content.topLifts.length > 0) {
      drawStatRow(ctx, content.secondaryDeltas, 1404, { labelSize: 28, valueSize: 56, gap: 64 });
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(PAD, 1516, CARD_W - PAD * 2, 2);
      text(ctx, tr('profile:milestoneCard.bestCaps'), PAD, 1568, { size: 24, weight: 700, color: MUTED, spacing: 2.5 });
      content.topLifts.slice(0, 2).forEach((lift, i) => {
        const y = 1630 + i * 70;
        const name = wrapText(ctx, lift.name, CARD_W - PAD * 2 - 220, 1, `600 34px ${FONT}`)[0] || lift.name;
        text(ctx, name, PAD, y, { size: 34, weight: 600 });
        text(ctx, lift.value, CARD_W - PAD, y, { size: 36, weight: 700, align: 'right' });
      });
    } else if (content.topLifts.length > 0) {
      text(ctx, tr('profile:milestoneCard.bestCaps'), PAD, 1424, { size: 26, weight: 700, color: MUTED, spacing: 2.5 });
      content.topLifts.slice(0, 3).forEach((lift, i) => {
        const y = 1492 + i * 86;
        const name = wrapText(ctx, lift.name, CARD_W - PAD * 2 - 220, 1, `600 38px ${FONT}`)[0] || lift.name;
        text(ctx, name, PAD, y, { size: 38, weight: 600 });
        text(ctx, lift.value, CARD_W - PAD, y, { size: 40, weight: 700, align: 'right' });
      });
    } else if (content.secondaryDeltas.length > 0) {
      drawStatRow(ctx, content.secondaryDeltas, 1476, { labelSize: 32, valueSize: 72, gap: 80 });
    }
  } else {
    if (content.secondaryDeltas.length > 0) {
      drawStatRow(ctx, content.secondaryDeltas, 896, { labelSize: 30, valueSize: 68, gap: 78 });
    }
    if (content.topLifts.length > 0) {
      const liftStartY = content.secondaryDeltas.length > 0 ? 1140 : 940;
      if (content.secondaryDeltas.length > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(PAD, liftStartY - 62, CARD_W - PAD * 2, 2);
      }
      text(ctx, tr('profile:milestoneCard.best1rmCaps'), PAD, liftStartY, { size: 28, weight: 700, color: MUTED, spacing: 2.5 });
      content.topLifts.slice(0, 3).forEach((lift, i) => {
        const y = liftStartY + 84 + i * 136;
        const name = wrapText(ctx, lift.name, CARD_W - PAD * 2 - 240, 1, `600 40px ${FONT}`)[0] || lift.name;
        text(ctx, name, PAD, y, { size: 40, weight: 600 });
        text(ctx, lift.detail, PAD, y + 42, { size: 28, weight: 500, color: MUTED });
        text(ctx, lift.value, CARD_W - PAD, y + 12, { size: 46, weight: 700, align: 'right' });
      });
    }
  }

  drawFooter(ctx);
  return canvasToBlob(canvas);
}

/** Partilha pela folha do sistema; no computador descarrega a imagem. */
export async function shareMilestoneCard(blob) {
  return shareImageBlob(blob, 'ab-fitness-evolucao.png');
}
