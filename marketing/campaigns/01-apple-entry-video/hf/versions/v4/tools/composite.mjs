#!/usr/bin/env node
/**
 * Compõe a UI reconstruída no vidro do clipe 00-phone-tap (boomerang 30 fps, 1080x1920).
 * - quads.json (track-screen.mjs) é suavizado no tempo e alargado 2% para cobrir o rebordo aceso;
 * - homografia UI -> vidro, amostragem bilinear;
 * - dedos à frente do vidro (pele quente ou mais escuros que o ecrã) ficam por cima da UI;
 * - o brilho azulado que o ecrã branco do clipe projeta junto ao rebordo é apagado.
 * O branco do clipe nunca passa: dentro do vidro só UI ou dedo.
 *
 *   node composite.mjs base.mp4 quads.json lock.png work.png TURN out.mp4 quads-smooth.json
 */
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [base, quadsPath, lockPng, workPng, turnStr, out, smoothOut] = process.argv.slice(2);
const TURN = Number(turnStr); // primeiro frame com o ecrã do treino
const BLANK = Number(process.env.BLANK || 56); // antes disto o ecrã bloqueado vem da camada HTML do recuo: vidro apagado aqui, sem fantasma
const FW = 1080, FH = 1920, UW = 1080, UH = 2398;
const EXPAND = 1.02;

// 1. quads: preencher nulos, suavizar, alargar
const raw = JSON.parse(readFileSync(quadsPath, 'utf8')).map((r) => (r ? r.q : null));
for (let i = 0; i < raw.length; i++) {
  if (raw[i]) continue;
  let a = i - 1, b = i + 1;
  while (a >= 0 && !raw[a]) a--;
  while (b < raw.length && !raw[b]) b++;
  const A = raw[a] || raw[b], B = raw[b] || raw[a];
  raw[i] = A.map((p, k) => [(p[0] + B[k][0]) / 2, (p[1] + B[k][1]) / 2]);
}
const Wt = [1, 2, 3, 2, 1];
const sm = raw.map((_, i) => [0, 1, 2, 3].map((c) => {
  let x = 0, y = 0, s = 0;
  Wt.forEach((w, j) => { const k = Math.min(raw.length - 1, Math.max(0, i + j - 2)); x += raw[k][c][0] * w; y += raw[k][c][1] * w; s += w; });
  return [x / s, y / s];
}));
const quads = sm.map((q) => {
  const cx = q.reduce((a, p) => a + p[0], 0) / 4, cy = q.reduce((a, p) => a + p[1], 0) / 4;
  return q.map(([x, y]) => [+(cx + (x - cx) * EXPAND).toFixed(2), +(cy + (y - cy) * EXPAND).toFixed(2)]);
});
writeFileSync(smoothOut, JSON.stringify(quads));

// 2. homografia quadrado unitário -> quad, e inversa
function sq2q(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}
function inv(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}

const readPng = (p) => execFileSync('ffmpeg', ['-v', 'error', '-i', p, '-vf', `scale=${UW}:${UH}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 30 });
const LOCK = readPng(lockPng), WORK = readPng(workPng);

const dec = spawn('ffmpeg', ['-v', 'error', '-i', base, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${FW}x${FH}`, '-r', '30', '-i', '-',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '12', '-preset', 'medium', '-movflags', '+faststart', out]);
dec.stderr.pipe(process.stderr); enc.stderr.pipe(process.stderr);

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function sample(img, u, v, o) {
  const x = Math.min(UW - 1.001, Math.max(0, u * UW - 0.5)), y = Math.min(UH - 1.001, Math.max(0, v * UH - 0.5));
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  const p00 = (y0 * UW + x0) * 3, p10 = p00 + 3, p01 = p00 + UW * 3, p11 = p01 + 3;
  for (let c = 0; c < 3; c++) o[c] = (img[p00 + c] * (1 - fx) + img[p10 + c] * fx) * (1 - fy) + (img[p01 + c] * (1 - fx) + img[p11 + c] * fx) * fy;
}

