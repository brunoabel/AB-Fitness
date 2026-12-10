/**
 * streakResultCard.js · Cartão de partilha da sequência (AB Fitness).
 * Mesma linguagem do cartão da corrida (utils/shareCardKit.js): fogo desenhado a branco, o número de dias
 * como herói e o nome do marco. Story 1080x1920 ou Feed 1080x1080.
 */
import {
  FONT,
  MUTED,
  createShareCard,
  paintBackground,
  drawHeader,
  drawFooter,
  text,
  wrapText,
  canvasToBlob,
  shareImageBlob
} from './shareCardKit.js';
import { tr } from '../i18n/tr.js';

/** Chama desenhada em coordenadas normalizadas (-1..1), centrada em (cx, cy) com raio `r`. */
function drawFlame(ctx, cx, cy, r) {
  const P = (x, y) => [cx + x * r, cy + y * r];
  const shape = (pts) => {
    ctx.beginPath();
    ctx.moveTo(...P(0, 1));
    pts.forEach((c) => ctx.bezierCurveTo(...P(c[0], c[1]), ...P(c[2], c[3]), ...P(c[4], c[5])));
    ctx.closePath();
  };
  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.45)';
  ctx.shadowBlur = r * 0.35;
  ctx.fillStyle = '#ffffff';
  // Chama com a ponta principal e uma língua mais pequena à esquerda (sem ela parecia uma gota)
  shape([
    [-0.6, 1, -0.9, 0.55, -0.62, 0.05],
    [-0.5, -0.2, -0.42, -0.35, -0.46, -0.62],
    [-0.26, -0.46, -0.14, -0.3, -0.08, -0.12],
    [-0.06, -0.5, 0.04, -0.8, 0.12, -1],
    [0.36, -0.7, 0.86, -0.25, 0.68, 0.35],
    [0.58, 0.8, 0.32, 1, 0, 1]
  ]);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Núcleo escuro: dá a forma de chama em vez de uma gota
  ctx.fillStyle = '#0b1424';
  ctx.beginPath();
  ctx.moveTo(...P(0.02, 0.9));
  ctx.bezierCurveTo(...P(-0.26, 0.9), ...P(-0.34, 0.66), ...P(-0.22, 0.46));
  ctx.bezierCurveTo(...P(-0.12, 0.3), ...P(0.02, 0.22), ...P(0.06, 0.02));
  ctx.bezierCurveTo(...P(0.2, 0.2), ...P(0.36, 0.42), ...P(0.3, 0.64));
  ctx.bezierCurveTo(...P(0.25, 0.82), ...P(0.14, 0.9), ...P(0.02, 0.9));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Desenha o cartão da sequência e devolve o PNG como Blob. `tier` mantém-se por compatibilidade. */
export async function buildStreakResultCard({ streakDays, title, aspectRatio = 'story' } = {}) {
  const days = Math.max(0, Math.round(Number(streakDays) || 0));
  const { canvas, ctx, logo, width, height, isStory } = await createShareCard({ aspectRatio });
  paintBackground(ctx, { glowY: isStory ? 760 : 440 });
  drawHeader(ctx, logo);

  const cx = width / 2;
  const daysUnit = days === 1 ? tr('system:share.dayRow') : tr('system:share.daysRow');

  if (isStory) {
    drawFlame(ctx, cx, 520, 150);
    text(ctx, String(days), cx, 1040, { size: 380, weight: 800, align: 'center' });
    text(ctx, daysUnit, cx, 1140, { size: 52, weight: 600, color: MUTED, align: 'center' });
    if (title) {
      const lines = wrapText(ctx, title, width - 200, 2, `700 64px ${FONT}`);
      lines.forEach((line, i) => text(ctx, line, cx, 1330 + i * 80, { size: 64, weight: 700, align: 'center' }));
    }
    text(ctx, tr('system:share.noMiss'), cx, height - 230, { size: 34, weight: 600, color: MUTED, align: 'center' });
  } else {
    drawFlame(ctx, cx, 290, 95);
    text(ctx, String(days), cx, 635, { size: 255, weight: 800, align: 'center' });
    text(ctx, daysUnit, cx, 710, { size: 40, weight: 600, color: MUTED, align: 'center' });
    if (title) {
      const lines = wrapText(ctx, title, width - 180, 1, `700 50px ${FONT}`);
      lines.forEach((line, i) => text(ctx, line, cx, 815 + i * 62, { size: 50, weight: 700, align: 'center' }));
    }
    text(ctx, tr('system:share.noMiss'), cx, 925, { size: 28, weight: 600, color: MUTED, align: 'center' });
  }

  drawFooter(ctx);
  return canvasToBlob(canvas);
}

/** Partilha pela folha do sistema; no computador descarrega a imagem. */
export async function shareStreakResultCard(blob, { streakDays = 0 } = {}) {
  return shareImageBlob(blob, `ab-fitness-sequencia-${streakDays}-dias.png`);
}
