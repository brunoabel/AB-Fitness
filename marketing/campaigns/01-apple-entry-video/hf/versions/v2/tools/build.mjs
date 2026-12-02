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
const QUADS = JSON.parse(readFileSync('assets/video/quads-smooth.json', 'utf8'));
const BASE_START = 146 / 30; // início do clipe composto (abs); frame 64 = toque, abs 7,0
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
const quadAt = (abs) => QUADS[Math.max(0, Math.min(QUADS.length - 1, Math.round((abs - BASE_START) * FPS)))];
const inOut3 = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

// ---------- peças comuns ----------
const BASE_CSS = `${FONTS}
${UI_CSS}
#root { position: absolute; inset: 0; overflow: hidden; color: #fff; font-family: 'Inter', sans-serif; }
.txt { position: absolute; left: 100px; width: 810px; text-align: center; font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 600; font-size: 64px; line-height: 1.12; letter-spacing: -0.025em; }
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
// 1. GANCHO (0-4): Dynamic Island sozinha no preto, 0:03 -> Pronto no 3,0; sobe para o topo do ecrã bloqueado
// =====================================================================================
// posição final da ilha = topo do ecrã bloqueado em L0 (escala 0,62, centrado)
const L0S = 0.62, L0W = UW * L0S, L0H = UH * L0S, L0X = 540 - L0W / 2, L0Y = 216;
const L0 = rect(L0X, L0Y, L0W, L0H);
const DI_Y = L0Y + 29.5 * Z * L0S; // centro da ilha em L0
const HZ = 3.6; // zoom da ilha no gancho
const DI_END_SCALE = (Z * L0S) / HZ;
const gancho = scene('gancho', `
  #gc-glow { left: 90px; top: 760px; width: 900px; height: 520px; }
  #gc-line { top: 770px; font-size: 66px; }
  #gc-pw { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; }
  #gc-pz { position: absolute; left: ${540 - 195 * HZ}px; top: ${1000 - 29.5 * HZ}px; width: ${390 * HZ}px; height: ${60 * HZ}px; }
  #gc-pzi { position: absolute; left: 0; top: 0; width: 390px; height: 60px; zoom: ${HZ}; color: #fff; font-family: 'Inter', sans-serif; }
`, `
    <div id="gc-glow" class="glow"></div>
    <div id="gc-line" class="txt" aria-label="Seu descanso termina em">${words('Seu descanso termina em')}</div>
    <div id="gc-pw"><div id="gc-pz"><div id="gc-pzi">${diMarkup('gc', ['0:03', '0:02', '0:01', 'Pronto'])}</div></div></div>
`, `
      tl.fromTo("#gc-glow", { opacity: 1, scale: 0.94 }, { opacity: 1, scale: 1.06, duration: 3.4, ease: "sine.inOut" }, 0);
      tl.fromTo("#gc-pw", { opacity: 1, scale: 0.95, transformOrigin: "540px 1000px" }, { opacity: 1, scale: 1, duration: 0.5, ease: "expo.out" }, 0);
      tl.fromTo("#gc-pw", { scale: 1 }, { scale: 1.035, duration: 2.9, ease: "sine.inOut", immediateRender: false }, 0.5);
      ${wordsIn('#gc-line', 0.12)}
      tl.fromTo("#gc-ring", { strokeDashoffset: ${ringC(6)} }, { strokeDashoffset: 0, duration: 3.0, ease: "none" }, 0);
      ${swap('#gc-t0', '#gc-t1', 1.0)}
      ${swap('#gc-t1', '#gc-t2', 2.0)}
      ${swap('#gc-t2', '#gc-t3', 3.0)}
      tl.fromTo("#gc-di", { scale: 1 }, { scale: 1.06, duration: 0.1, ease: "power2.out", immediateRender: false }, 3.0);
      tl.to("#gc-di", { scale: 1, duration: 0.35, ease: "power3.out" }, 3.1);
      ${wordsOut('#gc-line', 3.32)}
      tl.to("#gc-glow", { y: -560, scale: 1.3, duration: 0.6, ease: "power3.inOut" }, 3.4);
      tl.to("#gc-pw", { scale: ${f3(DI_END_SCALE)}, y: ${f3(DI_Y - 1000)}, duration: 0.6, ease: "power3.inOut" }, 3.4);