let idx = 0;
const size = FW * FH * 3;
let pending = Buffer.alloc(0);
const tmpA = [0, 0, 0], tmpB = [0, 0, 0];
function frame(buf) {
  const q = quads[Math.min(idx, quads.length - 1)];
  const Hm = sq2q(q), Hi = inv(Hm);
  const wMix = smooth(TURN - 0.5, TURN + 2.5, idx); // troca bloqueio -> treino em ~3 frames
  // escala aproximada em px do lado curto e longo (para bordas suaves)
  const Ls = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), Ll = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]);
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  const GL = 48; // faixa de brilho a apagar fora do vidro (px)
  const bx0 = Math.max(0, Math.floor(Math.min(...xs) - GL)), bx1 = Math.min(FW - 1, Math.ceil(Math.max(...xs) + GL));
  const by0 = Math.max(0, Math.floor(Math.min(...ys) - GL)), by1 = Math.min(FH - 1, Math.ceil(Math.max(...ys) + GL));
  // canais de decisão desfocados (caixa 7x7) para a máscara do dedo não serrilhar
  const BW = bx1 - bx0 + 1, BH = by1 - by0 + 1, R = 3;
  const rbA = new Float32Array(BW * BH), lmA = new Float32Array(BW * BH);
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    const p = ((y + by0) * FW + x + bx0) * 3;
    rbA[y * BW + x] = buf[p] - buf[p + 2];
    lmA[y * BW + x] = 0.299 * buf[p] + 0.587 * buf[p + 1] + 0.114 * buf[p + 2];
  }
  const blur = (A) => {
    const T = new Float32Array(BW * BH);
    for (let y = 0; y < BH; y++) { let s = 0; for (let x = -R; x <= R; x++) s += A[y * BW + Math.min(BW - 1, Math.max(0, x))];
      for (let x = 0; x < BW; x++) { T[y * BW + x] = s / (2 * R + 1); s += A[y * BW + Math.min(BW - 1, x + R + 1)] - A[y * BW + Math.max(0, x - R)]; } }
    for (let x = 0; x < BW; x++) { let s = 0; for (let y = -R; y <= R; y++) s += T[Math.min(BH - 1, Math.max(0, y)) * BW + x];
      for (let y = 0; y < BH; y++) { A[y * BW + x] = s / (2 * R + 1); s += T[Math.min(BH - 1, y + R + 1) * BW + x] - T[Math.max(0, y - R) * BW + x]; } }
  };
  blur(rbA); blur(lmA);
  for (let y = by0; y <= by1; y++) {
    for (let x = bx0; x <= bx1; x++) {
      const w = Hi[6] * x + Hi[7] * y + Hi[8];
      const u = (Hi[0] * x + Hi[1] * y + Hi[2]) / w, v = (Hi[3] * x + Hi[4] * y + Hi[5]) / w;
      // distância (px) ao bordo do vidro, positiva dentro
      const d = Math.min(u * Ls, (1 - u) * Ls, v * Ll, (1 - v) * Ll);
      if (d < -GL) continue;
      const p = (y * FW + x) * 3;
      const r = buf[p], g = buf[p + 1], b = buf[p + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (d < 0) {
        // fora do vidro: só apagar brilho azulado/branco do ecrã do clipe junto ao rebordo
        const bluish = smooth(-4, 10, b - r) * smooth(55, 120, lum);
        const kk = 1 - 0.88 * bluish * smooth(-GL, -GL * 0.4, d);
        buf[p] = r * kk; buf[p + 1] = g * kk; buf[p + 2] = b * kk;
        continue;
      }
      const inside = smooth(0, 1.4, d);
      // dedo à frente: pele (vermelho > azul) e não tão claro como o ecrã aceso
      const bi = (y - by0) * BW + x - bx0;
      const skin = smooth(5, 22, rbA[bi]) * smooth(24, 44, lmA[bi]);
      const a = inside * (1 - skin);
      if (a <= 0) continue;
      if (idx < BLANK) { tmpA[0] = tmpA[1] = tmpA[2] = 0; } else sample(LOCK, u, v, tmpA);
      if (wMix > 0) { sample(WORK, u, v, tmpB); for (let c = 0; c < 3; c++) tmpA[c] = tmpA[c] * (1 - wMix) + tmpB[c] * wMix; }
      // o que resta do clipe dentro do vidro nunca pode ser o branco do ecrã
      const kill = 1 - 0.9 * smooth(-4, 10, b - r) * smooth(50, 130, lum);
      buf[p] = r * kill * (1 - a) + tmpA[0] * a;
      buf[p + 1] = g * kill * (1 - a) + tmpA[1] * a;
      buf[p + 2] = b * kill * (1 - a) + tmpA[2] * a;
    }
  }
  idx++;
}
dec.stdout.on('data', (c) => {
  pending = Buffer.concat([pending, c]);
  while (pending.length >= size) {
    const f = Buffer.from(pending.subarray(0, size));
    pending = pending.subarray(size);
    frame(f);
    if (!enc.stdin.write(f)) { dec.stdout.pause(); enc.stdin.once('drain', () => dec.stdout.resume()); }
  }
});
dec.stdout.on('end', () => enc.stdin.end());
enc.on('close', (code) => { console.log(`composite ${out} (${idx} frames)`); process.exit(code); });
