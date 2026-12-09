/**
 * Base comum dos cartões de partilha (treino, sequência, conquista, evolução, bloco), com a mesma
 * linguagem do cartão da corrida (src/components/share/runShareCanvas.js): fundo preto com brilho navy,
 * logo AB e data no topo, um número grande como herói e abfitness.app no fundo.
 * Formatos: Story 1080x1920 e Feed 1080x1080.
 */

import { tr } from '../i18n/tr.js';

export const CARD_W = 1080;
export const CARD_H = 1920;
export const CARD_FEED_H = 1080;
export const PAD = 80;
export const FONT = '"Plus Jakarta Sans", Inter, system-ui, sans-serif';
export const WHITE = '#ffffff';
export const MUTED = 'rgba(255,255,255,0.62)';
export const FAINT = 'rgba(255,255,255,0.42)';
/** Rodapé de marca dos cartões partilhados: site + Instagram oficial, para quem vê o Story encontrar a conta. */
export const BRAND_FOOTER = 'abfitness.app  ·  @abfitness_app';

/** Devolve as dimensões do cartão para `'story'` (9:16) ou `'feed'`/`'post'` (1:1). */
export function getCardDimensions(aspectRatio = 'story') {
  const isFeed = aspectRatio === 'feed' || aspectRatio === 'post';
  return {
    width: CARD_W,
    height: isFeed ? CARD_FEED_H : CARD_H,
    isStory: !isFeed
  };
}

/** "1 dez 2026" (mês curto no idioma da app) */
export function shortDatePt(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  return `${d.getDate()} ${tr(`common:monthsShort.${d.getMonth()}`)} ${d.getFullYear()}`;
}

/** 6840 kg -> "6,8 t" ("6.8 t" em inglês); abaixo de 1000 kg fica em kg ("840 kg"). */
export function formatVolume(kg) {
  const n = Math.max(0, Number(kg) || 0);
  if (n >= 1000) return { value: (n / 1000).toLocaleString(tr('common:localeTag'), { minimumFractionDigits: 1, maximumFractionDigits: 1 }), unit: 't' };
  return { value: String(Math.round(n)), unit: 'kg' };
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Cria o canvas e carrega o logo e os tipos de letra. */
export async function createShareCard({ aspectRatio = 'story' } = {}) {
  try {
    if (document.fonts?.load) {
      await Promise.all([document.fonts.load(`700 100px ${FONT}`), document.fonts.load(`600 40px ${FONT}`)]);
    }
  } catch { /* tipo de letra do sistema */ }
  const { width, height, isStory } = getCardDimensions(aspectRatio);
  const logo = await loadImage('/ab-logo.png');
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d'), logo, width, height, isStory };
}

export function paintBackground(ctx, { glowY, width = ctx.canvas.width, height = ctx.canvas.height } = {}) {
  const gy = glowY ?? height * 0.36;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width / 2, gy, 40, width / 2, gy, width * 0.95);
  glow.addColorStop(0, 'rgba(29,53,87,0.8)');
  glow.addColorStop(0.55, 'rgba(29,53,87,0.2)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
}

/** Logo AB + "AB Fitness" à esquerda e a data à direita. */
export function drawHeader(ctx, logo, { date = new Date(), top, size } = {}) {
  const w = ctx.canvas.width;
  const isStory = ctx.canvas.height > 1200;
  const topY = top ?? (isStory ? 120 : 64);
  const iconSize = size ?? (isStory ? 72 : 60);
  const fontSize = isStory ? 30 : 26;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(PAD, topY, iconSize, iconSize, iconSize * 0.24);
  ctx.fillStyle = '#000000';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.clip();
  if (logo) ctx.drawImage(logo, PAD, topY, iconSize, iconSize);
  ctx.restore();
  ctx.textBaseline = 'middle';
  text(ctx, 'AB Fitness', PAD + iconSize + 23, topY + iconSize / 2, { size: fontSize, weight: 700 });
  text(ctx, shortDatePt(date), w - PAD, topY + iconSize / 2, { size: fontSize, weight: 600, color: MUTED, align: 'right' });
  ctx.textBaseline = 'alphabetic';
}

export function drawFooter(ctx, { color = FAINT } = {}) {
  const isStory = ctx.canvas.height > 1200;
  text(ctx, BRAND_FOOTER, ctx.canvas.width / 2, ctx.canvas.height - (isStory ? 80 : 42), {
    size: isStory ? 26 : 22,
    weight: 600,
    color,
    align: 'center'
  });
}

export function text(ctx, value, x, y, { size = 32, weight = 700, color = WHITE, align = 'left', spacing = 0 } = {}) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(value, x, y);
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

/** Quebra o texto em até `maxLines` linhas que cabem em `maxWidth` (com reticências na última se faltar espaço). */
export function wrapText(ctx, value, maxWidth, maxLines, font) {
  ctx.font = font;
  const words = String(value || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(next).width <= maxWidth || !line) {
      line = next;
      continue;
    }
    lines.push(line);
    line = words[i];
    if (lines.length === maxLines - 1) {
      const rest = words.slice(i).join(' ');
      let last = rest;
      while (last.length > 1 && ctx.measureText(`${last}...`).width > maxWidth) last = last.slice(0, -1);
      lines.push(last === rest ? rest : `${last.trimEnd()}...`);
      return lines;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Linha de números: cada coluna com rótulo pequeno e valor grande. */
export function drawStatRow(
  ctx,
  cols,
  top,
  { labelSize, valueSize, gap, labelColor = MUTED, valueColor = WHITE } = {}
) {
  if (!Array.isArray(cols) || cols.length === 0) return;
  const w = ctx.canvas.width;
  const isStory = ctx.canvas.height > 1200;
  const lSize = labelSize ?? (isStory ? 32 : 28);
  const vSize = valueSize ?? (isStory ? 76 : 62);
  const rowGap = gap ?? (isStory ? 84 : 70);
  const colW = (w - PAD * 2) / cols.length;
  cols.forEach(([label, value], i) => {
    text(ctx, label, PAD + colW * i, top, { size: lSize, weight: 600, color: labelColor });
    text(ctx, value, PAD + colW * i, top + rowGap, { size: vSize, weight: 700, color: valueColor });
  });
}

export function canvasToBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/**
 * Partilha a imagem pela folha do sistema (Instagram, WhatsApp, Guardar imagem, Copiar).
 * Sem partilha de ficheiros (computador), descarrega o PNG.
 */
export async function shareImageBlob(blob, fileName = 'ab-fitness.png') {
  if (!blob) return 'failed';
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
