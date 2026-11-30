/**
 * blockReportCard.js — Relatório Partilhável de Bloco (9:16 OLED + Stickers Transparentes)
 * Gera uma imagem PNG 1080x1920 para Instagram Stories / WhatsApp com consistência,
 * tonelagem, distância de corrida e top evoluções de e1RM no bloco.
 */

const W = 1080;
const H = 1920;
const NAVY = '#2B4A7A';

const VARIANTS = {
  card: { transparent: false },
  'sticker-white': { transparent: true, ink: '#ffffff', sub: 'rgba(255,255,255,0.75)', shadow: 'rgba(0,0,0,0.65)' },
  'sticker-dark': { transparent: true, ink: '#0a0a0c', sub: 'rgba(10,10,12,0.75)', shadow: 'rgba(255,255,255,0.55)' }
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function label(ctx, text, x, y, { size = 26, weight = 700, color = '#a1a1aa', align = 'left' } = {}) {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function formatTonnage(kg) {
  const n = Math.round(Number(kg) || 0);
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace('.', ',')} t`;
  return `${n} kg`;
}

export function buildBlockReportCardContent(report) {
  if (!report || !report.block) return null;
  const { block, workoutsCompleted, totalVolumeKg, totalRunKm, consistencyPct, currentWeek, totalWeeks, isFinished, topProgressions } = report;

  const eyebrow = 'AB FITNESS · RELATÓRIO DE BLOCO';
  const headline = block.title;
  const subline = isFinished
    ? `${totalWeeks} semanas concluídas · ${block.badge || 'Protocolo'}`
    : `Semana ${currentWeek} de ${totalWeeks} · ${block.badge || 'Em curso'}`;

  const stats = [
    { label: 'TREINOS', value: String(workoutsCompleted) },
    { label: 'CONSISTÊNCIA', value: `${consistencyPct}%` },
    { label: 'TONELAGEM', value: formatTonnage(totalVolumeKg) }
  ];
  if (totalRunKm > 0) {
    stats[2] = { label: 'CORRIDA', value: `${String(totalRunKm).replace('.', ',')} km` };
  }

  const progressions = (topProgressions || []).slice(0, 3).map((p) => ({
    name: p.exerciseName.length > 26 ? `${p.exerciseName.slice(0, 24)}…` : p.exerciseName,
    delta: `+${String(p.deltaKg).replace('.', ',')} kg (+${p.deltaPct}%)`,
    peak: `${String(p.best1RM).replace('.', ',')} kg`
  }));

  return { eyebrow, headline, subline, stats, progressions, totalVolumeText: formatTonnage(totalVolumeKg), totalRunKm };
}

function drawOpaqueCard(ctx, content) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b0d12');
  bg.addColorStop(1, '#040507');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W / 2, 280, 40, W / 2, 280, 620);
  glow.addColorStop(0, 'rgba(43, 74, 122, 0.28)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 960);

  label(ctx, content.eyebrow, W / 2, 160, { size: 26, weight: 800, color: '#c9d6ef', align: 'center' });
  label(ctx, content.headline, W / 2, 255, { size: 58, weight: 900, color: '#ffffff', align: 'center' });
  label(ctx, content.subline, W / 2, 315, { size: 30, weight: 600, color: 'rgba(255,255,255,0.65)', align: 'center' });

  let y = 440;
  const segW = (W - 140) / 3;
  content.stats.forEach((s, i) => {
    const cx = 70 + segW * i + segW / 2;
    label(ctx, s.label, cx, y, { size: 22, weight: 700, color: '#71717a', align: 'center' });
    label(ctx, s.value, cx, y + 66, { size: 48, weight: 900, color: '#ffffff', align: 'center' });
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(70 + segW * i, y - 24);
      ctx.lineTo(70 + segW * i, y + 60);
      ctx.stroke();
    }
  });

  y += 190;

  if (content.progressions.length > 0) {
    label(ctx, 'EVOLUÇÃO DE FORÇA (1RM EST.)', 85, y, { size: 22, weight: 700, color: '#71717a' });
    y += 42;
    content.progressions.forEach((p) => {
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      roundRect(ctx, 80, y, W - 160, 140, 26);
      ctx.fill();
      ctx.strokeStyle = `${NAVY}90`;
      ctx.lineWidth = 2;
      roundRect(ctx, 80, y, W - 160, 140, 26);
      ctx.stroke();

      label(ctx, p.name, 115, y + 58, { size: 34, weight: 800, color: '#ffffff' });
      label(ctx, `Pico: ${p.peak}`, 115, y + 102, { size: 24, weight: 600, color: '#a1a1aa' });
      label(ctx, p.delta, W - 115, y + 84, { size: 36, weight: 900, color: '#34d399', align: 'right' });
      y += 162;
    });
  } else {
    label(ctx, 'VOLUME ACUMULADO', W / 2, y + 40, { size: 24, weight: 700, color: '#71717a', align: 'center' });
    label(ctx, content.totalVolumeText, W / 2, y + 120, { size: 72, weight: 900, color: '#ffffff', align: 'center' });
  }

  label(ctx, 'Consistência · Progressão Real', W / 2, H - 140, { size: 24, weight: 600, color: 'rgba(255,255,255,0.35)', align: 'center' });
  label(ctx, 'www.abfitness.app', W / 2, H - 90, { size: 28, weight: 800, color: 'rgba(255,255,255,0.55)', align: 'center' });
}

function drawTransparentSticker(ctx, content, { ink, sub, shadow }) {
  ctx.clearRect(0, 0, W, H);
  ctx.shadowColor = shadow;
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;

  const top = H / 2 - 380;
  label(ctx, 'AB FITNESS · BLOCO', W / 2, top, { size: 30, weight: 900, color: ink, align: 'center' });
  label(ctx, content.headline, W / 2, top + 90, { size: 54, weight: 900, color: ink, align: 'center' });
  label(ctx, content.subline, W / 2, top + 150, { size: 28, weight: 700, color: sub, align: 'center' });

  const segW = (W - 140) / 3;
  const y = top + 270;
  content.stats.forEach((s, i) => {
    const cx = 70 + segW * i + segW / 2;
    label(ctx, s.label, cx, y, { size: 22, weight: 700, color: sub, align: 'center' });
    label(ctx, s.value, cx, y + 64, { size: 46, weight: 900, color: ink, align: 'center' });
  });

  if (content.progressions[0]) {
    const topEx = content.progressions[0];
    label(ctx, `${topEx.name}  ${topEx.delta}`, W / 2, y + 190, { size: 34, weight: 800, color: ink, align: 'center' });
  }

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

export async function buildBlockReportCard(report, variant = 'card') {
  const content = buildBlockReportCardContent(report);
  if (!content) return null;
  const config = VARIANTS[variant] || VARIANTS.card;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  if (config.transparent) drawTransparentSticker(ctx, content, config);
  else drawOpaqueCard(ctx, content);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export async function shareBlockReportCard(blob, title = 'Relatório de Bloco — AB Fitness') {
  if (!blob) return;
  const file = new File([blob], 'ab-fitness-bloco.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ab-fitness-bloco-${Date.now()}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
