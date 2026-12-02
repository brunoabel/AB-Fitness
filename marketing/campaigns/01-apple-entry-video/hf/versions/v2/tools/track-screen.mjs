#!/usr/bin/env node
/**
 * Segue o vidro do telemóvel do clipe 00-phone-tap (base já em 1080x1920, 30 fps).
 * Por frame: máscara do ecrã aceso (claro e azulado), maior componente, eixos por PCA,
 * ajuste robusto das 4 arestas e interseção = 4 cantos em coordenadas de UI
 * (tl = canto superior esquerdo da UI, tr, br, bl).
 *
 *   node track-screen.mjs base.mp4 quads.json
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [input, output] = process.argv.slice(2);
const W = 540, H = 960, K = 2; // análise a meia resolução, cantos devolvidos em 1080x1920

const dec = spawn('ffmpeg', ['-v', 'error', '-i', input, '-vf', `scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
const size = W * H * 3;
let pending = Buffer.alloc(0);
const quads = [];
const lab = new Int32Array(W * H);
const stack = new Int32Array(W * H);

function fitLine(pts) {
  // ajuste total (PCA) de uma reta: devolve ponto médio e direção
  let mx = 0, my = 0;
  for (const [x, y] of pts) { mx += x; my += y; }
  mx /= pts.length; my /= pts.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) { const dx = x - mx, dy = y - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  return { mx, my, dx: Math.cos(th), dy: Math.sin(th) };
}
function robustLine(pts, outward) {
  // occlusão só empurra a borda para dentro: fica com os pontos mais exteriores
  let cur = pts;
  let L = fitLine(cur);
  for (let it = 0; it < 4; it++) {
    const res = cur.map(([x, y]) => ((x - L.mx) * outward[0] + (y - L.my) * outward[1]));
    const sorted = [...res].sort((a, b) => b - a);
    const ref = sorted[Math.floor(sorted.length * 0.15)] ?? 0;
    const keep = cur.filter((_, i) => Math.abs(res[i] - ref) < 1.6);
    if (keep.length < 12) break;
    cur = keep;
    L = fitLine(cur);
  }
  return L;
}
function intersect(a, b) {
  const det = a.dx * b.dy - a.dy * b.dx;
  const t = ((b.mx - a.mx) * b.dy - (b.my - a.my) * b.dx) / det;
  return [a.mx + a.dx * t, a.my + a.dy * t];
}

function track(buf) {
  // limiar adaptativo: brilho alto e azulado
  const lum = new Float32Array(W * H);
  const hist = new Uint32Array(256);
  for (let k = 0, p = 0; k < W * H; k++, p += 3) {
    const l = 0.299 * buf[p] + 0.587 * buf[p + 1] + 0.114 * buf[p + 2];
    lum[k] = l;
    hist[Math.min(255, l | 0)]++;
  }
  let acc = 0, p995 = 255;
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > W * H * 0.02) { p995 = v; break; } }
  const thr = Math.max(42, p995 * 0.62);
  const isScr = (k) => { const p = k * 3; return lum[k] > thr && buf[p + 2] >= buf[p] - 4; };
  lab.fill(0);
  let best = 0, bestN = 0, id = 0;
  for (let s = 0; s < W * H; s++) {
    if (lab[s] || !isScr(s)) continue;
    id++;
    let sp = 0, n = 0;
    lab[s] = id; stack[sp++] = s;
    while (sp) {
      const k = stack[--sp]; n++;
      const x = k % W, y = (k - x) / W;
      const nb = [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1];
      for (const q of nb) if (q >= 0 && !lab[q] && isScr(q)) { lab[q] = id; stack[sp++] = q; }
    }
    if (n > bestN) { bestN = n; best = id; }
  }
  if (bestN < 4000) return null;
  // contorno convexo da região (a occlusão pelos dedos fica coberta pela envolvente)
  const pts = [];
  for (let y = 0; y < H; y++) {
    let x0 = -1, x1 = -1;
    for (let x = 0; x < W; x++) if (lab[y * W + x] === best) { if (x0 < 0) x0 = x; x1 = x; }
    if (x0 >= 0) { pts.push([x0, y]); if (x1 !== x0) pts.push([x1 + 1, y]); }
  }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [], upper = [];
  for (const p of pts) { while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), p) <= 0) lower.pop(); lower.push(p); }
  for (const p of [...pts].reverse()) { while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), p) <= 0) upper.pop(); upper.push(p); }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1));
  // densifica o contorno e agrupa por direção da aresta: 4 lados dominantes
  const samples = [];
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const n = Math.max(1, Math.round(len));
    for (let t = 0; t < n; t++) samples.push({ x: a[0] + (b[0] - a[0]) * t / n, y: a[1] + (b[1] - a[1]) * t / n, ang, len });
  }
  // histograma de ângulos ponderado pelo comprimento: 4 picos
  const bins = new Float32Array(180);
  for (const s of samples) bins[((Math.round(s.ang * 180 / Math.PI) % 360) + 360) % 360 >> 1] += 1;
  const peaks = [];
  const used = new Uint8Array(180);
  for (let k = 0; k < 4; k++) {
    let bi = -1, bv = 0;
    for (let i = 0; i < 180; i++) {
      if (used[i]) continue;
      let v = 0; for (let d = -3; d <= 3; d++) v += bins[(i + d + 180) % 180];
      if (v > bv) { bv = v; bi = i; }
    }
    if (bi < 0) return null;
    peaks.push(bi);
    for (let d = -18; d <= 18; d++) used[(bi + d + 180) % 180] = 1;
  }
  const lines = peaks.map((bi) => {
    const sel = samples.filter((s) => { const b = ((Math.round(s.ang * 180 / Math.PI) % 360) + 360) % 360 >> 1; const dd = Math.min(Math.abs(b - bi), 180 - Math.abs(b - bi)); return dd <= 4 && s.len > 6; });
    return sel.length > 8 ? fitLine(sel.map((s) => [s.x, s.y])) : null;
  });
  if (lines.some((l) => !l)) return null;
  // ordena os lados pelo ângulo do ponto médio em torno do centróide
  let cx = 0, cy = 0; for (const p of hull) { cx += p[0]; cy += p[1]; } cx /= hull.length; cy /= hull.length;
  lines.sort((a, b) => Math.atan2(a.my - cy, a.mx - cx) - Math.atan2(b.my - cy, b.mx - cx));
  const corners = lines.map((l, i) => intersect(l, lines[(i + 1) % 4]));
  // canto tl da UI: o mais à esquerda; depois sentido horário no ecrã (tr = mais acima)
  let i0 = 0; corners.forEach((c, i) => { if (c[0] < corners[i0][0]) i0 = i; });
  const ord = [0, 1, 2, 3].map((k) => corners[(i0 + k) % 4]);
  // garantir sentido horário (tl -> tr sobe para a direita)
  if (ord[1][1] > ord[3][1]) { const t = ord[1]; ord[1] = ord[3]; ord[3] = t; }
  const [tl, tr, br, bl] = ord;
  return { thr: Math.round(thr), n: bestN, q: [tl, tr, br, bl].map(([x, y]) => [+(x * K).toFixed(1), +(y * K).toFixed(1)]) };
}

dec.stdout.on('data', (c) => {
  pending = Buffer.concat([pending, c]);
  while (pending.length >= size) {
    const f = pending.subarray(0, size);
    pending = pending.subarray(size);
    quads.push(track(f));
  }
});
dec.on('close', () => {
  writeFileSync(output, JSON.stringify(quads));
  quads.forEach((r, i) => console.log(i, r ? `${r.thr} ${r.n} ${JSON.stringify(r.q)}` : 'null'));
});