`);

// =====================================================================================
// 2. ENTRADA (4-10, slot até 10,4): o ecrã bloqueado recua para o telemóvel do clipe, toque, mergulho pelo vidro
// =====================================================================================
const EN0 = 4.0;
const FULL = rect(80, 157, 390 * 2.18, 866 * 2.18); // ecrã de treino “dentro”, dentro da área segura
const enSets = [];
// recuo: 4,6 -> 5,6
for (let k = Math.round(4.6 * FPS); k <= Math.round(5.6 * FPS); k++) {
  const abs = k / FPS, p = (abs - 4.6) / 1.0;
  enSets.push([f3(abs - EN0), '#en-lockw', matrix(lerpQ(L0, quadAt(Math.max(abs, BASE_START)), inOut3(p)))]);
}
// mergulho: 7,9 -> 9,0 (câmara empurra o clipe e o ecrã endireita até encher)
const Z0 = 7.9, Z1 = 9.0, P = (() => { const q = quadAt(Z0); return [q.reduce((a, c) => a + c[0], 0) / 4, q.reduce((a, c) => a + c[1], 0) / 4]; })();
const camSets = [];
for (let k = Math.round(Z0 * FPS); k <= Math.round(Z1 * FPS); k++) {
  const abs = k / FPS, p = Math.min(1, (abs - Z0) / (Z1 - Z0));
  const S = 1 + 1.7 * p * p;
  const q = quadAt(abs).map(([x, y]) => [P[0] + S * (x - P[0]), P[1] + S * (y - P[1])]);
  enSets.push([f3(abs - EN0), '#en-workw', matrix(lerpQ(q, FULL, inOut3(p)))]);
  camSets.push([f3(abs - EN0), `translate(${f3(P[0])}px,${f3(P[1])}px) scale(${f3(S)}) translate(${f3(-P[0])}px,${f3(-P[1])}px)`]);
}
const VBTN = [80 + 332 * 2.18, 157 + 146 * 2.18]; // centro do botão Vídeo no ecrã final
const entrada = scene('entrada', `
  #en-clipwrap { position: absolute; inset: 0; transform-origin: 0 0; transform: var(--cam); }
  #en-phone { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; object-fit: cover; }
  #en-txt { top: 300px; }
  #en-workcam { position: absolute; inset: 0; }
  #en-glow { left: 0; top: -100px; width: 1080px; height: 1200px; }
`, `
    <div id="en-glow" class="glow"></div>
    <div id="en-clipwrap" style="--cam:none;opacity:0"><video id="en-phone" class="clip" src="assets/video/phone-ui.mp4" muted playsinline data-start="${f3(BASE_START - EN0)}" data-duration="${f3(125 / 30)}" data-track-index="1"></video></div>
    <div id="en-workcam"><div class="warp" id="en-workw" style="--m:${matrix(quadAt(Z0))};opacity:0"><div class="u-screen" style="zoom:${Z}">${workScreen('ew', { screenExtra: touch('ew-touch', 332, 146) })}</div></div></div>
    <div class="warp" id="en-lockw" style="--m:${matrix(L0)}"><div class="u-screen" style="zoom:${Z};background:transparent">
      <div id="en-lockbg" style="position:absolute;inset:0;background:#000;opacity:0"></div>
      <div id="en-lockc">${lockScreen('el', { la: liveActivity('el', 'done', { top: 600 }) })}</div>
      ${diMarkup('el', ['Pronto'])}
    </div></div>
    <div id="en-txt" class="txt" aria-label="Toque. Você está dentro.">${words('Toque. Você está dentro.')}</div>
