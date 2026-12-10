/**
 * Cartão de partilha da corrida (1080x1920 Story ou 1080x1080 Feed), em três estilos:
 * - 'photo': foto do atleta com os números por cima e o percurso pequeno num canto;
 * - 'route': fundo transparente, percurso grande e números, para colar por cima de qualquer foto no Story;
 * - 'card':  fundo preto com brilho navy, percurso grande e números grandes.
 * O mesmo canvas serve de pré-visualização e de imagem final (não há duas versões a divergir).
 */
import { formatDuration, formatPace } from '../../utils/runningService.js';
import { tr, decimalMark } from '../../i18n/tr.js';

export const SHARE_STYLES = [
  { id: 'photo', label: tr('system:runCard.photo') },
  { id: 'route', label: tr('system:runCard.route') },
  { id: 'card', label: tr('system:runCard.card') }
];

const WHITE = '#ffffff';
const MUTED = 'rgba(255,255,255,0.62)';
const FAINT = 'rgba(255,255,255,0.42)';
const FONT = '"Plus Jakarta Sans", Inter, system-ui, sans-serif';

/* ------------------------------------------------------------------ */
/* Lógica pura (testada em runShareCanvas.test.js)                     */
/* ------------------------------------------------------------------ */

/** "Corrida da manhã" a partir da hora de início. */
export function autoRunTitle(date) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const h = d.getHours();
  if (h < 5) return tr('system:runCard.night');
  if (h < 12) return tr('system:runCard.morning');
  if (h < 14) return tr('system:runCard.lunch');
  if (h < 19) return tr('system:runCard.afternoon');
  return tr('system:runCard.evening');
}

/** "1 dez 2026" */
export function formatShareDate(date) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : null;
  if (!d) return '';
  return `${d.getDate()} ${tr(`common:monthsShort.${d.getMonth()}`)} ${d.getFullYear()}`;
}

/** "5,24" (vírgula decimal, 2 casas) */
export function formatDistancePt(km) {
  const n = Math.max(0, Number(km) || 0);
  return n.toFixed(2).replace('.', decimalMark());
}

/** Ritmo só faz sentido a partir de 200 m: abaixo disso o GPS dá valores sem significado. */
export function shareStats({ distanceKm, durationSeconds, avgPaceSeconds }) {
  const km = Math.max(0, Number(distanceKm) || 0);
  const secs = Math.max(0, Number(durationSeconds) || 0);
  const paceSecs = Number(avgPaceSeconds) > 0 ? Number(avgPaceSeconds) : km > 0 ? secs / km : 0;
  const paceValid = km >= 0.2 && paceSecs > 0;
  return {
    distance: formatDistancePt(km),
    time: formatDuration(secs),
    pace: paceValid ? formatPace(paceSecs, '') : null
  };
}

/** Percurso real (pelo menos 2 pontos com coordenadas válidas). Nunca se desenha um percurso inventado. */
export function realRoute(coordinates) {
  if (!Array.isArray(coordinates)) return [];
  return coordinates.filter((p) => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)));
}

/**
 * Projeta o percurso numa caixa, mantendo a proporção real (longitude corrigida pelo cosseno da latitude)
 * e centrado. Devolve os pontos em pixels, ou null se não houver percurso.
 */
export function projectRoute(coordinates, x, y, w, h) {
  const pts = realRoute(coordinates);
  if (pts.length < 2) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of pts) {
    const lat = Number(p.lat);
    const lng = Number(p.lng);
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }
  const midLat = ((minLat + maxLat) / 2) * (Math.PI / 180);
  const kx = Math.cos(midLat);
  const spanX = Math.max((maxLng - minLng) * kx, 1e-6);
  const spanY = Math.max(maxLat - minLat, 1e-6);
  const scale = Math.min(w / spanX, h / spanY);
  const offX = x + (w - spanX * scale) / 2;
  const offY = y + (h - spanY * scale) / 2;
  return pts.map((p) => ({
    x: offX + (Number(p.lng) - minLng) * kx * scale,
    y: offY + (maxLat - Number(p.lat)) * scale
  }));
}

