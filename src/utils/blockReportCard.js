/**
 * blockReportCard.js · Relatório partilhável de bloco de treino (AB Fitness).
 * Mesma linguagem da base comum (utils/shareCardKit.js): fundo preto com brilho navy,
 * um número grande como herói e linha de estatísticas por baixo (semanas, sessões, volume).
 * Variantes: 'card' (opaco 1080x1920), 'sticker-white' e 'sticker-dark' (transparentes).
 */

import { tr } from '../i18n/tr.js';
import { exerciseName, planText } from '../i18n/exerciseNames.js';

import {
  CARD_W,
  CARD_H,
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
  formatVolume,
  canvasToBlob,
  shareImageBlob,
  shortDatePt
} from './shareCardKit.js';

const dec = (v) => Number(v ?? 0).toLocaleString(tr('common:localeTag'), { maximumFractionDigits: 1 });

const VARIANTS = {
  card: { transparent: false },
  'sticker-white': {
    transparent: true,
    ink: '#ffffff',
    sub: 'rgba(255,255,255,0.72)',
    faint: 'rgba(255,255,255,0.52)',
    shadow: 'rgba(0,0,0,0.45)'
  },
  'sticker-dark': {
    transparent: true,
    ink: '#0a0a0c',
    sub: 'rgba(10,10,12,0.72)',
    faint: 'rgba(10,10,12,0.52)',
    shadow: 'rgba(255,255,255,0.55)'
  }
};

function formatTonnage(kg) {
  const n = Math.round(Number(kg) || 0);
  if (n >= 1000) return `${dec(Math.round(n / 100) / 10)} t`;
  return `${n} kg`;
}

export function buildBlockReportCardContent(report) {
  if (!report || !report.block) return null;
  const { block, workoutsCompleted, totalVolumeKg, totalRunKm, consistencyPct, currentWeek, totalWeeks, isFinished, topProgressions } = report;

  const eyebrow = tr('workout:blockCard.eyebrow');
  const headline = planText(block.title);
  const subline = isFinished
    ? tr('workout:blockCard.finished', { n: totalWeeks, badge: block.badge ? planText(block.badge) : tr('workout:blockCard.protocol') })
    : tr('workout:blockCard.ongoing', { week: currentWeek, total: totalWeeks, badge: block.badge ? planText(block.badge) : tr('workout:blockCard.inProgress') });

  const stats = [
    { label: tr('workout:blockCard.workouts'), value: String(workoutsCompleted) },
    { label: tr('workout:blockCard.consistencyCaps'), value: `${consistencyPct}%` },
    { label: tr('workout:blockCard.tonnage'), value: formatTonnage(totalVolumeKg) }
  ];
  if (totalRunKm > 0) {
    stats[2] = { label: tr('workout:blockCard.run'), value: `${dec(totalRunKm)} km` };
  }

  const progressions = (topProgressions || []).slice(0, 3).map((p) => {
    const name = exerciseName(p.exerciseName);
    return {
      name: name.length > 26 ? `${name.slice(0, 24)}…` : name,
      delta: `+${dec(p.deltaKg)} kg (+${p.deltaPct}%)`,
      peak: `${dec(p.best1RM)} kg`
    };
  });

  return { eyebrow, headline, subline, stats, progressions, totalVolumeText: formatTonnage(totalVolumeKg), totalRunKm };
}

/** Escolhe o número principal (herói) do relatório do bloco sem repetir com a linha inferior. */
export function buildBlockReportHero(report) {
  const progs = Array.isArray(report?.topProgressions) ? report.topProgressions : [];
  if (progs.length > 0) {
    const p = progs[0];
    const peakStr = dec(p.best1RM);
    const deltaKgStr = dec(p.deltaKg);
    if (Number(p.deltaPct) > 0) {
      return {
        kind: 'progression',
        value: `+${Math.round(Number(p.deltaPct))}`,
        unit: '%',
        label: p.exerciseName ? exerciseName(p.exerciseName) : tr('workout:blockCard.strength'),
        detail: tr('workout:blockCard.peakDelta', { delta: deltaKgStr, peak: peakStr })
      };
    }
    return {
      kind: 'progression',
      value: `+${deltaKgStr}`,
      unit: 'kg',
      label: p.exerciseName ? exerciseName(p.exerciseName) : tr('workout:blockCard.strength'),
      detail: tr('workout:blockCard.peak', { peak: peakStr })
    };
  }

  const runKm = Number(report?.totalRunKm) || 0;
  if (runKm > 0) {
    const runs = Number(report?.runsCompleted) || 0;
    return {
      kind: 'run',
      value: dec(runKm),
      unit: 'km',
      label: tr('workout:blockCard.distance'),
      detail: runs > 0 ? tr('workout:blockCard.runs', { count: runs }) : ''
    };
  }

  const volKg = Number(report?.totalVolumeKg) || 0;
  if (volKg > 0) {
    const vol = formatVolume(volKg);
    return {
      kind: 'volume',
      value: vol.value,
      unit: vol.unit,
      label: tr('workout:blockCard.volume'),
      detail: ''
    };
  }

  const consistency = Math.max(0, Math.round(Number(report?.consistencyPct) || 0));
  return {
    kind: 'consistency',
    value: String(consistency),
    unit: '%',
    label: tr('workout:blockCard.consistency'),
    detail: ''
  };
}

