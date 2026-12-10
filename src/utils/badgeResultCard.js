/**
 * badgeResultCard.js · Cartão de partilha de uma conquista (AB Fitness).
 * Mesma linguagem do cartão da corrida (utils/shareCardKit.js): medalha desenhada com fita, aro metálico
 * pelo nível (ouro, prata, bronze) e estrela, o nome em grande e a descrição.
 * Story 1080x1920 ou Feed 1080x1080.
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
  shareImageBlob,
  shortDatePt
} from './shareCardKit.js';
import { tr } from '../i18n/tr.js';

const TIER = {
  gold: { label: tr('system:share.gold'), light: '#f3e3a8', dark: '#9c8545' },
  silver: { label: tr('system:share.silver'), light: '#f1f3f6', dark: '#8b939e' },
  bronze: { label: 'Bronze', light: '#e2cdbd', dark: '#7f6656' }
};

function starPath(ctx, cx, cy, outer, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawMedal(ctx, cx, cy, r, tier) {
  const t = TIER[tier] || TIER.silver;

  // Fita: duas tiras navy com um filete branco, por trás da medalha
  [[-1, '#1d3557'], [1, '#22406a']].forEach(([side, color]) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx + side * r * 0.18, cy - r * 2.05);
    ctx.lineTo(cx + side * r * 0.78, cy - r * 2.05);
    ctx.lineTo(cx + side * r * 0.42, cy - r * 0.55);
    ctx.lineTo(cx - side * r * 0.12, cy - r * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx + side * r * 0.48, cy - r * 2.05);
    ctx.lineTo(cx + side * r * 0.15, cy - r * 0.55);
    ctx.stroke();
    ctx.restore();
  });

  // Aro metálico
  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.28)';
  ctx.shadowBlur = r * 0.5;
  const ring = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  ring.addColorStop(0, t.light);
  ring.addColorStop(0.5, t.dark);
  ring.addColorStop(1, t.light);
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Face
  const face = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r * 0.84);
  face.addColorStop(0, '#16243a');
  face.addColorStop(1, '#05080f');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.74, 0, Math.PI * 2);
  ctx.stroke();

  // Estrela no metal do nível
  const star = ctx.createLinearGradient(cx, cy - r * 0.45, cx, cy + r * 0.45);
  star.addColorStop(0, t.light);
  star.addColorStop(1, t.dark);
  ctx.fillStyle = star;
  starPath(ctx, cx, cy + r * 0.03, r * 0.44, r * 0.19);
  ctx.fill();
}

/** Desenha o cartão da conquista e devolve o PNG como Blob. `badge`: { title, desc, tier }. */
export async function buildBadgeResultCard(badge, options = {}) {
  const aspectRatio = options?.aspectRatio || badge?.aspectRatio || 'story';
  const { canvas, ctx, logo, width, height, isStory } = await createShareCard({ aspectRatio });
  paintBackground(ctx, { glowY: isStory ? 700 : 380 });
  drawHeader(ctx, logo);

  const cx = width / 2;
  const tier = TIER[badge?.tier] ? badge.tier : 'silver';

  if (isStory) {
    drawMedal(ctx, cx, 760, 230, tier);
    text(ctx, tr('system:share.badge', { a: TIER[tier].label.toLowerCase() }), cx, 1100, { size: 36, weight: 600, color: MUTED, align: 'center' });
    const titleLines = wrapText(ctx, badge?.title || tr('system:share.newBadge'), width - 180, 2, `700 84px ${FONT}`);
    titleLines.forEach((line, i) => text(ctx, line, cx, 1210 + i * 100, { size: 84, weight: 700, align: 'center' }));

    const descTop = 1210 + titleLines.length * 100 + 30;
    wrapText(ctx, badge?.desc || '', width - 220, 3, `500 40px ${FONT}`).forEach((line, i) =>
      text(ctx, line, cx, descTop + i * 56, { size: 40, weight: 500, color: MUTED, align: 'center' })
    );

    text(ctx, tr('system:share.unlocked', { a: shortDatePt(new Date()) }), cx, height - 230, { size: 32, weight: 600, color: MUTED, align: 'center' });
  } else {
    drawMedal(ctx, cx, 420, 128, tier);
    text(ctx, tr('system:share.badge', { a: TIER[tier].label.toLowerCase() }), cx, 618, { size: 30, weight: 600, color: MUTED, align: 'center' });
    const titleLines = wrapText(ctx, badge?.title || tr('system:share.newBadge'), width - 180, 2, `700 60px ${FONT}`);
    titleLines.forEach((line, i) => text(ctx, line, cx, 696 + i * 72, { size: 60, weight: 700, align: 'center' }));

    const descTop = 696 + titleLines.length * 72 + 16;
    wrapText(ctx, badge?.desc || '', width - 220, 2, `500 32px ${FONT}`).forEach((line, i) =>
      text(ctx, line, cx, descTop + i * 44, { size: 32, weight: 500, color: MUTED, align: 'center' })
    );

    text(ctx, tr('system:share.unlocked', { a: shortDatePt(new Date()) }), cx, height - 114, { size: 26, weight: 600, color: MUTED, align: 'center' });
  }

  drawFooter(ctx);
  return canvasToBlob(canvas);
}

/** Partilha pela folha do sistema; no computador descarrega a imagem. */
export async function shareBadgeResultCard(blob, badge) {
  const slug = String(badge?.title || 'conquista').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return shareImageBlob(blob, `ab-fitness-${slug || 'conquista'}.png`);
}