/* ------------------------------------------------------------------ */
/* Desenho                                                             */
/* ------------------------------------------------------------------ */

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function ensureFonts() {
  try {
    if (typeof document !== 'undefined' && document.fonts?.load) {
      await Promise.all([
        document.fonts.load(`700 100px ${FONT}`),
        document.fonts.load(`600 40px ${FONT}`)
      ]);
    }
  } catch { /* usa o tipo de letra do sistema */ }
}

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}...`).width > maxWidth) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

function drawBrand(ctx, logo, x, y, size) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, size * 0.24);
  ctx.fillStyle = '#000000';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.clip();
  if (logo) ctx.drawImage(logo, x, y, size, size);
  ctx.restore();
  ctx.fillStyle = WHITE;
  ctx.font = `700 ${Math.round(size * 0.42)}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('AB Fitness', x + size + size * 0.32, y + size / 2);
  ctx.textBaseline = 'alphabetic';
}

function drawRoute(ctx, points, { width, glow }) {
  if (!points) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  if (glow) {
    ctx.shadowColor = 'rgba(255,255,255,0.45)';
    ctx.shadowBlur = width * 2.2;
  }
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Início: anel; fim: ponto cheio
  const start = points[0];
  const end = points[points.length - 1];
  ctx.lineWidth = Math.max(3, width * 0.45);
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.arc(start.x, start.y, width * 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.arc(end.x, end.y, width * 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Bloco de números: distância grande e, por baixo, ritmo e tempo. Devolve nada; desenha a partir de `top`. */
function drawStats(ctx, stats, { x, top, width, big, compact }) {
  const label = (text, lx, ly, size) => {
    ctx.fillStyle = MUTED;
    ctx.font = `600 ${size}px ${FONT}`;
    ctx.fillText(text, lx, ly);
  };
  const value = (text, vx, vy, size) => {
    ctx.fillStyle = WHITE;
    ctx.font = `700 ${size}px ${FONT}`;
    ctx.fillText(text, vx, vy);
  };

  if (compact) {
    // Feed 1:1: os três números numa linha
    const cols = [
      [tr('system:runCard.distance'), `${stats.distance} km`],
      ...(stats.pace ? [[tr('system:runCard.pace'), stats.pace]] : []),
      [tr('system:runCard.time'), stats.time]
    ];
    const colW = width / cols.length;
    cols.forEach(([l, v], i) => {
      label(l, x + colW * i, top, 30);
      value(v, x + colW * i, top + 84, 68);
    });
    return;
  }

  label(tr('system:runCard.distance'), x, top, 34);
  ctx.fillStyle = WHITE;
  ctx.font = `700 ${big}px ${FONT}`;
  ctx.fillText(stats.distance, x, top + big * 0.95);
  const dw = ctx.measureText(stats.distance).width;
  ctx.font = `600 ${Math.round(big * 0.34)}px ${FONT}`;
  ctx.fillText('km', x + dw + 18, top + big * 0.95);

  const rowTop = top + big * 0.95 + 110;
  const cols = [...(stats.pace ? [[tr('system:runCard.pace'), stats.pace]] : []), [tr('system:runCard.time'), stats.time]];
  const colW = width / 2;
  cols.forEach(([l, v], i) => {
    label(l, x + colW * i, rowTop, 32);
    value(v, x + colW * i, rowTop + 84, 76);
  });
}

function drawCover(ctx, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, (w - img.width * scale) / 2, (h - img.height * scale) / 2, img.width * scale, img.height * scale);
}

/**
 * Gera o canvas. `photoUrl` só é usado no estilo 'photo'; sem foto, o estilo 'photo' desenha o fundo do 'card'.
 */
export async function generateRunShareCanvas({
  style = 'card',
  aspectRatio = 'story',
  photoUrl = null,
  title,
  date,
  coordinates,
  distanceKm,
  durationSeconds,
  avgPaceSeconds
}) {
  const isStory = aspectRatio === 'story';
  const W = 1080;
  const H = isStory ? 1920 : 1080;
  const pad = 80;
  const [logo, photo] = await Promise.all([
    loadImage('/ab-logo.png'),
    style === 'photo' ? loadImage(photoUrl) : Promise.resolve(null),
    ensureFonts()
  ]);
  const stats = shareStats({ distanceKm, durationSeconds, avgPaceSeconds });
  const dateText = formatShareDate(date);
  const heading = title || autoRunTitle(date);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const transparent = style === 'route';

  // Fundo
  if (style === 'photo' && photo) {
    drawCover(ctx, photo, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(0.22, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.05)');
    g.addColorStop(1, 'rgba(0,0,0,0.85)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else if (!transparent) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.32, 40, W * 0.5, H * 0.32, W * 0.95);
    glow.addColorStop(0, 'rgba(29,53,87,0.75)');
    glow.addColorStop(0.55, 'rgba(29,53,87,0.18)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  // No transparente, uma sombra suave mantém o texto legível sobre qualquer foto
  if (transparent) {
    ctx.shadowColor = 'rgba(0,0,0,0.38)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 2;
  }

  const brandSize = isStory ? 72 : 60;
  const topY = isStory ? 120 : 70;
  drawBrand(ctx, logo, pad, topY, brandSize);
  if (dateText) {
    ctx.textAlign = 'right';
    ctx.fillStyle = MUTED;
    ctx.font = `600 ${isStory ? 30 : 26}px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(dateText, W - pad, topY + brandSize / 2);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
  }

  const photoMode = style === 'photo' && photo;
  if (photoMode) {
    // Foto: o percurso pequeno no canto superior direito, os números em baixo
    const box = isStory ? 260 : 200;
    drawRoute(ctx, projectRoute(coordinates, W - pad - box, topY + brandSize + 50, box, box), { width: 7, glow: false });
    const statsTop = isStory ? H - 640 : H - 330;
    ctx.fillStyle = WHITE;
    ctx.font = `700 ${isStory ? 52 : 44}px ${FONT}`;
    ctx.fillText(fitText(ctx, heading, W - pad * 2), pad, statsTop - (isStory ? 80 : 76));
    drawStats(ctx, stats, { x: pad, top: statsTop, width: W - pad * 2, big: 210, compact: !isStory });
  } else {
    // Cartão e Percurso: título, percurso grande ao centro, números em baixo
    const titleY = topY + brandSize + (isStory ? 130 : 90);
    ctx.fillStyle = WHITE;
    ctx.font = `700 ${isStory ? 60 : 50}px ${FONT}`;
    ctx.fillText(fitText(ctx, heading, W - pad * 2), pad, titleY);

    const routeTop = titleY + (isStory ? 70 : 40);
    const routeH = isStory ? 760 : 380;
    const points = projectRoute(coordinates, pad + 40, routeTop + 20, W - (pad + 40) * 2, routeH - 40);
    drawRoute(ctx, points, { width: isStory ? 12 : 10, glow: !transparent });

    // Sem percurso (corrida curta ou sem GPS), os números ficam a meio em vez de colados ao título
    const statsTop = points ? routeTop + routeH + (isStory ? 90 : 60) : isStory ? H / 2 - 160 : H / 2 - 40;
    drawStats(ctx, stats, { x: pad, top: statsTop, width: W - pad * 2, big: isStory ? 220 : 0, compact: !isStory });
  }

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = FAINT;
  ctx.font = `600 ${isStory ? 26 : 22}px ${FONT}`;
  ctx.fillText('abfitness.app  ·  @abfitness_app', W / 2, H - (isStory ? 80 : 42));
  ctx.textAlign = 'left';

  return canvas;
}