/** Linha inferior de estatísticas (semanas, sessões e volume/consistência sem repetir o herói). */
export function buildBlockReportStatCols(report, hero) {
  const totalWeeks = Math.max(1, Number(report?.totalWeeks ?? report?.block?.weeks) || 1);
  const currentWeek = Math.max(1, Math.min(totalWeeks, Number(report?.currentWeek) || 1));
  const cols = [
    [tr('workout:blockCard.weeks'), report?.isFinished ? String(totalWeeks) : `${currentWeek}/${totalWeeks}`],
    [tr('workout:blockCard.sessions'), String(Math.max(0, Math.round(Number(report?.workoutsCompleted) || 0)))]
  ];

  const volKg = Number(report?.totalVolumeKg) || 0;
  if (hero?.kind !== 'volume' && volKg > 0) {
    const vol = formatVolume(volKg);
    cols.push([tr('workout:blockCard.volumeShort'), `${vol.value} ${vol.unit}`]);
  } else if (hero?.kind !== 'consistency') {
    const consistency = Math.max(0, Math.round(Number(report?.consistencyPct) || 0));
    cols.push([tr('workout:blockCard.consistencyShort'), `${consistency}%`]);
  }
  return cols;
}

function drawBlockHierarchy(ctx, report, content, { ink, sub, faint, showLogo, logo }) {
  if (showLogo) {
    drawHeader(ctx, logo);
  } else {
    text(ctx, 'AB Fitness', PAD, 156, { size: 30, weight: 700, color: ink });
    text(ctx, shortDatePt(new Date()), CARD_W - PAD, 156, { size: 30, weight: 600, color: sub, align: 'right' });
  }

  // `cardLabel`: o resumo do mesociclo (utils/mesocycleReport.js) usa o mesmo cartão com outro título
  text(ctx, report?.cardLabel || tr('system:mesoReport.block'), PAD, 330, { size: 30, weight: 700, color: sub, spacing: 3 });
  const titleLines = wrapText(ctx, content.headline, CARD_W - PAD * 2, 2, `700 64px ${FONT}`);
  titleLines.forEach((line, i) => text(ctx, line, PAD, 420 + i * 78, { size: 64, weight: 700, color: ink }));

  const hero = buildBlockReportHero(report);
  const statCols = buildBlockReportStatCols(report, hero);

  const heroTop = 420 + titleLines.length * 78 + 150;
  const heroLabel = wrapText(ctx, hero.label, CARD_W - PAD * 2, 1, `600 42px ${FONT}`)[0] || hero.label;
  text(ctx, heroLabel, PAD, heroTop, { size: 42, weight: 600, color: sub });

  const numSize = hero.value.length >= 5 ? 200 : 240;
  text(ctx, hero.value, PAD, heroTop + 220, { size: numSize, weight: 800, color: ink });
  ctx.font = `800 ${numSize}px ${FONT}`;
  const numW = ctx.measureText(hero.value).width;
  if (hero.unit) {
    text(ctx, hero.unit, PAD + numW + 20, heroTop + 220, { size: 80, weight: 600, color: ink });
  }
  if (hero.detail) {
    text(ctx, hero.detail, PAD, heroTop + 292, { size: 34, weight: 600, color: sub });
  }

  if (hero.kind === 'progression' && content.progressions.length > 1) {
    content.progressions.slice(1, 3).forEach((p, i) => {
      const y = heroTop + 390 + i * 74;
      text(ctx, p.name, PAD, y, { size: 36, weight: 600, color: ink });
      text(ctx, p.delta, CARD_W - PAD, y, { size: 36, weight: 700, color: sub, align: 'right' });
    });
  }

  drawStatRow(ctx, statCols, CARD_H - 420, { valueSize: 70, labelColor: sub, valueColor: ink });
  drawFooter(ctx, { color: faint });
}

async function drawHeroCard(report, content) {
  const { canvas, ctx, logo } = await createShareCard();
  paintBackground(ctx, { glowY: 820 });
  drawBlockHierarchy(ctx, report, content, {
    ink: WHITE,
    sub: MUTED,
    faint: 'rgba(255,255,255,0.42)',
    showLogo: true,
    logo
  });
  return canvasToBlob(canvas);
}

async function drawTransparentSticker(report, content, config) {
  const { canvas, ctx } = await createShareCard();
  ctx.clearRect(0, 0, CARD_W, CARD_H);
  ctx.shadowColor = config.shadow;
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 2;

  drawBlockHierarchy(ctx, report, content, {
    ink: config.ink,
    sub: config.sub,
    faint: config.faint,
    showLogo: false,
    logo: null
  });

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  return canvasToBlob(canvas);
}

export async function buildBlockReportCard(report, variant = 'card') {
  const content = buildBlockReportCardContent(report);
  if (!content) return null;
  const config = VARIANTS[variant] || VARIANTS.card;
  if (!config.transparent) return drawHeroCard(report, content);
  return drawTransparentSticker(report, content, config);
}

export async function shareBlockReportCard(blob, fileName = 'ab-fitness-bloco.png') {
  return shareImageBlob(blob, fileName);
}
