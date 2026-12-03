#!/usr/bin/env node
/**
 * 3D do episódio (Open Exercises Dataset, CC BY 4.0) -> clip tratado + seguimento frame a frame.
 * Derivado de campaigns/01-apple-entry-video/hf/tools/supino.mjs (tratamento v7, mesmas cores), generalizado por episode.json.
 *
 * Por frame, sobre o recorte ainda SEM tratamento (fundo branco, realce original do dataset):
 *  1. Barra: centro dos dois discos (pixels escuros, procura de disco em meia resolução) -> trajeto e fases da repetição.
 *  2. Âncoras das etiquetas: realce vermelho (primary, músculo-alvo) e laranja (secondary, sinergistas), escolhidas
 *     por episode.json (centroide, parte mais próxima ou mais distante de outra âncora, de um lado).
 *  3. Tratamento: fundo -> preto; corpo, banco e barra -> marinho fundo; realce -> branco com gradação e brilho suave.
 *     Nenhum laranja sobrevive (contagem no fim).
 *
 *   node tools/exercise.mjs        (corre em hf/)
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const EP = JSON.parse(readFileSync('episode.json', 'utf8'));
const { crop, source } = EP.exercise;
const { phase, duration, out, track: trackOut } = EP.clip;
const FPS = EP.fps;
const W = 1080, H = 1064;
const BG = [0, 0, 0];
const NAVY_DARK = [8, 13, 30];
const NAVY_LIGHT = [20, 31, 62];
const MUSCLE_LO = [104, 124, 178];
const MUSCLE_HI = [242, 246, 255];
const GLOW = [190, 208, 255];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- fundo (flood a partir das bordas + bolsões brancos grandes) ----------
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

// ---------- barra: dois discos ----------
const HW = W / 2, HH = H / 2;
const pre = new Int32Array(HH * (HW + 1));
function discSearch(x0, x1, R, YS) {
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
  return [bx * 2, by * 2];
}
function trackBar(buf) {
  const B = EP.bar; if (!B) return null;
  for (let y = 0; y < HH; y++) {
    let acc = 0; pre[y * (HW + 1)] = 0;
    for (let x = 0; x < HW; x++) {
      const p = ((2 * y) * W + 2 * x) * 3, r = buf[p], g = buf[p + 1], b = buf[p + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      acc += l < 135 && Math.max(r, g, b) - Math.min(r, g, b) < 30 ? 1 : 0;
      pre[y * (HW + 1) + x + 1] = acc;
    }
  }
  const L = discSearch(B.searchX[0][0], B.searchX[0][1], B.radius, B.maxY);
  const R = discSearch(B.searchX[1][0], B.searchX[1][1], B.radius, B.maxY);
  return { l: L, r: R, c: [(L[0] + R[0]) / 2, (L[1] + R[1]) / 2] };
}

// ---------- realce original: vermelho (primary) e laranja (secondary) ----------
const hueCls = new Uint8Array(W * H); // 1 primary, 2 secondary
const lab = new Int32Array(W * H);
function classify(buf) {
  hueCls.fill(0);
  for (let k = 0, p = 0; k < W * H; k++, p += 3) {
    if (region[k] === 1) continue;
    const r = buf[p] / 255, g = buf[p + 1] / 255, b = buf[p + 2] / 255;
    const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
    if (d < 0.14 || mx !== r) continue;
    let h = (60 * (((g - b) / d) % 6) + 360) % 360; if (h > 300) h -= 360;
    if (h < 16) hueCls[k] = 1; else if (h < 45) hueCls[k] = 2;
  }
}
function largestComponent(cls) {
  lab.fill(-1);
  let best = null, id = 0;
  for (let s = 0; s < W * H; s++) {
    if (hueCls[s] !== cls || lab[s] >= 0) continue;
    let sp = 0; stack[sp++] = s; lab[s] = id; let n = 0, sx = 0, sy = 0;
    while (sp) {
      const k = stack[--sp], x = k % W, y = (k - x) / W; n++; sx += x; sy += y;
      for (const nk of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1])
        if (nk >= 0 && lab[nk] < 0 && hueCls[nk] === cls) { lab[nk] = id; stack[sp++] = nk; }
    }
    if (!best || n > best.n) best = { n, c: [sx / n, sy / n] };
    id++;
  }
  return best;
}
function anchors() {
  const res = {};
  const defs = Object.entries(EP.anchors).filter(([k]) => !k.startsWith('_'));
  for (const [name, a] of defs.filter(([, a]) => a.pick === 'centroid')) {
    const c = largestComponent(a.hue === 'primary' ? 1 : 2);
    res[name] = c && c.n > 400 ? c.c : null;
  }
  for (const [name, a] of defs.filter(([, a]) => a.pick !== 'centroid')) {
    const ref = res[a.ref]; if (!ref) { res[name] = null; continue; }
    const cls = a.hue === 'primary' ? 1 : 2, pts = [];
    for (let k = 0; k < W * H; k++) {
      if (hueCls[k] !== cls) continue;
      const x = k % W, y = (k - x) / W;
      if (a.side === 'right' && x <= ref[0]) continue;
      if (a.side === 'left' && x >= ref[0]) continue;
      pts.push([x, y, Math.hypot(x - ref[0], y - ref[1])]);
    }
    if (pts.length < 300) { res[name] = null; continue; }
    pts.sort((p, q) => p[2] - q[2]);
    const n = Math.max(50, Math.round(pts.length * (a.share ?? 0.2)));
    const sel = a.pick === 'near' ? pts.slice(0, n) : pts.slice(-n);
    res[name] = [sel.reduce((s, p) => s + p[0], 0) / sel.length, sel.reduce((s, p) => s + p[1], 0) / sel.length];
  }
  for (const k of Object.keys(res)) if (res[k]) res[k] = res[k].map((v) => +v.toFixed(1));
  return res;
}

// ---------- tratamento v7 ----------
const mask = new Float32Array(W * H), tmp = new Float32Array(W * H), glow = new Float32Array(W * H);
function boxBlur(A, R) {
  for (let y = 0; y < H; y++) { let s = 0; for (let x = -R; x <= R; x++) s += A[y * W + Math.min(W - 1, Math.max(0, x))];
    for (let x = 0; x < W; x++) { tmp[y * W + x] = s / (2 * R + 1); s += A[y * W + Math.min(W - 1, x + R + 1)] - A[y * W + Math.max(0, x - R)]; } }
  for (let x = 0; x < W; x++) { let s = 0; for (let y = -R; y <= R; y++) s += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
    for (let y = 0; y < H; y++) { A[y * W + x] = s / (2 * R + 1); s += tmp[Math.min(H - 1, y + R + 1) * W + x] - tmp[Math.max(0, y - R) * W + x]; } }
}
let orangeLeft = 0;
function grade(buf) {
  for (let k = 0, p = 0; k < W * H; k++, p += 3) {
    const r = buf[p] / 255, g = buf[p + 1] / 255, b = buf[p + 2] / 255;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    mask[k] = region[k] === 1 ? 0 : smooth(0.14, 0.34, sat);
    glow[k] = mask[k];
  }
  boxBlur(glow, 7); boxBlur(glow, 7);
  for (let k = 0, p = 0; k < W * H; k++, p += 3) {
    const r = buf[p] / 255, g = buf[p + 1] / 255, b = buf[p + 2] / 255;
    const mn = Math.min(r, g, b), lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const m = mask[k];
    const bg = region[k] === 1 ? smooth(0.84, 0.97, mn) : 0;
    const tb = Math.pow(Math.min(1, Math.max(0, (lum - 0.1) / 0.85)), 1.6);
    const gl = Math.max(0, glow[k] - m) * 0.28;
    const mt = Math.pow(Math.min(1, Math.max(0, (lum - 0.28) / 0.5)), 0.85);
    for (let c = 0; c < 3; c++) {
      const body = NAVY_DARK[c] + (NAVY_LIGHT[c] - NAVY_DARK[c]) * tb;
      const mus = MUSCLE_LO[c] + (MUSCLE_HI[c] - MUSCLE_LO[c]) * mt;
      let col = body + (mus - body) * m;
      col = col + (BG[c] - col) * bg;
      col = col + (GLOW[c] - col) * gl;
      buf[p + c] = Math.max(0, Math.min(255, Math.round(col)));
    }
    const R = buf[p] / 255, G = buf[p + 1] / 255, B = buf[p + 2] / 255, MX = Math.max(R, G, B), D = MX - Math.min(R, G, B);
    if (D > 0.2 && MX > 0.35 && MX === R) { const h = (60 * ((G - B) / D) + 360) % 360; if (h >= 8 && h <= 50) orangeLeft++; }
  }
}

const vf = `crop=${crop.join(':')},scale=${W}:${H}:flags=lanczos,fps=${FPS},trim=start=${phase}:duration=${duration},setpts=PTS-STARTPTS`;
const dec = spawn('ffmpeg', ['-v', 'error', '-stream_loop', '8', '-i', source, '-vf', vf, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '14', '-g', String(FPS), '-movflags', '+faststart', out]);
dec.stderr.pipe(process.stderr); enc.stderr.pipe(process.stderr);
const size = W * H * 3; let pending = Buffer.alloc(0); const track = [];
dec.stdout.on('data', (c) => {
  pending = Buffer.concat([pending, c]);
  while (pending.length >= size) {
    const f = Buffer.from(pending.subarray(0, size)); pending = pending.subarray(size);
    const bar = trackBar(f);
    flood(f); classify(f);
    const an = anchors();
    grade(f);
    track.push({ bar: bar && bar.c, plates: bar && [bar.l, bar.r], ...an });
    if (!enc.stdin.write(f)) { dec.stdout.pause(); enc.stdin.once('drain', () => dec.stdout.resume()); }
  }
});
dec.stdout.on('end', () => enc.stdin.end());
enc.on('close', (code) => {
  writeFileSync(trackOut, JSON.stringify(track));
  const miss = Object.keys(EP.anchors).filter((k) => !k.startsWith('_')).map((k) => `${k}:${track.filter((t) => !t[k]).length}`);
  console.log(`exercicio ${out}: ${track.length} frames, âncoras em falta ${miss.join(' ')}, píxeis laranja restantes: ${orangeLeft}`);
  process.exit(code);
});
