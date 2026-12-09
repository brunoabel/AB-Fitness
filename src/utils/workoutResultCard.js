/**
 * workoutResultCard.js · Cartão de treino concluído (AB Fitness).
 * Gera PNG 9:16 (1080x1920) ou 1:1 (1080x1080) em Canvas com o resumo do treino e eventuais PRs.
 *
 * Três variantes (`variant`):
 * - 'card': fundo preto com brilho navy, para partilhar isolado.
 * - 'sticker-white': fundo transparente, texto branco com sombra suave (alinhado ao estilo Percurso).
 * - 'sticker-dark': fundo transparente, texto escuro com sombra clara.
 */

import {
  PAD,
  FONT,
  WHITE,
  MUTED,
  FAINT,
  createShareCard,
  paintBackground,
  drawHeader,
  drawFooter,
  drawStatRow,
  text,
  wrapText,
  canvasToBlob,
  formatVolume,
  shareImageBlob,
  shortDatePt
} from './shareCardKit.js';
import { tr } from '../i18n/tr.js';
import { exerciseName } from '../i18n/exerciseNames.js';

const VARIANTS = {
  card: { transparent: false, ink: WHITE, sub: MUTED, faint: FAINT },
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

/**
 * Deriva o conteúdo textual do card a partir dos dados do treino (lógica pura, testável sem Canvas).
 */
export function buildWorkoutCardContent({
  workoutName,
  durationMinutes = 0,
  totalSetsCompleted = 0,
  totalVolumeKg = 0,
  newPRs = []
} = {}) {
  const hasPRs = Array.isArray(newPRs) && newPRs.length > 0;
  const eyebrow = hasPRs ? tr('workout:resultCard.eyebrowPr') : tr('workout:resultCard.eyebrowDone');
  const headline = !hasPRs
    ? tr('workout:resultCard.done')
    : newPRs.length === 1
      ? tr('workout:resultCard.onePr')
      : tr('workout:resultCard.manyPrs', { count: newPRs.length });
  const title = (workoutName || '').trim() || tr('workout:resultCard.session');

  const prLines = hasPRs
    ? newPRs.slice(0, 3).map((p) => {
        const rawName = exerciseName(p?.exerciseName) || tr('workout:resultCard.exercise');
        return {
          name: rawName.length > 28 ? `${rawName.slice(0, 26)}…` : rawName,
          value: p?.isTimed ? `${p.duration}s` : `${p?.e1RM ?? 0} kg`,
          sub: p?.isTimed ? tr('workout:resultCard.bestTime') : tr('workout:resultCard.est1rm')
        };
      })
    : [];

  const stats = [
    { label: tr('workout:resultCard.timeCaps'), value: `${durationMinutes}`, unit: 'min' },
    { label: tr('workout:resultCard.setsCaps'), value: `${totalSetsCompleted}`, unit: '' },
    { label: tr('workout:resultCard.volumeCaps'), value: `${totalVolumeKg}`, unit: 'kg' }
  ];

  return { hasPRs, eyebrow, headline, title, prLines, stats };
}

/** Desenha a hierarquia comum (título, herói e linha inferior), para cartão opaco ou sticker. */
function drawWorkoutHierarchy(ctx, content, totalVolumeKg, { width, height, isStory, ink, sub, faint, showLogo, logo }) {
  if (showLogo) {
    drawHeader(ctx, logo);
  } else {
    const topY = isStory ? 156 : 94;
    const brandSize = isStory ? 30 : 26;
    text(ctx, 'AB Fitness', PAD, topY, { size: brandSize, weight: 700, color: ink });
    text(ctx, shortDatePt(new Date()), width - PAD, topY, { size: brandSize, weight: 600, color: sub, align: 'right' });
  }

  const eyebrowText = content.hasPRs ? tr('workout:resultCard.prCaps') : tr('workout:resultCard.doneCaps');
  const statsVol = formatVolume(totalVolumeKg);
  const statCols = [
    [tr('workout:resultCard.time'), `${content.stats[0].value} min`],
    [tr('workout:resultCard.sets'), content.stats[1].value],
    // Sem recorde o volume já é o herói: não o repetir em baixo
    ...(content.hasPRs ? [[tr('workout:resultCard.volume'), `${statsVol.value} ${statsVol.unit}`]] : [])
  ];

  if (isStory) {
    text(ctx, eyebrowText, PAD, 330, { size: 30, weight: 700, color: sub, spacing: 3 });
    const titleLines = wrapText(ctx, content.title, width - PAD * 2, 2, `700 64px ${FONT}`);
    titleLines.forEach((line, i) => text(ctx, line, PAD, 420 + i * 78, { size: 64, weight: 700, color: ink }));

    const heroTop = 420 + titleLines.length * 78 + 170;
    if (content.hasPRs) {
      const [main, ...rest] = content.prLines;
      text(ctx, main.name, PAD, heroTop, { size: 44, weight: 600, color: sub });
      const [num, unit = ''] = main.value.split(' ');
      text(ctx, num, PAD, heroTop + 230, { size: 250, weight: 800, color: ink });
      ctx.font = `800 250px ${FONT}`;
      const w = ctx.measureText(num).width;
      text(ctx, unit || 's', PAD + w + 20, heroTop + 230, { size: 80, weight: 600, color: ink });
      text(ctx, main.sub, PAD, heroTop + 300, { size: 34, weight: 600, color: sub });
      rest.forEach((pr, i) => {
        const y = heroTop + 400 + i * 70;
        text(ctx, pr.name, PAD, y, { size: 38, weight: 600, color: ink });
        text(ctx, pr.value, width - PAD, y, { size: 38, weight: 700, color: ink, align: 'right' });
      });
    } else {
      text(ctx, tr('workout:resultCard.volumeLifted'), PAD, heroTop, { size: 40, weight: 600, color: sub });
      text(ctx, statsVol.value, PAD, heroTop + 250, { size: 280, weight: 800, color: ink });
      ctx.font = `800 280px ${FONT}`;
      const w = ctx.measureText(statsVol.value).width;
      text(ctx, statsVol.unit, PAD + w + 20, heroTop + 250, { size: 90, weight: 600, color: ink });
    }

    drawStatRow(ctx, statCols, height - 420, { labelColor: sub, valueColor: ink });
  } else {
    text(ctx, eyebrowText, PAD, 196, { size: 26, weight: 700, color: sub, spacing: 3 });
    const titleLines = wrapText(ctx, content.title, width - PAD * 2, 2, `700 52px ${FONT}`);
    titleLines.forEach((line, i) => text(ctx, line, PAD, 262 + i * 62, { size: 52, weight: 700, color: ink }));

    const heroTop = 262 + titleLines.length * 62 + 54;
    if (content.hasPRs) {
      const [main, ...rest] = content.prLines;
      text(ctx, main.name, PAD, heroTop, { size: 34, weight: 600, color: sub });
      const [num, unit = ''] = main.value.split(' ');
      text(ctx, num, PAD, heroTop + 148, { size: 168, weight: 800, color: ink });
      ctx.font = `800 168px ${FONT}`;
      const w = ctx.measureText(num).width;
      text(ctx, unit || 's', PAD + w + 16, heroTop + 148, { size: 58, weight: 600, color: ink });
      text(ctx, main.sub, PAD, heroTop + 198, { size: 28, weight: 600, color: sub });
      const maxSecondary = titleLines.length > 1 ? 1 : 2;
      rest.slice(0, maxSecondary).forEach((pr, i) => {
        const y = heroTop + 258 + i * 50;
        text(ctx, pr.name, PAD, y, { size: 32, weight: 600, color: ink });
        text(ctx, pr.value, width - PAD, y, { size: 32, weight: 700, color: ink, align: 'right' });
      });
    } else {
      text(ctx, tr('workout:resultCard.volumeLifted'), PAD, heroTop, { size: 34, weight: 600, color: sub });
      text(ctx, statsVol.value, PAD, heroTop + 168, { size: 196, weight: 800, color: ink });
      ctx.font = `800 196px ${FONT}`;
      const w = ctx.measureText(statsVol.value).width;
      text(ctx, statsVol.unit, PAD + w + 18, heroTop + 168, { size: 66, weight: 600, color: ink });
    }

    drawStatRow(ctx, statCols, height - 210, { labelColor: sub, valueColor: ink });
  }

  drawFooter(ctx, { color: faint });
}

async function drawHeroCard(content, totalVolumeKg, aspectRatio) {
  const { canvas, ctx, logo, width, height, isStory } = await createShareCard({ aspectRatio });
  paintBackground(ctx, { glowY: isStory ? 820 : 420 });
  drawWorkoutHierarchy(ctx, content, totalVolumeKg, {
    width,
    height,
    isStory,
    ink: WHITE,
    sub: MUTED,
    faint: FAINT,
    showLogo: true,
    logo
  });
  return canvasToBlob(canvas);
}

/**
 * Desenha um sticker transparente alinhado ao estilo "Percurso" da corrida:
 * sem caixas nem cartão de fundo, mesma hierarquia tipográfica com sombra suave.
 */
async function drawTransparentSticker(content, totalVolumeKg, config, aspectRatio) {
  const { canvas, ctx, width, height, isStory } = await createShareCard({ aspectRatio });
  ctx.clearRect(0, 0, width, height);
  ctx.shadowColor = config.shadow;
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 2;

  drawWorkoutHierarchy(ctx, content, totalVolumeKg, {
    width,
    height,
    isStory,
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

/** Desenha o card no formato pedido por `variant` e `options.aspectRatio` ('story' ou 'feed'). */
export async function buildWorkoutResultCard(params, variant = 'card', options = {}) {
  const content = buildWorkoutCardContent(params);
  const config = VARIANTS[variant] || VARIANTS.card;
  const aspectRatio = options?.aspectRatio || params?.aspectRatio || 'story';
  if (!config.transparent) return drawHeroCard(content, params?.totalVolumeKg, aspectRatio);
  return drawTransparentSticker(content, params?.totalVolumeKg, config, aspectRatio);
}

/** Partilha nativa (Instagram Stories/WhatsApp) com fallback para download. */
export async function shareWorkoutResultCard(blob, { hasPRs = false } = {}) {
  return shareImageBlob(blob, hasPRs ? 'ab-fitness-novo-recorde.png' : 'ab-fitness-treino.png');
}

/** Copia a imagem diretamente para a área de transferência (colar no editor de Stories). Devolve `true` em sucesso. */
export async function copyWorkoutResultCardToClipboard(blob) {
  if (!blob || !navigator.clipboard || !window.ClipboardItem) return false;
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}
