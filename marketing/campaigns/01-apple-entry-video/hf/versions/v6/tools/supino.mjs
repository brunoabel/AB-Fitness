#!/usr/bin/env node
/**
 * Supino 3D v3 (Open Exercises Dataset, CC BY 4.0): uma passagem sobre o recorte ainda SEM tratamento
 * (fundo branco, realce laranja/vermelho original), 1080x1080, 30 fps.
 *  1. Seguimento por frame do disco esquerdo da barra (pixels escuros, maior componente, centróide).
 *  2. Tratamento: fundo -> preto; corpo, banco e barra -> marinho fundo (quase silhueta);
 *     máscara do realce original (saturação) -> branco com brilho suave à volta. Nenhum laranja sobrevive.
 *
 *   node supino.mjs roi-src.mp4 supino-v3.mp4 track.json
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [input, output, trackOut] = process.argv.slice(2);
const W = 1080, H = 1064; // recorte 390x384 da fonte x2,77 (avatar ~85% da largura)
const BG = [0, 0, 0];
const NAVY_DARK = [8, 13, 30];
const NAVY_LIGHT = [20, 31, 62];
const MUSCLE_LO = [104, 124, 178]; // sombra do músculo (gradação pela luminância original)
const MUSCLE_HI = [242, 246, 255];
const GLOW = [190, 208, 255];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const region = new Uint8Array(W * H);
const stack = new Int32Array(W * H);
const isBg = (buf, k) => { const p = k * 3, r = buf[p], g = buf[p + 1], b = buf[p + 2], mn = Math.min(r, g, b); return mn > 215 && Math.max(r, g, b) - mn < 26; };
function flood(buf) {
  region.fill(0);
  let sp = 0;
  const push = (k) => { if (!region[k] && isBg(buf, k)) { region[k] = 1; stack[sp++] = k; } };
  for (let x = 0; x < W; x++) push(x), push((H - 1) * W + x);
  for (let y = 0; y < H; y++) push(y * W), push(y * W + W - 1);
  while (sp) {
    const k = stack[--sp], x = k % W, y = (k - x) / W;
    if (x > 0) push(k - 1); if (x < W - 1) push(k + 1); if (y > 0) push(k - W); if (y < H - 1) push(k + W);
  }
  // bolsões de fundo presos (entre braços e barra): brancos chapados e grandes
  for (let s = 0; s < W * H; s++) {
    if (region[s] || !isBg(buf, s)) continue;
    const start = sp; let n = 0, sum = 0;
    region[s] = 2; stack[sp++] = s;
    for (let q = start; q < sp; q++) {
      const k = stack[q]; n++; const p = k * 3; sum += Math.min(buf[p], buf[p + 1], buf[p + 2]);
      const x = k % W, y = (k - x) / W;
      for (const nk of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1])
        if (nk >= 0 && !region[nk] && isBg(buf, nk)) { region[nk] = 2; stack[sp++] = nk; }
    }
    const keep = n >= 1500 && sum / n >= 248 ? 1 : 3;
    for (let q = start; q < sp; q++) region[stack[q]] = keep;
    sp = start;
  }
}

// disco esquerdo: procura do centro que maximiza os píxeis escuros dentro de um disco (raio do disco)
const HW = 540, HH = 532, R = 44, YS = 330; // meia resolução; discos acima do banco
const pre = new Int32Array(HH * (HW + 1));
function discSearch(x0, x1) {
  const half = []; for (let dy = -R; dy <= R; dy++) half.push(Math.floor(Math.sqrt(R * R - dy * dy)));
  let best = -1, bx = 0, by = 0;
  for (let cy = 0; cy < YS; cy++) for (let cx = x0; cx < x1; cx++) {
    let s = 0;
    for (let i = 0; i < half.length; i++) {
      const y = cy + i - R; if (y < 0 || y >= HH) continue;
      const w = half[i], a = Math.max(0, cx - w), b = Math.min(HW, cx + w + 1);
      s += pre[y * (HW + 1) + b] - pre[y * (HW + 1) + a];
    }
    if (s > best) { best = s; bx = cx; by = cy; }
  }
  return [bx * 2, by * 2, best];
}
function trackPlate(buf) {
  for (let y = 0; y < HH; y++) {
    let acc = 0; pre[y * (HW + 1)] = 0;
    for (let x = 0; x < HW; x++) {
      const p = ((2 * y) * W + 2 * x) * 3, r = buf[p], g = buf[p + 1], b = buf[p + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      acc += l < 135 && Math.max(r, g, b) - Math.min(r, g, b) < 30 ? 1 : 0;
      pre[y * (HW + 1) + x + 1] = acc;
    }
  }
  const L = discSearch(0, 200), Rr = discSearch(340, 540);
  return { lx: L[0], ly: L[1], rx: Rr[0], ry: Rr[1], x: (L[0] + Rr[0]) / 2, y: (L[1] + Rr[1]) / 2 };
}

const mask = new Float32Array(W * H), tmp = new Float32Array(W * H);
function boxBlur(A, R) {
  for (let y = 0; y < H; y++) { let s = 0; for (let x = -R; x <= R; x++) s += A[y * W + Math.min(W - 1, Math.max(0, x))];
    for (let x = 0; x < W; x++) { tmp[y * W + x] = s / (2 * R + 1); s += A[y * W + Math.min(W - 1, x + R + 1)] - A[y * W + Math.max(0, x - R)]; } }
  for (let x = 0; x < W; x++) { let s = 0; for (let y = -R; y <= R; y++) s += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
    for (let y = 0; y < H; y++) { A[y * W + x] = s / (2 * R + 1); s += tmp[Math.min(H - 1, y + R + 1) * W + x] - tmp[Math.max(0, y - R) * W + x]; } }
}
const glow = new Float32Array(W * H);
let orangeLeft = 0;
let chest = null;
function grade(buf) {
  flood(buf);
  for (let k = 0, p = 0; k < W * H; k++, p += 3) {
    const r = buf[p] / 255, g = buf[p + 1] / 255, b = buf[p + 2] / 255;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    mask[k] = region[k] === 1 ? 0 : smooth(0.14, 0.34, sat);
    glow[k] = mask[k];
  }
  { let n = 0, sx = 0, sy = 0; for (let y = 470; y < 600; y++) for (let x = 400; x < 630; x++) { const m = mask[y * W + x]; if (m > 0.5) { n++; sx += x; sy += y; } }
    chest = n > 200 ? [+(sx / n).toFixed(1), +(sy / n).toFixed(1)] : null; }
  boxBlur(glow, 7); boxBlur(glow, 7);
  for (let k = 0, p = 0; k < W * H; k++, p += 3) {
    const r = buf[p] / 255, g = buf[p + 1] / 255, b = buf[p + 2] / 255;
    const mn = Math.min(r, g, b), lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const m = mask[k];
    const bg = region[k] === 1 ? smooth(0.84, 0.97, mn) : 0;
    const tb = Math.pow(Math.min(1, Math.max(0, (lum - 0.1) / 0.85)), 1.6);
    const shade = Math.min(1, Math.max(0.55, 0.55 + 0.8 * (lum - 0.3)));
    const gl = Math.max(0, glow[k] - m) * 0.28;
    const mt = Math.pow(Math.min(1, Math.max(0, (lum - 0.28) / 0.5)), 0.85); // luminância original dentro da máscara
    for (let c = 0; c < 3; c++) {
      const body = NAVY_DARK[c] + (NAVY_LIGHT[c] - NAVY_DARK[c]) * tb;
      const mus = MUSCLE_LO[c] + (MUSCLE_HI[c] - MUSCLE_LO[c]) * mt;
      let col = body + (mus - body) * m;
      col = col + (BG[c] - col) * bg;
      col = col + (GLOW[c] - col) * gl;
      buf[p + c] = Math.max(0, Math.min(255, Math.round(col)));
    }
    // verificação: nenhum laranja/âmbar pode sobreviver
    const R = buf[p] / 255, G = buf[p + 1] / 255, B = buf[p + 2] / 255, MX = Math.max(R, G, B), D = MX - Math.min(R, G, B);
    if (D > 0.2 && MX > 0.35 && MX === R) { const h = (60 * ((G - B) / D) + 360) % 360; if (h >= 8 && h <= 50) orangeLeft++; }
  }
}

const dec = spawn('ffmpeg', ['-v', 'error', '-i', input, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', '30', '-i', '-',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '14', '-g', '30', '-movflags', '+faststart', output]);
dec.stderr.pipe(process.stderr); enc.stderr.pipe(process.stderr);
const size = W * H * 3; let pending = Buffer.alloc(0); const track = [];
dec.stdout.on('data', (c) => {
  pending = Buffer.concat([pending, c]);
  while (pending.length >= size) {
    const f = Buffer.from(pending.subarray(0, size)); pending = pending.subarray(size);
    const tp = trackPlate(f); grade(f); track.push({ ...tp, chest });
    if (!enc.stdin.write(f)) { dec.stdout.pause(); enc.stdin.once('drain', () => dec.stdout.resume()); }
  }
});
dec.stdout.on('end', () => enc.stdin.end());
enc.on('close', (code) => {
  writeFileSync(trackOut, JSON.stringify(track));
  console.log(`supino ${output}: ${track.length} frames, píxeis laranja restantes: ${orangeLeft}`);
  process.exit(code);
});
