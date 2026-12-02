#!/usr/bin/env node
/**
 * Gera index.html e compositions/*.html do Reel "Entrar dentro do app" (campanha 01, teste sem trilha).
 * Grelha fixa de 120 BPM (beats.json): compasso 2,0 s, meio-compasso 1,0 s, colcheia 0,5 s.
 * A UI vem de tools/ui.mjs (reconstruída do código real). Os cantos do vidro vêm de quads-smooth.json.
 *
 *   node tools/build.mjs            (corre na pasta hf/)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { FONTS, UI_CSS, ICON, icon, workScreen, lockScreen, liveActivity, ring, ringC, words } from './ui.mjs';

const FPS = 30;
const Z = 1080 / 390; // escala das camadas que vão para o vidro (iguais às capturas)
const UW = 1080, UH = Math.round(866 * Z);
const f3 = (n) => +n.toFixed(3);

// ---------- homografia (retângulo UW x UH -> quad) em matrix3d ----------
function matrix(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3;
  const v = [a / UW, d / UW, 0, g / UW, b / UH, e / UH, 0, h / UH, 0, 0, 1, 0, x0, y0, 0, 1];
  return `matrix3d(${v.map((n) => +n.toPrecision(9)).join(',')})`;
}
const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const lerpQ = (A, B, t) => A.map((p, i) => [p[0] + (B[i][0] - p[0]) * t, p[1] + (B[i][1] - p[1]) * t]);
const inOut3 = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

// ---------- peças comuns ----------
const BASE_CSS = `${FONTS}
${UI_CSS}
#root { position: absolute; inset: 0; overflow: hidden; color: #fff; font-family: 'Inter', sans-serif; }
.txt { position: absolute; left: 130px; width: 750px; text-align: center; font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 600; font-size: 60px; line-height: 1.12; letter-spacing: -0.025em; }
.txt .w { display: inline-block; opacity: 0; }
.warp { position: absolute; left: 0; top: 0; width: ${UW}px; height: ${UH}px; transform-origin: 0 0; transform: var(--m); }
.glow { position: absolute; border-radius: 50%; background: radial-gradient(ellipse at 50% 50%, rgba(10,17,40,0.95) 0%, rgba(10,17,40,0.55) 40%, rgba(0,0,0,0) 72%); }
`;
const wordsIn = (sel, at, o = {}) =>
  `tl.fromTo("${sel} .w", { opacity: 0, y: ${o.y ?? 26}, filter: "blur(12px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: ${o.d ?? 0.55}, ease: "power3.out", stagger: ${o.s ?? 0.07} }, ${f3(at)});`;
const wordsOut = (sel, at) =>
  `tl.to("${sel} .w", { opacity: 0, y: -14, filter: "blur(10px)", duration: 0.3, ease: "power2.in", stagger: 0.025 }, ${f3(at)});`;
const touch = (id, x, y) => `<div class="u-touch" id="${id}" style="left:${x}px;top:${y}px"></div>`;
const tap = (sel, at) =>
  `tl.fromTo("${sel}", { opacity: 0, scale: 0.55 }, { opacity: 1, scale: 1, duration: 0.09, ease: "power2.out" }, ${f3(at - 0.06)}); tl.to("${sel}", { opacity: 0, scale: 1.25, duration: 0.3, ease: "power2.out" }, ${f3(at + 0.06)});`;
const press = (sel, at, s = 0.95) =>
  `tl.fromTo("${sel}", { scale: 1 }, { scale: ${s}, duration: 0.07, ease: "power2.out", immediateRender: false }, ${f3(at - 0.02)}); tl.to("${sel}", { scale: 1, duration: 0.22, ease: "power2.out" }, ${f3(at + 0.06)});`;
// troca de valores empilhados (texto que muda com rolo curto)
const swap = (a, b, at, dir = 1) =>
  `tl.to("${a}", { opacity: 0, y: ${-8 * dir}, filter: "blur(4px)", duration: 0.12, ease: "power2.in" }, ${f3(at)}); tl.fromTo("${b}", { opacity: 0, y: ${8 * dir}, filter: "blur(4px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.18, ease: "power3.out", immediateRender: false }, ${f3(at + 0.04)});`;
const cut = (a, b, at) => `tl.set("${a}", { opacity: 0 }, ${f3(at)}); tl.set("${b}", { opacity: 1 }, ${f3(at)});`;
const stack = (p, vals, style = '') =>
  vals.map((v, i) => `<span id="${p}${i}" style="position:absolute;right:0;top:0;white-space:nowrap;${i ? 'opacity:0;' : ''}${style}">${v}</span>`).join('');

function scene(id, css, body, script) {
  return `<template>
  <style>
${BASE_CSS}
${css}
  </style>
  <div id="root" data-composition-id="${id}" data-width="1080" data-height="1920">
${body}
  </div>
  <script>
    (function () {
      const tl = gsap.timeline({ paused: true });
${script}
      window.__timelines["${id}"] = tl;
    })();
  </script>
</template>
`;
}

// Dynamic Island compacta com trailing empilhado (contagem / Pronto)
const diMarkup = (p, vals) => `<div class="u-di" id="${p}-di"><img src="assets/ab-logo-branco.svg" alt=""><div class="u-di-r">${ring(`${p}-ring`, 14, 6, 2, vals.length > 1 ? 0 : 1)}<span style="position:relative;display:inline-block;width:42px;height:15px">${stack(`${p}-t`, vals)}</span></div></div>`;


// =====================================================================================
// v3 · 34 s · grelha 120 BPM. Secções: 0-4 gancho, 4-8 entrada, 8-14 supino, 14-20 registo,
// 20-26 Live Activity, 26-30 loop, 30-34 fecho. Regra: nenhum texto toca ou sai da borda em nenhum frame.
// =====================================================================================

// ---------- 1. GANCHO (0-4): ilha grande (largura útil) nos 2 s iniciais, encolhe, sobe para o ecrã bloqueado ----------
const L0S = 0.62, L0W = UW * L0S, L0H = UH * L0S, L0X = 540 - L0W / 2, L0Y = 216;
const L0 = rect(L0X, L0Y, L0W, L0H);
const DI_Y = L0Y + 29.5 * Z * L0S;
const HZ = 3.6;
const DI_END_SCALE = (Z * L0S) / HZ;
const PILLW = 170 * HZ; // 612 px
const BIG = 812 / PILLW; // maior escala que cabe em x 90-920
const gancho = scene('gancho', `
  #gc-glow { left: 60px; top: 740px; width: 960px; height: 560px; }
  #gc-line { top: 770px; font-size: 62px; }
  #gc-pw { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; }
  #gc-pz { position: absolute; left: ${540 - 195 * HZ}px; top: ${1000 - 29.5 * HZ}px; width: ${390 * HZ}px; height: ${60 * HZ}px; }
  #gc-pzi { position: absolute; left: 0; top: 0; width: 390px; height: 60px; zoom: ${HZ}; color: #fff; font-family: 'Inter', sans-serif; }
`, `
    <div id="gc-glow" class="glow"></div>
    <div id="gc-line" class="txt" aria-label="Seu descanso termina em">${words('Seu descanso termina em')}</div>
    <div id="gc-pw"><div id="gc-pz"><div id="gc-pzi">${diMarkup('gc', ['0:03', '0:02', '0:01', 'Pronto'])}</div></div></div>
`, `
      tl.fromTo("#gc-glow", { opacity: 1, scale: 0.96 }, { opacity: 1, scale: 1.06, duration: 3.4, ease: "sine.inOut" }, 0);
      tl.fromTo("#gc-pw", { scale: ${f3(BIG * 0.985)}, x: -35, transformOrigin: "540px 1000px" }, { scale: ${f3(BIG)}, x: -35, duration: 2.0, ease: "sine.out" }, 0);
      tl.to("#gc-pw", { scale: 1, x: 0, duration: 0.5, ease: "power3.inOut" }, 2.0);
      tl.to("#gc-pw", { scale: 1.03, duration: 0.9, ease: "sine.inOut" }, 2.5);
      ${wordsIn('#gc-line', 0.12)}
      tl.fromTo("#gc-ring", { strokeDashoffset: ${ringC(6)} }, { strokeDashoffset: 0, duration: 3.0, ease: "none" }, 0);
      ${swap('#gc-t0', '#gc-t1', 1.0)}
      ${swap('#gc-t1', '#gc-t2', 2.0)}
      ${swap('#gc-t2', '#gc-t3', 3.0)}
      tl.fromTo("#gc-di", { scale: 1 }, { scale: 1.06, duration: 0.1, ease: "power2.out", immediateRender: false }, 3.0);
      tl.to("#gc-di", { scale: 1, duration: 0.3, ease: "power3.out" }, 3.1);
      ${wordsOut('#gc-line', 3.3)}
      tl.to("#gc-glow", { y: -560, scale: 1.3, duration: 0.6, ease: "power3.inOut" }, 3.4);
      tl.to("#gc-pw", { scale: ${f3(DI_END_SCALE)}, y: ${f3(DI_Y - 1000)}, duration: 0.6, ease: "power3.inOut" }, 3.4);
`);

// ---------- 2. ENTRADA (4-8, slot até 8,4): telemóvel genérico renderizado, inclina em 3D, toque, mergulho ----------
// Corpo grafite com rebordo fino e cantos arredondados; a ilha do gancho é a pílula do ecrã. Sem marca, sem botões.
const EN0 = 4.0;
const RIM = 36, PW = UW + 2 * RIM, PH = UH + 2 * RIM; // telemóvel em px de layout (ecrã = 1080 x 2398)
const ph = (s, cx, cy, rx = 0, ry = 0) => ({ scale: s, x: f3(cx - PW / 2), y: f3(cy - PH / 2), rotationX: rx, rotationY: ry });
const S0 = ph(L0S, 540, L0Y + (UH * L0S) / 2); // ecrã = L0 (a ilha do gancho encaixa)
const S1 = ph(0.46, 505, 930, 9, -18);
const S2 = ph(0.485, 505, 948, 4, -7);
const SF = 820 / UW; // v6: o mergulho acaba num painel dentro da área segura (x 95-915), o rebordo desvanece
const PTOP = 200; // topo do painel: status bar em y ~255
const S3 = ph(SF, 505, PTOP + (UH * SF) / 2);
const VBTN = [505 - (UW * SF) / 2 + 332 * Z * SF, PTOP + 146 * Z * SF]; // botão Vídeo no ecrã final
const entrada = scene('entrada', `
  #en-glow { left: 0; top: 300px; width: 1080px; height: 1400px; }
  #en-stage { position: absolute; inset: 0; perspective: 2600px; perspective-origin: 540px 900px; }
  #en-ph { position: absolute; left: 0; top: 0; width: ${PW}px; height: ${PH}px; border-radius: 156px; transform-origin: 50% 50%; }
  #en-rim { position: absolute; inset: 0; border-radius: 156px; background: linear-gradient(145deg, #2c2e35 0%, #121317 34%, #0b0c0f 62%, #1d1e23 100%); box-shadow: inset 0 0 0 2px rgba(255,255,255,0.13), inset 0 0 0 7px #08090b; }
  #en-scr { position: absolute; left: ${RIM}px; top: ${RIM}px; width: ${UW}px; height: ${UH}px; border-radius: 122px; overflow: hidden; background: #000; }
  #en-spec { position: absolute; left: -${UW}px; top: 0; width: ${UW * 3}px; height: ${UH}px; background: linear-gradient(105deg, rgba(255,255,255,0) 42%, rgba(255,255,255,0.05) 50%, rgba(255,255,255,0) 58%); pointer-events: none; }
  #en-gloss { position: absolute; inset: 0; background: linear-gradient(160deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0) 30%); pointer-events: none; }
  #en-txt { top: 262px; font-size: 54px; }
  #en-bot { position: absolute; left: 0; right: 0; top: 1470px; height: 450px; background: linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 36%, #000 100%); opacity: 0; }
  #en-edge { position: absolute; inset: 0; border-radius: 122px; border: 3px solid rgba(255,255,255,0.12); opacity: 0; pointer-events: none; }
  .u-isl { position: absolute; left: 50%; top: 11px; width: 120px; height: 35px; margin-left: -60px; border-radius: 999px; background: #000; border: 1px solid rgba(255,255,255,0.1); }
`, `
    <div id="en-glow" class="glow"></div>
    <div id="en-stage"><div id="en-ph">
      <div id="en-rim"></div>
      <div id="en-scr">
        <div class="u-screen" id="en-lock" style="zoom:${Z}">
          <div id="en-lockc">${lockScreen('el', { la: liveActivity('el', 'done', { top: 600 }), di: touch('el-touch', 195, 645) })}</div>
          ${diMarkup('el', ['Pronto'])}
        </div>
        <div class="u-screen" id="en-work" style="zoom:${Z};opacity:0">${workScreen('ew', { screenExtra: '<div class="u-isl"></div>' + touch('ew-touch', 332, 146) })}</div>
        <div id="en-spec"></div>
        <div id="en-gloss"></div>
        <div id="en-edge"></div>
      </div>
    </div></div>
    <div id="en-bot"></div>
    <div id="en-txt" class="txt" aria-label="Toque. Você está dentro.">${words('Toque. Você está dentro.')}</div>
`, `
      // 4,0: o ecrã bloqueado nasce à volta da ilha do gancho; o corpo do telemóvel aparece à volta do vidro
      tl.fromTo("#en-ph", ${JSON.stringify(S0)}, { ...${JSON.stringify(S0)}, duration: 0.15 }, 0);
      tl.fromTo("#en-rim", { opacity: 0, scale: 1.015 }, { opacity: 1, scale: 1, duration: 0.45, ease: "power3.out" }, 0.05);
      tl.fromTo("#en-glow", { opacity: 0.4 }, { opacity: 0.9, duration: 1.0, ease: "power2.out" }, 0);
      tl.fromTo("#en-lockc .u-clock, #en-lockc .u-date, #en-lockc .u-lock-ic", { opacity: 0, y: 14, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.4, ease: "power3.out", stagger: 0.04 }, 0.02);
      tl.fromTo("#el-la", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.45, ease: "expo.out" }, 0.08);
      tl.fromTo("#en-lockc .u-lock-btn, #en-lockc .u-home, #en-lockc .u-status", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power2.out" }, 0.15);
      // 4,15-5,1: inclina em 3D; 5,1-5,55: a câmara aproxima-se e endireita
      tl.to("#en-ph", { ...${JSON.stringify(S1)}, duration: 0.95, ease: "power3.inOut" }, 0.15);
      tl.to("#en-ph", { ...${JSON.stringify(S2)}, duration: 0.5, ease: "power3.out" }, 1.1);
      tl.fromTo("#en-spec", { x: 0 }, { x: ${UW * 1.6}, duration: 2.3, ease: "sine.inOut" }, 0.2);
      // 5,6: toque na Live Activity, o ecrã passa ao treino
      ${tap('#el-touch', 5.6 - EN0)}
      tl.fromTo("#en-work", { opacity: 0 }, { opacity: 1, duration: 0.22, ease: "power2.out" }, ${f3(5.66 - EN0)});
      tl.to("#en-lock", { opacity: 0, duration: 0.22, ease: "power2.in" }, ${f3(5.66 - EN0)});
      tl.to("#en-ph", { scale: ${f3(S2.scale * 1.02)}, duration: 0.85, ease: "sine.inOut" }, ${f3(5.6 - EN0)});
      ${wordsIn('#en-txt', 5.62 - EN0, { s: 0.06 })}
      ${wordsOut('#en-txt', 6.35 - EN0)}
      // 6,45-7,3: mergulho, o ecrã enche o quadro e o rebordo sai
      tl.to("#en-ph", { ...${JSON.stringify(S3)}, duration: 0.85, ease: "power3.inOut" }, ${f3(6.45 - EN0)});
      tl.to("#en-bot", { opacity: 1, duration: 0.5, ease: "power2.inOut" }, ${f3(6.6 - EN0)});
      tl.to("#en-glow", { opacity: 0, duration: 0.5, ease: "power2.in" }, ${f3(6.6 - EN0)});
      tl.to("#en-spec, #en-gloss", { opacity: 0, duration: 0.4, ease: "power2.in" }, ${f3(6.9 - EN0)});
      tl.to("#en-rim", { opacity: 0, duration: 0.35, ease: "power2.in" }, ${f3(6.95 - EN0)});
      tl.to("#en-edge", { opacity: 1, duration: 0.35, ease: "power2.out" }, ${f3(6.95 - EN0)});
      tl.to("#en-ph", { scale: ${f3(SF * 1.008)}, duration: 1.1, ease: "sine.out" }, ${f3(7.3 - EN0)});
      ${press('#ew-vbtn', 7.5 - EN0, 0.94)}
      tl.fromTo("#ew-von", { opacity: 0 }, { opacity: 1, duration: 0.12, ease: "power2.out" }, ${f3(7.5 - EN0 + 0.02)});
      ${tap('#ew-touch', 7.5 - EN0)}
`);

// ---------- 3. SUPINO (8-14, slot até 14,4): grafismo sobre o 3D real ----------
const TRACK = JSON.parse(readFileSync('assets/video/supino-track.json', 'utf8'));
const VT = 430; // topo da janela do vídeo (1080x1080)
const sm3 = (arr, f) => arr.map((_, i) => { const a = arr[Math.max(0, i - 1)], b = arr[i], c = arr[Math.min(arr.length - 1, i + 1)]; return (f(a) + 2 * f(b) + f(c)) / 4; });
const PX = sm3(TRACK, (d) => d.x), PY = sm3(TRACK, (d) => d.y);
const lastChest = (i) => { for (let j = i; j >= 0; j--) if (TRACK[j].chest) return TRACK[j].chest; return [510, 620]; };
const CX = sm3(TRACK.map((_, i) => lastChest(i)), (c) => c[0]), CY = sm3(TRACK.map((_, i) => lastChest(i)), (c) => c[1]);
// topo de cada repetição = mínimo local de y; fundo = máximo local
const tops = [0], bottoms = [];
for (let i = 3; i < PY.length - 3; i++) {
  const w = PY.slice(i - 12 < 0 ? 0 : i - 12, i + 13);
  if (PY[i] === Math.max(...w) && (!bottoms.length || i - bottoms.at(-1) > 30)) bottoms.push(i);
  if (PY[i] === Math.min(...w) && i - tops.at(-1) > 30) tops.push(i);
}
const SP0 = 8.0, SPD = 6.4;
const spT = (k) => f3(k / FPS);
const spSets = [];
const pathD = (a, b) => { let d = ''; for (let i = a; i <= b; i++) d += `${i === a ? 'M' : 'L'}${PX[i].toFixed(1)} ${PY[i].toFixed(1)}`; return d; };
const nFrames = Math.min(PY.length, Math.round(SPD * FPS));
for (let k = 0; k < nFrames; k++) {
  const r = tops.filter((t) => t <= k).length - 1;
  spSets.push([spT(k), `#sp-p${r}`, pathD(tops[r], k), f3(PX[k]), f3(PY[k]), f3(CX[k]), f3(CY[k])]);
}
const phases = []; // [início, fim, 'd'|'s']
tops.forEach((t, i) => { const b = bottoms.find((x) => x > t); if (b !== undefined) { phases.push([t, b, 'd']); const nt = tops[i + 1] ?? nFrames; phases.push([b, nt, 's']); } });
const LBL = [520, 760]; // ponto da etiqueta (coordenadas do vídeo)
const figSvg = readFileSync('tools/body-front-official.svg', 'utf8');
const supino = scene('supino', `
  #sp-bg { position: absolute; inset: 0; background: #000; }
  #sp-glow { left: 0; top: 700px; width: 1080px; height: 900px; }
  #sp-cam { position: absolute; left: 0; top: ${VT}px; width: 1080px; height: 1064px; }
  #sp-video { position: absolute; left: 0; top: 0; width: 1080px; height: 1064px; }
  #sp-svg { position: absolute; left: 0; top: 0; width: 1080px; height: 1064px; overflow: visible; }
  #sp-txt { top: 262px; font-size: 58px; }
  #sp-lbl { position: absolute; left: ${LBL[0] + 14}px; top: ${LBL[1] - 22}px; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 34px; font-weight: 600; letter-spacing: -0.015em; white-space: nowrap; opacity: 0; }
  #sp-rep { position: absolute; left: 130px; top: 1318px; display: flex; flex-direction: column; gap: 10px; opacity: 0; }
  #sp-rep-t { position: relative; height: 36px; width: 220px; font-size: 30px; font-weight: 600; color: rgba(255,255,255,0.78); }
  #sp-rep-t span { position: absolute; left: 0; top: 0; white-space: nowrap; }
  #sp-rep-b { width: 160px; height: 3px; border-radius: 3px; background: rgba(255,255,255,0.16); overflow: hidden; }
  #sp-rep-f { width: 100%; height: 100%; background: #fff; transform-origin: 0 50%; transform: scaleX(0); }
  #sp-figw { position: absolute; left: 820px; top: 1212px; width: 96px; height: 188px; opacity: 0; }
  #sp-figw svg { width: 96px; height: 188px; display: block; }
  #sp-fade { position: absolute; left: 0; top: 822px; width: 1080px; height: 244px; background: linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.7) 55%, #000 100%); }
  #sp-credit { position: absolute; left: 130px; width: 750px; top: 1446px; text-align: center; font-size: 28px; font-weight: 500; color: rgba(255,255,255,0.45); letter-spacing: -0.005em; white-space: nowrap; }
`, `
    <div id="sp-bg"></div>
    <div id="sp-glow" class="glow"></div>
    <div id="sp-cam">
      <video id="sp-video" class="clip" src="assets/video/supino-v4.mp4" muted playsinline data-start="0" data-duration="${SPD}" data-track-index="1"></video>
      <div id="sp-fade"></div>
      <svg id="sp-svg" viewBox="0 0 1080 1064">
        <g id="sp-paths" opacity="0" fill="none" stroke-linecap="round" stroke-linejoin="round">${tops.map((_, i) => `<g id="sp-p${i}"><path d="M0 0" stroke="#0a1128" stroke-opacity="0.85" stroke-width="9"/><path d="M0 0" stroke="#fff" stroke-width="3.4"/></g>`).join('')}</g>
        <circle id="sp-dot" r="10" fill="#fff" stroke="#0a1128" stroke-width="4" opacity="0" cx="${PX[0]}" cy="${PY[0]}"/>
        <line id="sp-lead" x1="${CX[0]}" y1="${CY[0]}" x2="${LBL[0]}" y2="${LBL[1]}" stroke="rgba(255,255,255,0.8)" stroke-width="2.2" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
        <circle id="sp-ldot" r="7" fill="#fff" opacity="0" cx="${CX[0]}" cy="${CY[0]}"/>
      </svg>
      <div id="sp-lbl">Peitoral maior</div>
    </div>
    <div id="sp-txt" class="txt" aria-label="Veja o músculo que trabalha.">${words('Veja o músculo que trabalha.')}</div>
    <div id="sp-rep"><div id="sp-rep-t"><span id="sp-rd">↓ Descida</span><span id="sp-rs" style="opacity:0">↑ Subida</span></div><div id="sp-rep-b"><div id="sp-rep-f"></div></div></div>
    <div id="sp-figw">${figSvg}</div>
    <div id="sp-credit">Animação 3D: Open Exercises Dataset, CC BY 4.0</div>
`, `
      tl.fromTo("#sp-bg", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power2.out" }, 0);
      tl.fromTo("#sp-glow", { opacity: 0 }, { opacity: 0.8, duration: 1.2, ease: "power2.out" }, 0.2);
      tl.fromTo("#sp-cam", { x: ${f3(VBTN[0] - 540)}, y: ${f3(VBTN[1] - VT - 560)}, scale: 0.1, opacity: 0, filter: "blur(12px)", transformOrigin: "540px 560px" }, { x: 0, y: 0, scale: 1, opacity: 1, filter: "blur(0px)", duration: 0.7, ease: "expo.out" }, 0.02);
      tl.fromTo("#sp-cam", { scale: 1 }, { scale: 1.07, duration: 4.95, ease: "sine.inOut", immediateRender: false }, 0.72);
      // trajeto da barra: um traço por repetição, segue o disco esquerdo frame a frame
      const T = ${JSON.stringify(spSets)};
      for (const [t, p, d, x, y, cx, cy] of T) {
        tl.set(p + " path", { attr: { d } }, Math.max(0, t - 0.001));
        tl.set("#sp-dot", { attr: { cx: x, cy: y } }, Math.max(0, t - 0.001));
        tl.set("#sp-lead", { attr: { x1: cx, y1: cy } }, Math.max(0, t - 0.001));
        tl.set("#sp-ldot", { attr: { cx, cy } }, Math.max(0, t - 0.001));
      }
      ${tops.slice(1).map((t, i) => `tl.to("#sp-p${i}", { opacity: 0, duration: 0.4, ease: "power2.out" }, ${spT(t)});`).join(' ')}
      tl.fromTo("#sp-paths, #sp-dot", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power2.out" }, 0.75);
      ${wordsIn('#sp-txt', 0.9)}
      tl.fromTo("#sp-credit", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.out" }, 0.8);
      // 10,0 (downbeat): etiqueta Peitoral maior ligada ao músculo
      tl.fromTo("#sp-ldot", { opacity: 0, scale: 0.4, transformOrigin: "center" }, { opacity: 1, scale: 1, duration: 0.2, ease: "power3.out" }, 2.0);
      tl.fromTo("#sp-lead", { attr: { "stroke-dashoffset": 1 } }, { attr: { "stroke-dashoffset": 0 }, duration: 0.35, ease: "power3.out" }, 2.02);
      tl.fromTo("#sp-lbl", { opacity: 0, x: -10, filter: "blur(8px)" }, { opacity: 1, x: 0, filter: "blur(0px)", duration: 0.4, ease: "power3.out" }, 2.25);
      // ponte para o mapa: silhueta oficial (bodyPaths.js) com o peito aceso
      tl.fromTo("#sp-figw", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: "power3.out" }, 3.0);
      tl.fromTo("#spf-peito", { fill: "#3a4f84" }, { fill: "#e6edff", duration: 0.25, ease: "power2.out" }, 3.3);
      tl.fromTo("#spfg-peito", { opacity: 0 }, { opacity: 0.8, duration: 0.35, ease: "power2.out" }, 3.3);
      // marcador de tempo da repetição
      tl.fromTo("#sp-rep", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power2.out" }, 1.4);
      ${phases.map(([a, b, kind]) => `tl.set("#sp-rd", { opacity: ${kind === 'd' ? 1 : 0} }, ${spT(a)}); tl.set("#sp-rs", { opacity: ${kind === 's' ? 1 : 0} }, ${spT(a)}); tl.fromTo("#sp-rep-f", { scaleX: 0 }, { scaleX: 1, duration: ${f3((b - a) / FPS)}, ease: "sine.inOut", immediateRender: false }, ${spT(a)});`).join('\n      ')}
      // saída
      ${wordsOut('#sp-txt', 5.15)}
      tl.to("#sp-credit, #sp-rep, #sp-figw", { opacity: 0, duration: 0.3, ease: "power2.in" }, 5.35);
      tl.to("#sp-lbl, #sp-lead, #sp-ldot", { opacity: 0, duration: 0.25, ease: "power2.in" }, 5.4);
      tl.to("#sp-cam", { scale: 0.72, y: -160, opacity: 0, filter: "blur(10px)", duration: 0.55, ease: "power2.in" }, 5.6);
`);

// ---------- 4. REGISTO (14-20, slot 13,7-20,1): a câmara aproxima-se da barra a cada toque ----------
const RG0 = 13.7, RZ = 2.18, RX = 80, RY = 83;
const rgT = (abs) => f3(abs - RG0);
const caret = (cls = '') => `<i class="rg-caret ${cls}" style="display:inline-block;width:2px;height:26px;background:#fff;vertical-align:-3px;margin:0 2px"></i>`;
const wInner = `<span id="rw-w0" class="u-ph" style="position:absolute">${caret()}60</span><span id="rw-w1" style="position:absolute;opacity:0">62,5${caret()}</span><span id="rw-w2" style="position:absolute;opacity:0">65${caret('rg-cw')}</span><span id="rw-w3" class="u-ph" style="position:absolute;opacity:0">60</span>`;
const rInner = `<span id="rw-r0" class="u-ph" style="position:absolute">8</span><span id="rw-r1" style="position:absolute;opacity:0">8${caret('rg-cr')}</span><span id="rw-r2" class="u-ph" style="position:absolute;opacity:0">8</span>`;
const restPill = `<span class="u-rest" id="rw-rest" style="left:50%;margin-left:-38px;opacity:0">${ring('rw-ring', 16, 6, 2, 0)}<span style="position:relative;display:inline-block;width:28px;height:15px">${stack('rw-rt', ['1:30', '1:29'])}</span></span>`;
const keyboard = `<div class="u-kb" id="rw-kb">
  <div class="u-tb" data-layout-allow-overlap><div class="u-tb-set" id="rw-tbw" data-layout-allow-overlap><div class="u-tb-l"><div class="u-tbb" id="rw-m25">-2,5</div><div class="u-tbb" id="rw-p25">+2,5</div><div class="u-tbb" id="rw-reps" style="color:#f1f2f4">Repetições</div></div><div class="u-tbb ok">OK</div></div>
  <div class="u-tb-set" id="rw-tbr" data-layout-allow-overlap style="opacity:0"><div class="u-tb-l"><div class="u-tbb">-1</div><div class="u-tbb">+1</div><div class="u-tbb fin" id="rw-fin">${icon(ICON.check, 14, 2.25)}<span>Concluir série</span></div></div><div class="u-tbb ok">OK</div></div></div>
  <div class="u-keys">${['1', '2<small>ABC</small>', '3<small>DEF</small>', '4<small>GHI</small>', '5<small>JKL</small>', '6<small>MNO</small>', '7<small>PQRS</small>', '8<small>TUV</small>', '9<small>WXYZ</small>'].map((k) => `<div class="u-key">${k.replace(/^(\d)/, '<span>$1</span>')}</div>`).join('')}<div class="u-key fn">,</div><div class="u-key">0</div><div class="u-key fn">${icon(ICON.del, 22, 1.6)}</div></div>
</div>`;
const regScreen = workScreen('rw', {
  weight: wInner, reps: rInner, headerExtra: restPill,
  screenExtra: keyboard + touch('rw-tc1', 112, 381) + touch('rw-tc2', 96, 620) + touch('rw-tc3', 96, 620) + touch('rw-tc4', 175, 620) + touch('rw-tc5', 196, 620)
});
const PILL = [RX + 195 * RZ, 190 + 100 * RZ];
const RYK = -62; // v7: com o teclado aberto a barra de séries sobe para o centro
const TBY = RYK + 620 * RZ; // centro da barra de atalhos no ecrã
const zoomTo = (s, at) => `tl.to("#rg-cam", { scale: ${s}, duration: 0.38, ease: "power3.out" }, ${rgT(at)});`;
const ISO = '#rg-scr .u-status, #rg-scr .u-pause, #rg-scr .u-head-rt, #rg-scr .u-hud-t, #rg-scr .u-prog, #rg-scr .u-title, #rw-vbtn, #rg-scr .u-hint, #rw-card, #rg-scr .u-list-h, #rg-scr .u-list';
const registo = scene('registo', `
  #rg-bg { position: absolute; inset: 0; background: #000; }
  #rg-cam { position: absolute; inset: 0; }
  #rg-glow { left: 0; top: 380px; width: 1080px; height: 800px; opacity: 0; background: radial-gradient(ellipse at 50% 50%, rgba(20,33,68,1) 0%, rgba(14,24,52,0.75) 42%, rgba(0,0,0,0) 74%); }
  #rg-pos { position: absolute; left: ${RX}px; top: ${RY}px; width: ${390 * RZ}px; height: ${866 * RZ}px; }
  #rg-dim { position: absolute; left: 0; right: 0; top: 0; height: 548px; background: linear-gradient(180deg, #000 0%, #000 86%, rgba(0,0,0,0) 100%); }
  #rg-bot { position: absolute; left: 0; right: 0; top: 1540px; height: 380px; background: linear-gradient(180deg, rgba(0,0,0,0) 0%, #000 42%, #000 100%); }
  #rg-t1, #rg-t2 { top: 300px; }
`, `
    <div id="rg-bg"></div>
    <div id="rg-glow" class="glow"></div>
    <div id="rg-cam"><div id="rg-pos"><div class="u-screen" id="rg-scr" style="zoom:${RZ}">${regScreen}</div></div></div>
    <div id="rg-dim"></div>
    <div id="rg-bot"></div>
    <div id="rg-t1" data-layout-allow-overlap class="txt" aria-label="Sua última carga já está aqui.">${words('Sua última carga já está aqui.')}</div>
    <div id="rg-t2" data-layout-allow-overlap class="txt" aria-label="Registre a série com o polegar.">${words('Registre a série com o polegar.')}</div>
`, `
      tl.fromTo("#rg-bg", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "power2.inOut" }, 0);
      tl.fromTo("#rg-pos", { opacity: 0, scale: 1.04, filter: "blur(12px)", transformOrigin: "50% 40%" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.6, ease: "power3.out" }, 0.15);
      tl.fromTo("#rg-dim", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power2.out" }, 0.1);
      tl.set("#rg-cam", { transformOrigin: "505px ${f3(TBY)}px" }, 0);
      // 14,5: campo carga, teclado e barra sobem
      ${tap('#rw-tc1', 14.5 - RG0)}
      tl.fromTo("#rw-wbg", { opacity: 0 }, { opacity: 1, duration: 0.12 }, ${rgT(14.5)});
      tl.fromTo("#rw-kb", { y: 300 }, { y: 0, duration: 0.42, ease: "expo.out" }, ${rgT(14.52)});
      tl.to("#rg-pos", { y: ${RYK - RY}, duration: 0.5, ease: "power3.out" }, ${rgT(14.52)});
      tl.to("#rg-pos", { y: ${RYK - RY - 44}, duration: 3.0, ease: "none" }, ${rgT(15.02)});
      ${zoomTo(1.01, 14.55)}
      ${[14.5, 15.0, 15.5, 16.0, 16.5, 17.0, 17.5].map((t, i) => `tl.set(".rg-caret", { opacity: ${i % 2 ? 0.15 : 1} }, ${rgT(t + 0.25)});`).join(' ')}
      ${wordsIn('#rg-t1', 0.5)}
      // 15,0 e 15,5: +2,5 duas vezes, a câmara aproxima-se
      ${zoomTo(1.02, 14.95)} ${tap('#rw-tc2', 15.0 - RG0)} ${press('#rw-p25', 15.0 - RG0)} ${swap('#rw-w0', '#rw-w1', 15.0 - RG0)}
      ${zoomTo(1.03, 15.45)} ${tap('#rw-tc3', 15.5 - RG0)} ${press('#rw-p25', 15.5 - RG0)} ${swap('#rw-w1', '#rw-w2', 15.5 - RG0)}
      ${wordsOut('#rg-t1', 16.0 - RG0)}
      // 16,5: Repetições
      ${zoomTo(1.035, 16.45)} ${tap('#rw-tc4', 16.5 - RG0)} ${press('#rw-reps', 16.5 - RG0)}
      tl.to("#rw-tbw", { opacity: 0, duration: 0.12, ease: "power2.in" }, ${rgT(16.52)});
      tl.fromTo("#rw-tbr", { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.18, ease: "power3.out" }, ${rgT(16.58)});
      tl.to("#rw-wbg", { opacity: 0, duration: 0.12 }, ${rgT(16.52)});
      tl.set(".rg-cw", { display: "none" }, ${rgT(16.52)});
      tl.fromTo("#rw-rbg", { opacity: 0 }, { opacity: 1, duration: 0.12 }, ${rgT(16.52)});
      ${swap('#rw-r0', '#rw-r1', 16.52 - RG0)}
      ${wordsIn('#rg-t2', 16.45 - RG0)}
      ${wordsOut('#rg-t2', 17.65 - RG0)}
      // 18,0: Concluir série
      tl.to("#rg-cam", { scale: 1.04, y: -34, duration: 1.12, ease: "sine.inOut" }, ${rgT(16.86)});
      ${tap('#rw-tc5', 18.0 - RG0)} ${press('#rw-fin', 18.0 - RG0, 0.94)}
      tl.to("#rw-kb", { y: 300, duration: 0.32, ease: "power2.in" }, ${rgT(18.08)});
      tl.to("#rw-rbg", { opacity: 0, duration: 0.15 }, ${rgT(18.05)});
      ${swap('#rw-w2', '#rw-w3', 18.12 - RG0)} ${swap('#rw-r1', '#rw-r2', 18.12 - RG0)}
      ${swap('#rw-s2', '#rw-s3', 18.12 - RG0)} ${swap('#rw-c2', '#rw-c3', 18.12 - RG0)}
      ${swap('#rw-r2a', '#rw-r2b', 18.1 - RG0)}
      tl.fromTo("#rw-r2t", { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(1.6)" }, ${rgT(18.05)});
      tl.to("#rw-prog", { width: "50%", duration: 0.3, ease: "power2.out" }, ${rgT(18.05)});
      tl.to("#rw-hudn", { opacity: 0, duration: 0.12 }, ${rgT(18.2)});
      tl.fromTo("#rw-rest", { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.16, ease: "power3.out" }, ${rgT(18.25)});
      tl.fromTo("#rw-ring", { strokeDashoffset: ${ringC(6)} }, { strokeDashoffset: ${f3(ringC(6) * (1 - 2 / 90))}, duration: ${f3(20.1 - 18.25)}, ease: "none" }, ${rgT(18.25)});
      ${cut('#rw-rt0', '#rw-rt1', 19.25 - RG0)}
      tl.to("#rg-dim", { opacity: 0, duration: 0.3, ease: "power2.inOut" }, ${rgT(18.5)});
      tl.to("#rg-cam", { scale: 1, y: 0, duration: 0.5, ease: "power3.inOut" }, ${rgT(18.1)});
      tl.to("#rg-pos", { y: ${190 - RY}, duration: 0.5, ease: "power3.inOut" }, ${rgT(18.1)});
      // 18,75: isola a pílula do descanso (o resto sai antes do zoom, nada fica cortado na borda)
      tl.to("${ISO}", { opacity: 0, duration: 0.23, ease: "power2.inOut" }, ${rgT(18.62)});
      tl.to("#rg-glow", { opacity: 1, duration: 0.3, ease: "power2.out" }, ${rgT(18.6)});
      tl.to("#rg-scr", { backgroundColor: "rgba(0,0,0,0)", duration: 0.23, ease: "power2.inOut" }, ${rgT(18.62)});
      tl.to("#rw-head", { backgroundColor: "rgba(0,0,0,0)", borderBottomColor: "rgba(255,255,255,0)", duration: 0.23, ease: "power2.inOut" }, ${rgT(18.62)});
      tl.to("#rg-cam", { scale: 2.2, y: 350, transformOrigin: "${f3(PILL[0])}px ${f3(PILL[1])}px", duration: 0.55, ease: "expo.out" }, ${rgT(18.85)});
      tl.to("#rg-cam", { scale: 2.5, y: 320, duration: 0.95, ease: "sine.inOut" }, ${rgT(19.15)});
      tl.fromTo("#rg-glow", { scale: 1 }, { scale: 1.25, duration: 1.2, ease: "sine.inOut", immediateRender: false }, ${rgT(18.9)});
`);

// ---------- 5. LIVE ACTIVITY (20-26, slot 19,8-26,0) ----------
const BQ0 = 19.8, BZ = 1.6, BX = 193, BY = 360;
const bT = (abs) => f3(abs - BQ0);
const laTimes = ['1:29', '1:28', '1:43', '1:42', '1:41', '1:40'];
const laSwitch = [20.9, 22.05, 23.05, 24.05, 25.05];
const diVals = ['1:41', '1:33', '1:12', '0:51', '0:33', '0:19', '0:09', '0:04', '0:01'];
const diSwitch = [24.55, 24.7, 24.83, 24.94, 25.03, 25.11, 25.17, 25.21];
const laTime = `<span style="position:absolute;inset:0">${stack('bl-lt', laTimes, 'right:0;')}</span>`;
const dix = `<div id="bl-dix" style="position:absolute;left:10px;top:11px;width:370px;height:142px;border-radius:44px;background:#000;border:1px solid rgba(255,255,255,0.28);clip-path:inset(0px 100px 105px 100px round 18.5px);opacity:0">
  <div id="bl-dxa" style="position:absolute;inset:0;padding:16px 20px">
    <div style="display:flex;align-items:center;gap:12px"><div class="u-badge" style="width:36px;height:36px"><img src="assets/ab-logo-branco.svg" alt="" style="width:24px;height:24px"></div>
      <div class="u-la-mid"><span class="u-la-k" style="font-size:10px">A SEGUIR</span><span class="u-la-n" style="font-size:14px">Supino Reto com Barra</span><span class="u-la-i" style="font-size:11px">Série 3 de 4 · 65 kg × 8</span></div>
      <div style="position:relative;width:70px;height:32px"><span style="position:absolute;inset:0;font-family:'Plus Jakarta Sans';font-size:26px;font-weight:700;line-height:32px;letter-spacing:-0.03em;font-variant-numeric:tabular-nums">${stack('bl-dv', diVals)}</span></div></div>
    <div class="u-bar" style="margin-top:12px"><i id="bl-dbar" style="transform:scaleX(0.07)"></i></div>
    <div class="u-la-btns" style="margin-top:9px"><div class="u-la-b add" style="height:30px">+15s</div><div class="u-la-b skip" style="height:30px;filter:blur(3px);opacity:0.55">Saltar</div></div>
  </div>
  <div id="bl-dxb" style="position:absolute;inset:0;padding:30px 20px;opacity:0">
    <div style="display:flex;align-items:center;gap:12px"><div class="u-badge" style="width:36px;height:36px"><img src="assets/ab-logo-branco.svg" alt="" style="width:24px;height:24px"></div>
      <div class="u-la-mid"><span class="u-la-k" style="font-size:10px">DESCANSO CONCLUÍDO</span><span class="u-la-n" style="font-size:13px">Hora da série 3 · Supino Reto com Barra</span></div>
      <span id="bl-dok" style="width:30px;height:30px;border-radius:999px;background:#fff;color:#000;display:flex;align-items:center;justify-content:center;flex-shrink:0">${icon(ICON.check, 18, 3)}</span></div>
    <div class="u-bar" style="margin-top:26px"><i></i></div>
  </div>
</div>`;
const camTo = (pt, s, scr) => ({ x: f3(scr[0] - s * (BX + pt[0] * BZ)), y: f3(scr[1] - s * (BY + pt[1] * BZ)), scale: s });
const B_CARD = camTo([195, 627], 830 / (366 * BZ), [505, 965]);
const E_DI = camTo([195, 82], 1.32, [505, 860]);
const LOCKBITS = '#bq-pos .u-clock, #bq-pos .u-date, #bq-pos .u-lock-ic, #bq-pos .u-status, #bl-di, #bq-pos .u-lock-btn, #bq-pos .u-home';
const bloqueio = scene('bloqueio', `
  #bq-bg { position: absolute; inset: 0; background: #000; }
  #bq-glow { left: 40px; top: 900px; width: 1000px; height: 760px; background: radial-gradient(ellipse at 50% 50%, rgba(20,33,68,1) 0%, rgba(14,24,52,0.75) 42%, rgba(0,0,0,0) 74%); }
  #bq-cam { position: absolute; inset: 0; transform-origin: 0 0; }
  #bq-pos { position: absolute; left: ${BX}px; top: ${BY}px; }
  #bq-t1 { top: 262px; font-size: 56px; }
  #bq-t2 { top: 330px; }
  #bq-big { position: absolute; left: 130px; width: 750px; top: 500px; height: 240px; opacity: 0; font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 700; font-size: 230px; line-height: 240px; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
  #bq-big span { position: absolute; left: 0; right: 0; top: 0; text-align: center; }
  .bl-rip { position: absolute; width: 60px; height: 60px; margin: -30px 0 0 -30px; border-radius: 999px; border: 1.5px solid rgba(255,255,255,0.7); opacity: 0; }
`, `
    <div id="bq-bg"></div>
    <div id="bq-glow" class="glow"></div>
    <div id="bq-cam"><div id="bq-pos"><div class="u-screen" style="zoom:${BZ};background:transparent">
      ${lockScreen('bl', { la: liveActivity('bl', 'active', { top: 560, time: laTime }), di: touch('bl-tc', 109.5, 662) + '<div class="bl-rip" id="bl-rip" style="left:109.5px;top:662px"></div>' })}
      ${diMarkup('bl', laTimes)}
      ${dix}
    </div></div></div>
    <div id="bq-t1" class="txt" aria-label="Descanso na tela bloqueada.">${words('Descanso na tela bloqueada.')}</div>
    <div id="bq-big">${stack('bq-n', ['1:28', '1:43', '1:42'], 'left:0;')}</div>
    <div id="bq-t2" class="txt" aria-label="+15s sem abrir o app.">${words('+15s sem abrir o app.')}</div>
`, `
      tl.fromTo("#bq-bg", { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power2.out" }, 0);
      tl.fromTo("#bq-glow", { opacity: 0.6 }, { opacity: 0.9, duration: 1.0, ease: "power2.out" }, 0);
      tl.fromTo("#bq-pos .u-clock, #bq-pos .u-date, #bq-pos .u-lock-ic", { opacity: 0, y: 16, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.45, ease: "power3.out", stagger: 0.05 }, 0.12);
      tl.fromTo("#bq-pos .u-status, #bq-pos .u-lock-btn, #bq-pos .u-home, #bl-di", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power2.out" }, 0.18);
      tl.fromTo("#bl-la", { opacity: 0, y: -320, scale: 0.55, filter: "blur(8px)" }, { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 0.6, ease: "expo.out" }, 0.05);
      ${laSwitch.map((t, i) => (t === 22.05 ? swap(`#bl-lt${i}`, `#bl-lt${i + 1}`, bT(t), -1) : cut(`#bl-lt${i}`, `#bl-lt${i + 1}`, bT(t)))).join(' ')}
      ${laSwitch.map((t, i) => cut(`#bl-t${i}`, `#bl-t${i + 1}`, bT(t))).join(' ')}
      tl.fromTo("#bl-labar", { scaleX: 0.02 }, { scaleX: 0.035, duration: ${bT(22.05)}, ease: "none" }, 0);
      ${wordsIn('#bq-t1', 0.2)}
      ${wordsOut('#bq-t1', bT(21.2))}
      // 20,72: o resto do ecrã bloqueado sai; 20,9 a cápsula inteira enche a largura útil (x 90-920, cantos à vista dos dois lados)
      tl.to("${LOCKBITS}", { opacity: 0, duration: 0.2, ease: "power2.inOut" }, ${bT(20.72)});
      tl.fromTo("#bq-cam", { x: 0, y: 0, scale: 1 }, { ...${JSON.stringify(B_CARD)}, duration: 0.5, ease: "power3.inOut" }, ${bT(20.9)});
      tl.fromTo("#bl-skip", { filter: "blur(0px)", opacity: 1 }, { filter: "blur(4px)", opacity: 0.5, duration: 0.4, ease: "power2.out" }, ${bT(20.95)});
      // 21,5: toque com aro
      ${tap('#bl-tc', bT(21.5))} ${press('#bl-add', bT(21.5), 0.95)}
      tl.set("#bl-rip", { opacity: 0.9, scale: 0.5 }, ${bT(21.5)}); tl.to("#bl-rip", { opacity: 0, scale: 2.6, duration: 0.55, ease: "power2.out" }, ${bT(21.5)});
      // 21,6: a contagem em grande por cima da cápsula; 22,05 salta 1:28 -> 1:43 (na cápsula também)
      tl.fromTo("#bq-big", { opacity: 0, y: 24, filter: "blur(12px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.4, ease: "power3.out" }, ${bT(21.6)});
      tl.fromTo("#bq-big", { scale: 1, transformOrigin: "505px 615px" }, { scale: 1.05, duration: 1.6, ease: "sine.inOut", immediateRender: false }, ${bT(21.65)});
      ${swap('#bq-n0', '#bq-n1', bT(22.05), -1)}
      ${cut('#bq-n1', '#bq-n2', bT(23.05))}
      tl.fromTo("#bl-lat", { scale: 1, transformOrigin: "100% 50%" }, { scale: 1.08, duration: 0.12, ease: "power2.out", immediateRender: false }, ${bT(22.05)});
      tl.to("#bl-lat", { scale: 1, duration: 0.3, ease: "power3.out" }, ${bT(22.17)});
      ${wordsIn('#bq-t2', bT(22.1))}
      ${wordsOut('#bq-t2', bT(23.1))}
      // 23,25: cápsula e contagem saem; 23,47 a ilha aparece já no sítio (sem vazio)
      tl.to("#bl-la, #bq-big", { opacity: 0, duration: 0.2, ease: "power2.in" }, ${bT(23.25)});
      tl.set("#bq-cam", ${JSON.stringify(E_DI)}, ${bT(23.46)});
      tl.fromTo("#bl-di", { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.25, ease: "power3.out", immediateRender: false }, ${bT(23.47)});
      tl.fromTo("#bl-ring", { strokeDashoffset: ${f3(ringC(6) * (1 - 6 / 105))} }, { strokeDashoffset: ${f3(ringC(6) * (1 - 7 / 105))}, duration: 0.6, ease: "none" }, ${bT(23.4)});
      tl.to("#bl-di", { opacity: 0, duration: 0.15 }, ${bT(24.0)});
      tl.set("#bl-dix", { opacity: 1 }, ${bT(24.0)});
      tl.fromTo("#bl-dix", { clipPath: "inset(0px 100px 105px 100px round 18.5px)" }, { clipPath: "inset(0px 0px 0px 0px round 44px)", duration: 0.5, ease: "expo.out" }, ${bT(24.0)});
      tl.fromTo("#bl-dxa", { opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.3, ease: "power2.out" }, ${bT(24.1)});
      ${diSwitch.map((t, i) => cut(`#bl-dv${i}`, `#bl-dv${i + 1}`, bT(t))).join(' ')}
      tl.fromTo("#bl-dbar", { scaleX: 0.07 }, { scaleX: 0.99, duration: 0.7, ease: "power2.in" }, ${bT(24.55)});
      tl.to("#bl-dxa", { opacity: 0, duration: 0.1 }, ${bT(25.3)});
      tl.fromTo("#bl-dxb", { opacity: 0 }, { opacity: 1, duration: 0.14, ease: "power2.out" }, ${bT(25.3)});
      tl.fromTo("#bl-dok", { scale: 0.5 }, { scale: 1, duration: 0.3, ease: "back.out(1.8)" }, ${bT(25.3)});
      tl.to("#bq-cam", { scale: ${f3(E_DI.scale * 1.05)}, x: ${f3(505 - E_DI.scale * 1.05 * (BX + 195 * BZ))}, y: ${f3(860 - E_DI.scale * 1.05 * (BY + 82 * BZ))}, duration: 2.53, ease: "none" }, ${bT(23.47)});
      tl.fromTo("#bq-glow", { scale: 1, opacity: 1 }, { scale: 1.3, opacity: 0.55, duration: 0.95, ease: "sine.inOut", immediateRender: false }, ${bT(23.3)});
      tl.to("#bq-glow", { scale: 1.1, opacity: 1, duration: 1.0, ease: "sine.inOut" }, ${bT(24.25)});
`);

// ---------- 6. LOOP (26-30) ----------
const LP0 = 26.0;
const lT = (abs) => f3(abs - LP0);
const body = readFileSync('tools/body-map-front.svg', 'utf8') + readFileSync('tools/body-map-back.svg', 'utf8');
const loop = scene('loop', `
  #lp-glow { left: 40px; top: 560px; width: 1000px; height: 820px; background: radial-gradient(ellipse at 50% 50%, rgba(20,33,68,1) 0%, rgba(14,24,52,0.75) 42%, rgba(0,0,0,0) 74%); }
  #lp-q { top: 820px; font-size: 74px; }
  #lp-map { position: absolute; inset: 0; }
  #lp-floor { position: absolute; left: 0; right: 0; top: 620px; height: 760px; background: radial-gradient(ellipse 55% 45% at 50% 55%, #0a1128 0%, rgba(10,17,40,0) 100%); }
  .lp-fig { position: absolute; top: 520px; width: 405px; height: 790px; overflow: visible; }
  #lp-front { left: 95px; }
  #lp-back { left: 515px; }
  #lp-t { top: 300px; }
  #lp-sheet { position: absolute; left: 0; right: 0; top: 1920px; height: 1960px; background: #0a1128; border-top-left-radius: 44px; border-top-right-radius: 44px; border-top: 1px solid rgba(255,255,255,0.08); }
  #lp-handle { position: absolute; left: 490px; top: 22px; width: 100px; height: 9px; border-radius: 9px; background: rgba(255,255,255,0.22); }
  #lp-sh-t { position: absolute; left: 130px; top: 74px; font-family: 'Plus Jakarta Sans'; font-size: 56px; font-weight: 700; letter-spacing: -0.03em; opacity: 0; }
  #lp-sh-s { position: absolute; left: 130px; top: 158px; font-size: 34px; font-weight: 500; color: #b9bcc6; filter: blur(16px); opacity: 0; }
`, `
    <div id="lp-glow" class="glow"></div>
    <div id="lp-q" class="txt" aria-label="E amanhã, treina o quê?">${words('E amanhã, treina o quê?')}</div>
    <div id="lp-map"><div id="lp-floor"></div>${body}
      <div class="u-touch" id="lp-tc" style="left:262px;top:705px;width:92px;height:92px;margin:-46px 0 0 -46px"></div></div>
    <div id="lp-t" class="txt" aria-label="A resposta está no mapa.">${words('A resposta está no mapa.')}</div>
    <div id="lp-sheet"><div id="lp-handle"></div><div id="lp-sh-t">Peito</div><div id="lp-sh-s">Fresco em cerca de 18 h</div></div>
`, `
      tl.fromTo("#lp-glow", { opacity: 0.7, scale: 0.92 }, { opacity: 1, scale: 1.08, duration: 3.4, ease: "sine.inOut" }, 0);
      ${wordsIn('#lp-q', 0.02, { s: 0.08 })}
      tl.fromTo("#lp-q", { scale: 1, transformOrigin: "505px 900px" }, { scale: 1.05, duration: 1.4, ease: "sine.out" }, 0);
      ${wordsOut('#lp-q', 1.12)}
      tl.fromTo("#lp-map", { opacity: 0, scale: 1.06, filter: "blur(10px)", transformOrigin: "505px 900px" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.5, ease: "power3.out" }, ${lT(27.3)});
      tl.fromTo("#lp-map", { scale: 1 }, { scale: 1.04, duration: 2.1, ease: "sine.inOut", immediateRender: false }, ${lT(27.8)});
      const hit = (sel, glow, color, op, at) => {
        tl.fromTo(sel, { fill: "#16213d" }, { fill: color, duration: 0.18, ease: "power2.out" }, at);
        tl.fromTo(glow, { opacity: 0 }, { opacity: op, duration: 0.25, ease: "power2.out" }, at);
      };
      hit("#lpf-peito", "#lpfg-peito", "#d3dcf1", 0.45, ${lT(27.6)});
      hit("#lpf-ombros, #lpb-ombros", "#lpfg-ombros, #lpbg-ombros", "#8ea6d6", 0.3, ${lT(27.95)});
      hit("#lpb-triceps", "#lpbg-triceps", "#6a84b6", 0.2, ${lT(28.3)});
      ${wordsIn('#lp-t', lT(27.45))}
      ${tap('#lp-tc', lT(28.7))}
      tl.to("#lp-t .w", { opacity: 0, filter: "blur(8px)", duration: 0.3, ease: "power2.in", stagger: 0.02 }, ${lT(28.9)});
      tl.fromTo("#lp-sheet", { y: 0 }, { y: -600, duration: 0.6, ease: "expo.out" }, ${lT(28.75)});
      tl.fromTo("#lp-sh-t", { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power2.out" }, ${lT(29.0)});
      tl.fromTo("#lp-sh-s", { opacity: 0 }, { opacity: 0.45, duration: 0.2, ease: "power2.out" }, ${lT(29.05)});
      tl.to("#lp-sheet", { y: -1950, duration: 0.55, ease: "power3.in" }, ${lT(29.42)});
      tl.to("#lp-map", { opacity: 0.3, y: -260, duration: 0.55, ease: "power3.in" }, ${lT(29.42)});
`);

// ---------- 7. FECHO (30-34) ----------
const fecho = scene('fecho', `
  #fc-navy { position: absolute; inset: 0; background: #0a1128; }
  #fc-all { position: absolute; inset: 0; }
  #fc-halo { position: absolute; left: 105px; top: 400px; width: 800px; height: 800px; border-radius: 50%; background: radial-gradient(circle at 50% 50%, rgba(29,53,87,0.62) 0%, rgba(10,17,40,0.5) 38%, rgba(0,0,0,0) 70%); }
  #fc-logo { position: absolute; left: ${505 - 190}px; top: ${800 - 190}px; width: 380px; height: 380px; }
  #fc-l1 { top: 1040px; }
  #fc-l2 { top: 1040px; }
  #fc-l2 .s { display: block; font-size: 46px; font-weight: 500; color: rgba(255,255,255,0.72); margin-top: 14px; }
`, `
    <div id="fc-navy"></div>
    <div id="fc-all">
      <div id="fc-halo"></div>
      <img id="fc-logo" src="assets/ab-logo-branco.svg" alt="AB Fitness">
      <div id="fc-l1" class="txt" aria-label="Feito para quem treina sozinho.">${words('Feito para quem treina sozinho.')}</div>
      <div id="fc-l2" class="txt" aria-label="Acesso antecipado. Link na bio.">${words('Acesso antecipado.')}<span class="s">${words('Link na bio.')}</span></div>
    </div>
`, `
      tl.fromTo("#fc-navy", { opacity: 1 }, { opacity: 0, duration: 1.0, ease: "power1.out" }, 0.05);
      tl.fromTo("#fc-logo", { clipPath: "circle(0% at 50% 50%)", scale: 0.9 }, { clipPath: "circle(72% at 50% 50%)", scale: 1, duration: 0.5, ease: "expo.out" }, 0.08);
      tl.fromTo("#fc-halo", { opacity: 1, scale: 0.85 }, { opacity: 1, scale: 1.3, duration: 4.0, ease: "none" }, 0);
      tl.fromTo("#fc-all", { scale: 1, transformOrigin: "505px 900px" }, { scale: 1.09, duration: 4.0, ease: "none" }, 0);
      tl.to("#fc-logo", { y: -70, duration: 0.6, ease: "power3.inOut" }, 0.55);
      ${wordsIn('#fc-l1', 0.72)}
      ${wordsOut('#fc-l1', 1.85)}
      ${wordsIn('#fc-l2', 2.0, { s: 0.07 })}
`);

// =====================================================================================
const SC = [
  ['gancho', 0, 4.0], ['entrada', 4.0, 4.4], ['supino', 8.0, 6.4], ['registo', 13.7, 6.4],
  ['bloqueio', 19.8, 6.2], ['loop', 26.0, 4.0], ['fecho', 30.0, 4.0]
];
const files = { gancho, entrada, supino, registo, bloqueio, loop, fecho };
for (const [id, src] of Object.entries(files)) writeFileSync(`compositions/${id}.html`, src);
const index = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1080px; height: 1920px; overflow: hidden; background: #000; }
      #root { width: 100%; height: 100%; background: #000; }
    </style>
  </head>
  <body>
    <!-- Campanha 01 "Entrar dentro do app" · v3 · teste sem trilha · grelha 120 BPM (compasso 2,0 s). Secções: 0-4 gancho, 4-8 entrada, 8-14 supino, 14-20 registo, 20-26 Live Activity, 26-30 loop, 30-34 fecho -->
    <div id="root" data-composition-id="main" data-start="0" data-duration="34" data-fps="30" data-width="1080" data-height="1920">
${SC.map(([id, s, d], i) => `      <div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-start="${s}" data-duration="${d}" data-track-index="${i % 2 + 1}" data-track-kind="graphics" data-width="1080" data-height="1920" style="z-index:${i + 1}"></div>`).join('\n')}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
writeFileSync('index.html', index);
console.log('ok v3: index.html +', Object.keys(files).length, 'cenas; topos', tops, 'fundos', bottoms);