`, `
      const S = ${JSON.stringify(enSets)};
      for (const [t, el, m] of S) tl.set(el, { "--m": m }, Math.max(0, t - 0.001));
      const C = ${JSON.stringify(camSets)};
      for (const [t, v] of C) tl.set("#en-clipwrap", { "--cam": v }, Math.max(0, t - 0.001));
      // o ecrã bloqueado monta-se à volta da ilha
      tl.fromTo("#en-glow", { opacity: 1 }, { opacity: 0, duration: 0.9, ease: "power2.inOut" }, 0.4);
      tl.fromTo("#en-lockbg", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power2.out" }, 0.0);
      tl.fromTo("#en-lockc .u-clock, #en-lockc .u-date, #en-lockc .u-lock-ic", { opacity: 0, y: 14, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.5, ease: "power3.out", stagger: 0.05 }, 0.02);
      tl.fromTo("#el-la", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5, ease: "expo.out" }, 0.12);
      tl.fromTo("#en-lockc .u-lock-btn, #en-lockc .u-home, #en-lockc .u-status", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.out" }, 0.2);
      tl.to("#el-di", { opacity: 0, duration: 0.3, ease: "power2.in" }, 0.6);
      tl.fromTo("#en-clipwrap", { opacity: 0 }, { opacity: 1, duration: 0.7, ease: "power2.inOut" }, 0.75);
      tl.to("#en-lockw", { opacity: 0, duration: 0.12, ease: "power1.inOut" }, 1.5);
      // toque no 7,0: o clipe composto troca o bloqueio pelo treino
      ${wordsIn('#en-txt', 3.08)}
      ${wordsOut('#en-txt', 4.15)}
      tl.set("#en-workw", { opacity: 1 }, ${f3(Z0 - EN0 - 0.001)});
      tl.to("#en-clipwrap", { opacity: 0, duration: 0.5, ease: "power2.in" }, ${f3(Z1 - EN0 - 0.7)});
      // dentro do app: deriva lenta e toque em Vídeo no 9,5
      tl.fromTo("#en-workcam", { scale: 1, transformOrigin: "${f3(VBTN[0])}px ${f3(VBTN[1])}px" }, { scale: 1.03, duration: 1.4, ease: "sine.out" }, ${f3(Z1 - EN0)});
      ${press('#ew-vbtn', 9.5 - EN0, 0.94)}
      tl.fromTo("#ew-von", { opacity: 0 }, { opacity: 1, duration: 0.12, ease: "power2.out" }, ${f3(9.5 - EN0 + 0.02)});
      ${tap('#ew-touch', 9.5 - EN0)}
`);

// =====================================================================================
// 3. TÉCNICA 3D (10-16, slot até 16,4): o botão Vídeo abre o supino 3D tratado (fundo preto, corpo marinho, músculo branco)
// =====================================================================================
const VID = { x: 90, w: 830, h: 622.5 };
VID.y = 960 - VID.h / 2;
const tecnica = scene('tecnica', `
  #tc-bg { position: absolute; inset: 0; background: #000; }
  #tc-glow { left: 40px; top: 760px; width: 930px; height: 620px; }
  #tc-vwrap { position: absolute; left: ${VID.x}px; top: ${VID.y}px; width: ${VID.w}px; height: ${VID.h}px; }
  #tc-video { position: absolute; left: 0; top: 0; width: 100%; height: 100%; object-fit: cover; }
  #tc-txt { top: 300px; }
  #tc-credit { position: absolute; left: 100px; width: 810px; top: 1420px; text-align: center; font-size: 28px; font-weight: 500; color: rgba(255,255,255,0.45); letter-spacing: -0.005em; }
`, `
    <div id="tc-bg"></div>
    <div id="tc-glow" class="glow"></div>
    <div id="tc-vwrap"><video id="tc-video" class="clip" src="assets/video/supino-3d.mp4" muted playsinline data-start="0" data-duration="6.4" data-track-index="1"></video></div>
    <div id="tc-txt" class="txt" aria-label="Veja o músculo que trabalha.">${words('Veja o músculo que trabalha.')}</div>
    <div id="tc-credit">Animação 3D: Open Exercises Dataset, CC BY 4.0</div>
`, `
      tl.fromTo("#tc-bg", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power2.out" }, 0);
      tl.fromTo("#tc-glow", { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1.05, duration: 5.6, ease: "sine.out" }, 0.1);
      tl.fromTo("#tc-vwrap", { x: ${f3(VBTN[0] - 505)}, y: ${f3(VBTN[1] - 960)}, scale: 0.1, opacity: 0, filter: "blur(12px)" }, { x: 0, y: 0, scale: 1, opacity: 1, filter: "blur(0px)", duration: 0.75, ease: "expo.out" }, 0.02);
      tl.fromTo("#tc-vwrap", { scale: 1 }, { scale: 1.07, duration: 4.85, ease: "sine.inOut", immediateRender: false }, 0.77);
      ${wordsIn('#tc-txt', 1.0)}
      tl.fromTo("#tc-credit", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "power2.out" }, 0.8);
      ${wordsOut('#tc-txt', 5.2)}
      tl.to("#tc-credit", { opacity: 0, duration: 0.3, ease: "power2.in" }, 5.3);
      tl.to("#tc-vwrap", { scale: 0.72, y: -180, opacity: 0, filter: "blur(10px)", duration: 0.55, ease: "power2.in" }, 5.62);
`);

// =====================================================================================
// 4. REGISTO (16-22, slot 15,7-22,1): teclado ergonómico, +2,5 duas vezes, Repetições, Concluir série, descanso no cabeçalho
// =====================================================================================
const RG0 = 15.7, RZ = 2.18, RX = 80, RY = 83;
const rgT = (abs) => f3(abs - RG0);
const wInner = `<span id="rw-w0" class="u-ph" style="position:absolute"><i class="rg-caret" style="display:inline-block;width:2px;height:26px;background:#fff;vertical-align:-3px;margin-right:2px"></i>60</span><span id="rw-w1" style="position:absolute;opacity:0">62,5<i class="rg-caret" style="display:inline-block;width:2px;height:26px;background:#fff;vertical-align:-3px;margin-left:2px"></i></span><span id="rw-w2" style="position:absolute;opacity:0">65<i class="rg-caret rg-cw" style="display:inline-block;width:2px;height:26px;background:#fff;vertical-align:-3px;margin-left:2px"></i></span><span id="rw-w3" class="u-ph" style="position:absolute;opacity:0">60</span>`;
const rInner = `<span id="rw-r0" class="u-ph" style="position:absolute">8</span><span id="rw-r1" style="position:absolute;opacity:0">8<i class="rg-caret rg-cr" style="display:inline-block;width:2px;height:26px;background:#fff;vertical-align:-3px;margin-left:2px"></i></span><span id="rw-r2" class="u-ph" style="position:absolute;opacity:0">8</span>`;
const restPill = `<span class="u-rest" id="rw-rest" style="left:50%;margin-left:-38px;opacity:0">${ring('rw-ring', 16, 6, 2, 0)}<span style="position:relative;display:inline-block;width:28px;height:15px">${stack('rw-rt', ['1:30', '1:29', '1:28'])}</span></span>`;
const keyboard = `<div class="u-kb" id="rw-kb">
  <div class="u-tb" data-layout-allow-overlap><div class="u-tb-set" id="rw-tbw" data-layout-allow-overlap><div class="u-tb-l"><div class="u-tbb" id="rw-m25">-2,5</div><div class="u-tbb" id="rw-p25">+2,5</div><div class="u-tbb" id="rw-reps" style="color:#f1f2f4">Repetições</div></div><div class="u-tbb ok">OK</div></div>
  <div class="u-tb-set" id="rw-tbr" data-layout-allow-overlap style="opacity:0"><div class="u-tb-l"><div class="u-tbb">-1</div><div class="u-tbb">+1</div><div class="u-tbb fin" id="rw-fin">${icon(ICON.check, 14, 2.25)}<span>Concluir série</span></div></div><div class="u-tbb ok">OK</div></div></div>
  <div class="u-keys">${['1', '2<small>ABC</small>', '3<small>DEF</small>', '4<small>GHI</small>', '5<small>JKL</small>', '6<small>MNO</small>', '7<small>PQRS</small>', '8<small>TUV</small>', '9<small>WXYZ</small>'].map((k) => `<div class="u-key">${k.replace(/^(\d)/, '<span>$1</span>')}</div>`).join('')}<div class="u-key fn">,</div><div class="u-key">0</div><div class="u-key fn">${icon(ICON.del, 22, 1.6)}</div></div>
</div>`;
const regScreen = workScreen('rw', {
  weight: wInner, reps: rInner, headerExtra: restPill,
  screenExtra: keyboard + touch('rw-tc1', 112, 381) + touch('rw-tc2', 96, 620) + touch('rw-tc3', 96, 620) + touch('rw-tc4', 175, 620) + touch('rw-tc5', 196, 620)
});
const PILL = [RX + 195 * RZ, 190 + 100 * RZ]; // pílula do descanso no ecrã depois da panorâmica (y0 = 190)
const registo = scene('registo', `
  #rg-bg { position: absolute; inset: 0; background: #000; }
  #rg-cam { position: absolute; inset: 0; }
  #rg-pos { position: absolute; left: ${RX}px; top: ${RY}px; width: ${390 * RZ}px; height: ${866 * RZ}px; }
  #rg-dim { position: absolute; left: 0; right: 0; top: 0; height: 680px; background: linear-gradient(180deg, #000 0%, #000 80%, rgba(0,0,0,0) 100%); }
  #rg-t1, #rg-t2 { top: 300px; }
`, `
    <div id="rg-bg"></div>
    <div id="rg-cam"><div id="rg-pos"><div class="u-screen" id="rg-scr" style="zoom:${RZ}">${regScreen}</div></div></div>
    <div id="rg-dim"></div>
    <div id="rg-t1" data-layout-allow-overlap class="txt" aria-label="Sua última carga já está aqui.">${words('Sua última carga já está aqui.')}</div>
    <div id="rg-t2" data-layout-allow-overlap class="txt" aria-label="Registre a série com o polegar.">${words('Registre a série com o polegar.')}</div>
`, `
      tl.fromTo("#rg-bg", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "power2.inOut" }, 0);
      tl.fromTo("#rg-pos", { opacity: 0, scale: 1.05, filter: "blur(12px)", transformOrigin: "50% 40%" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.6, ease: "power3.out" }, 0.15);
      tl.fromTo("#rg-dim", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "power2.out" }, 0.2);
      tl.fromTo("#rg-cam", { scale: 1, transformOrigin: "505px 1000px" }, { scale: 1.025, duration: 4.1, ease: "sine.inOut" }, 0.2);
      // 16,5 toque no campo carga: foco, teclado e barra sobem
      ${tap('#rw-tc1', 16.5 - RG0)}
      tl.fromTo("#rw-wbg", { opacity: 0 }, { opacity: 1, duration: 0.12 }, ${rgT(16.5)});
      tl.fromTo("#rw-kb", { y: 300 }, { y: 0, duration: 0.42, ease: "expo.out" }, ${rgT(16.52)});
      // cursor a piscar (passos de 0,5 s)
      ${[16.5, 17.0, 17.5, 18.0, 18.5, 19.0, 19.5].map((t, i) => `tl.set(".rg-caret", { opacity: ${i % 2 ? 0.15 : 1} }, ${rgT(t + 0.25)});`).join(' ')}
      ${wordsIn('#rg-t1', 0.5)}
      // 17,0 e 17,5: +2,5 duas vezes
      ${tap('#rw-tc2', 17.0 - RG0)} ${press('#rw-p25', 17.0 - RG0)} ${swap('#rw-w0', '#rw-w1', 17.0 - RG0)}
      ${tap('#rw-tc3', 17.5 - RG0)} ${press('#rw-p25', 17.5 - RG0)} ${swap('#rw-w1', '#rw-w2', 17.5 - RG0)}
      ${wordsOut('#rg-t1', 18.0 - RG0)}
      // 18,5: Repetições
      ${tap('#rw-tc4', 18.5 - RG0)} ${press('#rw-reps', 18.5 - RG0)}
      tl.to("#rw-tbw", { opacity: 0, duration: 0.12, ease: "power2.in" }, ${rgT(18.52)});
      tl.fromTo("#rw-tbr", { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.18, ease: "power3.out" }, ${rgT(18.58)});
      tl.to("#rw-wbg", { opacity: 0, duration: 0.12 }, ${rgT(18.52)});
      tl.set(".rg-cw", { display: "none" }, ${rgT(18.52)});
      tl.fromTo("#rw-rbg", { opacity: 0 }, { opacity: 1, duration: 0.12 }, ${rgT(18.52)});
      ${swap('#rw-r0', '#rw-r1', 18.52 - RG0)}
      ${wordsIn('#rg-t2', 18.4 - RG0)}
      ${wordsOut('#rg-t2', 19.62 - RG0)}
      // 20,0: Concluir série -> série marinho, descanso nasce no cabeçalho
      ${tap('#rw-tc5', 20.0 - RG0)} ${press('#rw-fin', 20.0 - RG0, 0.94)}
      tl.to("#rw-kb", { y: 300, duration: 0.32, ease: "power2.in" }, ${rgT(20.08)});
      tl.to("#rw-rbg", { opacity: 0, duration: 0.15 }, ${rgT(20.05)});
      ${swap('#rw-w2', '#rw-w3', 20.12 - RG0)} ${swap('#rw-r1', '#rw-r2', 20.12 - RG0)}
      ${swap('#rw-s2', '#rw-s3', 20.12 - RG0)} ${swap('#rw-c2', '#rw-c3', 20.12 - RG0)}
      ${swap('#rw-r2a', '#rw-r2b', 20.1 - RG0)}
      tl.fromTo("#rw-r2t", { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(1.6)" }, ${rgT(20.05)});
      tl.to("#rw-prog", { width: "50%", duration: 0.3, ease: "power2.out" }, ${rgT(20.05)});
      tl.to("#rw-hudn", { opacity: 0, duration: 0.12 }, ${rgT(20.2)});
      tl.fromTo("#rw-rest", { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.16, ease: "power3.out" }, ${rgT(20.25)});
      tl.fromTo("#rw-ring", { strokeDashoffset: ${ringC(6)} }, { strokeDashoffset: ${f3(ringC(6) * (1 - 2 / 90))}, duration: ${f3(22.1 - 20.25)}, ease: "none" }, ${rgT(20.25)});
      ${cut('#rw-rt0', '#rw-rt1', 21.0 - RG0)} ${cut('#rw-rt1', '#rw-rt2', 22.0 - RG0)}
      tl.to("#rg-dim", { opacity: 0, duration: 0.5, ease: "power2.inOut" }, ${rgT(20.0)});
      tl.to("#rg-pos", { y: ${190 - RY}, duration: 0.7, ease: "power3.inOut" }, ${rgT(20.0)});
      // 20,9-21,8: aproxima à pílula; 21,8 o ecrã apaga (bloqueio cobre)
      tl.to("#rg-cam", { scale: 1.55, y: 300, transformOrigin: "${f3(PILL[0])}px ${f3(PILL[1])}px", duration: 1.0, ease: "power2.inOut" }, ${rgT(20.85)});
`);

// =====================================================================================
// 5. BLOQUEIO (22-28, slot 21,8-28,0): Live Activity no ecrã bloqueado, +15s no 24,0, ilha expande e chega a Pronto no 27,6
// =====================================================================================
const BQ0 = 21.8, BZ = 1.6, BX = 193, BY = 360;
const bT = (abs) => f3(abs - BQ0);
const laTimes = ['1:29', '1:28', '1:27', '1:41', '1:40', '1:39'];
const laSwitch = [22.0, 23.0, 24.0, 25.0, 26.0];
const diVals = ['1:39', '1:31', '1:12', '0:51', '0:33', '0:19', '0:09', '0:04', '0:01'];
const diSwitch = [26.9, 27.05, 27.18, 27.29, 27.38, 27.46, 27.52, 27.56];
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
const BAN = [BX + 195 * BZ, BY + (560 + 59) * BZ];
const BS = 1.42, DS = 1.402;
const DIC = [BX + 195 * BZ, BY + 82 * BZ];
const bloqueio = scene('bloqueio', `
  #bq-bg { position: absolute; inset: 0; background: #000; }
  #bq-glow { left: 40px; top: 900px; width: 1000px; height: 760px; }
  #bq-cam { position: absolute; inset: 0; transform-origin: 0 0; }
  #bq-pos { position: absolute; left: ${BX}px; top: ${BY}px; }
  #bq-t1 { top: 262px; font-size: 58px; }
  #bq-t2 { top: 600px; }
`, `
    <div id="bq-bg"></div>
    <div id="bq-glow" class="glow"></div>
    <div id="bq-cam"><div id="bq-pos"><div class="u-screen" style="zoom:${BZ};background:transparent">
      ${lockScreen('bl', { la: liveActivity('bl', 'active', { top: 560, time: laTime }), di: touch('bl-tc', 109, 662) })}
      ${diMarkup('bl', laTimes)}
      ${dix}
    </div></div></div>
    <div id="bq-t1" class="txt" aria-label="Descanso na tela bloqueada.">${words('Descanso na tela bloqueada.')}</div>
    <div id="bq-t2" class="txt" aria-label="+15s sem abrir o app.">${words('+15s sem abrir o app.')}</div>
`, `
      tl.fromTo("#bq-bg", { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "power2.out" }, 0);
      tl.fromTo("#bq-glow", { opacity: 0 }, { opacity: 0.9, duration: 1.2, ease: "power2.out" }, 0.1);
      tl.fromTo("#bq-pos .u-clock, #bq-pos .u-date, #bq-pos .u-lock-ic", { opacity: 0, y: 16, filter: "blur(10px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.5, ease: "power3.out", stagger: 0.05 }, 0.15);
      tl.fromTo("#bq-pos .u-status, #bq-pos .u-lock-btn, #bq-pos .u-home, #bl-di", { opacity: 0 }, { opacity: 1, duration: 0.4, ease: "power2.out" }, 0.2);
      tl.fromTo("#bl-la", { opacity: 0, y: -320, scale: 0.55, filter: "blur(8px)" }, { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 0.65, ease: "expo.out" }, 0.05);
      ${laSwitch.map((t, i) => (t === 24.0 ? swap(`#bl-lt${i}`, `#bl-lt${i + 1}`, bT(t), -1) : cut(`#bl-lt${i}`, `#bl-lt${i + 1}`, bT(t)))).join(' ')}
      ${laSwitch.map((t, i) => cut(`#bl-t${i}`, `#bl-t${i + 1}`, bT(t))).join(' ')}
      tl.fromTo("#bl-labar", { scaleX: ${f3(1.8 / 90)} }, { scaleX: ${f3(4 / 90)}, duration: ${bT(24.0)}, ease: "none" }, 0);
      tl.to("#bl-labar", { scaleX: ${f3(4 / 105)}, duration: 0.2, ease: "power2.out" }, ${bT(24.0)});
      tl.to("#bl-labar", { scaleX: ${f3(6 / 105)}, duration: 1.8, ease: "none" }, ${bT(24.2)});
      tl.fromTo("#bl-ring", { strokeDashoffset: ${f3(ringC(6) * (1 - 6 / 105))} }, { strokeDashoffset: ${f3(ringC(6) * (1 - 7 / 105))}, duration: 1, ease: "none" }, ${bT(25.8)});
      ${wordsIn('#bq-t1', 0.2)}
      ${wordsOut('#bq-t1', bT(23.2))}
      // 22,8-23,8 empurra para a Live Activity; Saltar sai de foco
      tl.fromTo("#bq-cam", { x: 0, y: 0, scale: 1 }, { x: ${f3(505 - BS * BAN[0])}, y: ${f3(960 - BS * BAN[1])}, scale: ${BS}, duration: 0.68, ease: "power3.inOut" }, ${bT(23.3)});
      tl.fromTo("#bl-skip", { filter: "blur(0px)", opacity: 1 }, { filter: "blur(4px)", opacity: 0.5, duration: 0.6, ease: "power2.out" }, ${bT(23.4)});
      // 24,0: +15s
      ${tap('#bl-tc', bT(24.0))} ${press('#bl-add', bT(24.0), 0.94)}
      ${wordsIn('#bq-t2', bT(24.25))}
      ${wordsOut('#bq-t2', bT(25.5))}
      // 25,8-26,3 sobe para a ilha; 26,4 expande; 26,9-27,6 contagem em rampa até Pronto
      tl.to("#bq-cam", { x: ${f3(505 - DS * DIC[0])}, y: ${f3(860 - DS * DIC[1])}, scale: ${DS}, duration: 0.6, ease: "power3.inOut" }, ${bT(25.75)});
      tl.to("#bl-di", { opacity: 0, duration: 0.15 }, ${bT(26.4)});
      tl.set("#bl-dix", { opacity: 1 }, ${bT(26.4)});
      tl.fromTo("#bl-dix", { clipPath: "inset(0px 100px 105px 100px round 18.5px)" }, { clipPath: "inset(0px 0px 0px 0px round 44px)", duration: 0.5, ease: "expo.out" }, ${bT(26.4)});
      tl.fromTo("#bl-dxa", { opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.3, ease: "power2.out" }, ${bT(26.5)});
      ${diSwitch.map((t, i) => cut(`#bl-dv${i}`, `#bl-dv${i + 1}`, bT(t))).join(' ')}
      tl.fromTo("#bl-dbar", { scaleX: 0.07 }, { scaleX: 0.99, duration: 0.7, ease: "power2.in" }, ${bT(26.9)});
      tl.to("#bl-dxa", { opacity: 0, duration: 0.1 }, ${bT(27.6)});
      tl.fromTo("#bl-dxb", { opacity: 0 }, { opacity: 1, duration: 0.14, ease: "power2.out" }, ${bT(27.6)});
      tl.fromTo("#bl-dok", { scale: 0.5 }, { scale: 1, duration: 0.3, ease: "back.out(1.8)" }, ${bT(27.6)});
      tl.to("#bq-pos .u-clock, #bq-pos .u-date, #bq-pos .u-lock-ic, #bq-pos .u-status, #bl-la, #bq-pos .u-lock-btn, #bq-pos .u-home", { opacity: 0, duration: 0.3, ease: "power2.inOut" }, ${bT(26.25)});
      tl.to("#bq-cam", { scale: ${f3(DS * 1.03)}, x: ${f3(505 - DS * 1.03 * DIC[0])}, y: ${f3(860 - DS * 1.03 * DIC[1])}, duration: 1.4, ease: "sine.inOut" }, ${bT(26.4)});
`);

// =====================================================================================
// 6. LOOP (28-34): pergunta, mapa de recuperação (escala marinho/branco do Reel v5), folha sobe e enche o quadro
// =====================================================================================
const LP0 = 28.0;
const lT = (abs) => f3(abs - LP0);
const body = readFileSync('tools/body-svg.html', 'utf8');
const loop = scene('loop', `
  #lp-glow { left: 40px; top: 560px; width: 1000px; height: 820px; }
  #lp-q { top: 820px; font-size: 76px; }
  #lp-map { position: absolute; inset: 0; }
  #lp-floor { position: absolute; left: 0; right: 0; top: 620px; height: 760px; background: radial-gradient(ellipse 55% 45% at 50% 55%, #0a1128 0%, rgba(10,17,40,0) 100%); }
  .lp-fig { position: absolute; top: 520px; width: 340px; height: 765px; overflow: visible; }
  #lp-front { left: 135px; }
  #lp-back { left: 575px; }
  #lp-t { top: 300px; }
  #lp-sheet { position: absolute; left: 0; right: 0; top: 1920px; height: 1960px; background: #0a1128; border-top-left-radius: 44px; border-top-right-radius: 44px; border-top: 1px solid rgba(255,255,255,0.08); }
  #lp-handle { position: absolute; left: 490px; top: 22px; width: 100px; height: 9px; border-radius: 9px; background: rgba(255,255,255,0.22); }
  #lp-sh-t { position: absolute; left: 100px; top: 74px; font-family: 'Plus Jakarta Sans'; font-size: 56px; font-weight: 700; letter-spacing: -0.03em; }
  #lp-sh-s { position: absolute; left: 100px; top: 158px; font-size: 34px; font-weight: 500; color: #b9bcc6; filter: blur(16px); opacity: 0.45; }
`, `
    <div id="lp-glow" class="glow"></div>
    <div id="lp-q" class="txt" aria-label="E amanhã, treina o quê?">${words('E amanhã, treina o quê?')}</div>
    <div id="lp-map"><div id="lp-floor"></div>${body}
      <div class="u-touch" id="lp-tc" style="left:276px;top:676px;width:92px;height:92px;margin:-46px 0 0 -46px"></div></div>
    <div id="lp-t" class="txt" aria-label="A resposta está no mapa.">${words('A resposta está no mapa.')}</div>
    <div id="lp-sheet"><div id="lp-handle"></div><div id="lp-sh-t">Peito</div><div id="lp-sh-s">Fresco em cerca de 18 h</div></div>
`, `
      tl.fromTo("#lp-glow", { opacity: 0.6, scale: 0.9 }, { opacity: 1, scale: 1.08, duration: 5.4, ease: "sine.inOut" }, 0);
      ${wordsIn('#lp-q', 0.05, { s: 0.09 })}
      tl.fromTo("#lp-q", { scale: 1, transformOrigin: "505px 900px" }, { scale: 1.05, duration: 2.0, ease: "sine.out" }, 0);
      ${wordsOut('#lp-q', 1.62)}
      tl.fromTo("#lp-map", { opacity: 0, scale: 1.06, filter: "blur(10px)", transformOrigin: "505px 900px" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.6, ease: "power3.out" }, 1.95);
      tl.fromTo("#lp-map", { scale: 1 }, { scale: 1.04, duration: 3.4, ease: "sine.inOut", immediateRender: false }, 2.55);
      const hit = (sel, glow, color, op, at) => {
        tl.fromTo(sel, { fill: "#121c33" }, { fill: color, duration: 0.14, ease: "power2.out" }, at);
        tl.fromTo(glow, { opacity: 0 }, { opacity: op, duration: 0.25, ease: "power2.out" }, at);
      };
      hit("#lpf-peito", "#lpfg-peito", "#d3dcf1", 0.6, ${lT(30.5)});
      hit("#lpf-ombros, #lpb-ombros", "#lpfg-ombros, #lpbg-ombros", "#8ea6d6", 0.4, ${lT(31.0)});
      hit("#lpb-triceps", "#lpbg-triceps", "#6a84b6", 0.28, ${lT(31.5)});
      ${wordsIn('#lp-t', lT(30.25))}
      ${tap('#lp-tc', lT(32.2))}
      tl.to("#lp-t .w", { opacity: 0, filter: "blur(8px)", duration: 0.3, ease: "power2.in", stagger: 0.02 }, ${lT(32.9)});
      tl.fromTo("#lp-sheet", { y: 0 }, { y: -600, duration: 0.9, ease: "expo.out" }, ${lT(32.4)});
      tl.to("#lp-sheet", { y: -1950, duration: 0.55, ease: "power3.in" }, ${lT(33.45)});
      tl.to("#lp-map", { opacity: 0.3, y: -260, duration: 0.55, ease: "power3.in" }, ${lT(33.45)});
`);

// =====================================================================================
// 7. FECHO (34-40): do marinho para o preto, logo com push contínuo, posicionamento, CTA
// =====================================================================================
const fecho = scene('fecho', `
  #fc-navy { position: absolute; inset: 0; background: #0a1128; }
  #fc-all { position: absolute; inset: 0; }
  #fc-halo { position: absolute; left: 105px; top: 400px; width: 800px; height: 800px; border-radius: 50%; background: radial-gradient(circle at 50% 50%, rgba(29,53,87,0.5) 0%, rgba(10,17,40,0.42) 38%, rgba(0,0,0,0) 70%); }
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
      tl.fromTo("#fc-navy", { opacity: 1 }, { opacity: 0, duration: 0.8, ease: "power2.inOut" }, 0.05);
      tl.fromTo("#fc-logo", { clipPath: "circle(0% at 50% 50%)", scale: 0.9 }, { clipPath: "circle(72% at 50% 50%)", scale: 1, duration: 0.5, ease: "expo.out" }, 0.08);
      tl.fromTo("#fc-halo", { opacity: 0.6, scale: 0.7 }, { opacity: 1, scale: 1.25, duration: 5.9, ease: "power2.out" }, 0);
      tl.fromTo("#fc-all", { scale: 1, transformOrigin: "505px 900px" }, { scale: 1.09, duration: 6.0, ease: "power1.out" }, 0);
      tl.to("#fc-logo", { y: -70, duration: 0.7, ease: "power3.inOut" }, 0.9);
      ${wordsIn('#fc-l1', 1.2)}
      ${wordsOut('#fc-l1', 3.2)}
      ${wordsIn('#fc-l2', 3.6, { s: 0.08 })}
`);

// =====================================================================================
const SC = [
  ['gancho', 0, 4.0], ['entrada', 4.0, 6.4], ['tecnica', 10.0, 6.4], ['registo', 15.7, 6.4],
  ['bloqueio', 21.8, 6.2], ['loop', 28.0, 6.0], ['fecho', 34.0, 6.0]
];
const files = { gancho, entrada, tecnica, registo, bloqueio, loop, fecho };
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
    <!-- Campanha 01 "Entrar dentro do app" · teste sem trilha · grelha 120 BPM (compasso 2,0 s). Secções: 0-4 gancho, 4-10 entrada, 10-16 3D, 16-22 registo, 22-28 Live Activity, 28-34 loop, 34-40 fecho -->
    <div id="root" data-composition-id="main" data-start="0" data-duration="40" data-fps="30" data-width="1080" data-height="1920">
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
console.log('ok: index.html +', Object.keys(files).length, 'cenas');
