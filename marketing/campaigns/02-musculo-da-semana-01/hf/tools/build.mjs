#!/usr/bin/env node
/**
 * Template da série "Músculo da semana": gera index.html, compositions/*.html e assets/sfx-events.json
 * a partir de episode.json + o seguimento do 3D (tools/exercise.mjs) + a silhueta (tools/body-map.mjs).
 * Grelha 120 BPM (compasso 2,0 s). Cenas: 0-2 gancho e 2-8 exercício 3D (mesma composição, o 3D acende por trás
 * do gancho), 8-11,5 mapa (silhueta oficial e as dicas da ficha), 11,3-14 fecho (logo com push contínuo até ao último frame).
 *
 *   node tools/build.mjs            (corre na pasta hf/)
 */
import { readFileSync, writeFileSync } from 'node:fs';

const EP = JSON.parse(readFileSync('episode.json', 'utf8'));
const FPS = EP.fps, DUR = EP.duration;
const f3 = (n) => +n.toFixed(3);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const words = (text) => text.split(' ').map((w) => `<span class="w">${esc(w)}</span>`).join(' ');

const FONTS = `
@font-face { font-family: 'Plus Jakarta Sans'; font-weight: 500 800; src: url('assets/fonts/plus-jakarta-sans-latin.woff2') format('woff2'); }
@font-face { font-family: 'Inter'; font-weight: 400 700; src: url('assets/fonts/inter-latin.woff2') format('woff2'); }`;
const BASE_CSS = `${FONTS}
#root { position: absolute; inset: 0; overflow: hidden; color: #fff; font-family: 'Inter', sans-serif; }
.txt { position: absolute; left: 130px; width: 750px; text-align: center; font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 600; font-size: 60px; line-height: 1.12; letter-spacing: -0.025em; }
.w { display: inline-block; opacity: 0; }
`;
const wordsIn = (sel, at, o = {}) =>
  `tl.fromTo("${sel} .w", { opacity: 0, y: ${o.y ?? 26}, filter: "blur(12px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: ${o.d ?? 0.55}, ease: "power3.out", stagger: ${o.s ?? 0.07} }, ${f3(at)});`;
const wordsOut = (sel, at) =>
  `tl.to("${sel} .w", { opacity: 0, y: -14, filter: "blur(10px)", duration: 0.3, ease: "power2.in", stagger: 0.025 }, ${f3(at)});`;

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

const SFX = []; // [tempo do filme, ficheiro, volume]
const sfx = (t, kind, v) => SFX.push([f3(t + 1 / FPS), kind === 'w' ? 'assets/sfx/whoosh-short.mp3' : 'assets/sfx/click-soft.mp3', v]);

// =====================================================================================
// 1+2. EXERCÍCIO (0 a 8,4): gancho sobre o 3D a acender, depois etiquetas seguidas frame a frame
// =====================================================================================
const TRACK = JSON.parse(readFileSync(EP.clip.track, 'utf8'));
const C0 = EP.clip.start, VT = EP.clip.top, N = TRACK.length;
const EX_END = f3(C0 + EP.clip.duration);
const tOf = (k) => f3(C0 + k / FPS);
const sm3 = (arr) => arr.map((_, i) => (arr[Math.max(0, i - 1)] + 2 * arr[i] + arr[Math.min(arr.length - 1, i + 1)]) / 4);
const LABELS = EP.labels.filter((l) => l.id);
const anchorPts = (name) => {
  let last = null;
  const pts = TRACK.map((d) => (last = d[name] || last));
  const first = pts.find(Boolean);
  return pts.map((p) => p || first);
};
const AP = Object.fromEntries(LABELS.map((l) => [l.anchor, anchorPts(l.anchor)]));
const T_IN = 2.0, T_OUT = 7.35, T_X = 7.6; // etiquetas e trajeto: entram no downbeat 2,0; tudo sai antes da passagem 7,6
const CHEST = AP[LABELS[0].anchor][Math.round((T_X - C0) * FPS)];

// barra: trajeto pelo centro, um traço por repetição; fases medidas (patamares do seguimento)
const BX = EP.bar ? sm3(TRACK.map((d) => d.bar[0])) : null;
const BY = EP.bar ? sm3(TRACK.map((d) => d.bar[1])) : null;
const runs = [];
if (EP.bar) {
  const raw = TRACK.map((d) => d.bar[1]);
  raw.forEach((y, k) => { const r = runs.at(-1); if (r && Math.abs(y - r.y) <= 4) r.k1 = k; else runs.push({ k0: k, k1: k, y }); });
}
const descents = []; // [k início, k fundo]
for (let i = 0; i + 1 < runs.length; i++) {
  const down = (EP.tempo?.phase ?? 'down') === 'down' ? 1 : -1;
  const isTurn = (i === 0 || down * (runs[i - 1].y - runs[i].y) >= -8) && down * (runs[i + 1].y - runs[i].y) > 15;
  if (!isTurn) continue;
  let j = i + 1; while (j + 1 < runs.length && down * (runs[j + 1].y - runs[j].y) > 4) j++;
  if (j > i + 1 || down * (runs[j].y - runs[i].y) > 100) descents.push([runs[i + 1].k0, runs[j].k0]);
}
const repStarts = [0, ...descents.map((d) => d[0])];
const pathD = (a, b) => { let d = ''; for (let i = a; i <= b; i++) d += `${i === a ? 'M' : 'L'}${BX[i].toFixed(1)} ${BY[i].toFixed(1)}`; return d; };
const frames = [];
for (let k = 0; k < N; k++) {
  const t = tOf(k);
  if (t > T_X + 0.1) break;
  const r = repStarts.filter((s) => s <= k).length - 1;
  const row = { t, a: Object.fromEntries(LABELS.map((l) => [l.id, AP[l.anchor][k].map(f3)])) };
  if (EP.bar) Object.assign(row, { p: r, d: pathD(repStarts[r], k), x: f3(BX[k]), y: f3(BY[k]) });
  frames.push(row);
}
const visDescents = descents.map(([a, b]) => [tOf(a), tOf(b)]).filter(([a, b]) => a >= T_IN && b <= T_OUT);

const labelHtml = (l) => {
  const pos = l.align === 'right' ? `right:${1080 - l.x}px;align-items:flex-end;text-align:right` : `left:${l.x}px;align-items:flex-start`;
  return `<div class="ex-lb" id="lb-${l.id}" style="${pos};top:${l.y - VT}px"><span class="ex-pill ex-pill-${l.badge === 'alvo' ? 'a' : 's'}" id="lbp-${l.id}">${esc(l.badge)}</span><div class="ex-nm" id="lbn-${l.id}" aria-label="${esc(l.text)}">${words(l.text)}</div></div>`;
};
const ORIGIN = `${f3(CHEST[0])}px ${f3(CHEST[1])}px`;
const exercicio = scene('exercicio', `
  #ex-bg { position: absolute; inset: 0; background: #000; }
  #ex-cam { position: absolute; left: 0; top: ${VT}px; width: 1080px; height: 1064px; opacity: 0; }
  #ex-video { position: absolute; left: 0; top: 0; width: 1080px; height: 1064px; }
  #ex-fade { position: absolute; left: 0; top: 822px; width: 1080px; height: 244px; background: linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.7) 55%, #000 100%); }
  #ex-svg { position: absolute; left: 0; top: 0; width: 1080px; height: 1064px; overflow: visible; }
  #ex-hook { left: 130px; width: 750px; top: 668px; font-size: 72px; line-height: 1.1; }
  .ex-lb { position: absolute; display: flex; flex-direction: column; gap: 10px; }
  .ex-pill { display: inline-block; padding: 8px 18px 7px; border-radius: 999px; font-size: 28px; font-weight: 600; letter-spacing: 0.07em; text-transform: uppercase; line-height: 1; opacity: 0; }
  .ex-pill-a { background: #fff; color: #000; }
  .ex-pill-s { background: #1d3557; color: #fff; box-shadow: inset 0 0 0 1.5px #2b4a7a; }
  .ex-nm { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 46px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.05; white-space: nowrap; }
  #ex-tempo { position: absolute; left: 130px; width: 750px; top: 286px; display: flex; flex-direction: column; align-items: center; gap: 16px; opacity: 0; }
  #ex-tempo-t { display: flex; align-items: center; gap: 14px; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 46px; font-weight: 600; letter-spacing: -0.02em; }
  #ex-tempo-t svg { width: 34px; height: 40px; }
  #ex-tempo-b { width: 300px; height: 4px; border-radius: 4px; background: rgba(255,255,255,0.18); overflow: hidden; }
  #ex-tempo-f { width: 100%; height: 100%; background: #fff; transform-origin: 0 50%; transform: scaleX(0); }
  #ex-credit { position: absolute; left: 130px; width: 750px; top: 1446px; text-align: center; font-size: 28px; font-weight: 500; color: rgba(255,255,255,0.45); letter-spacing: -0.005em; white-space: nowrap; opacity: 0; }
`, `
    <div id="ex-bg"></div>
    <div id="ex-cam">
      <video id="ex-video" class="clip" src="${EP.clip.out}" muted playsinline data-start="${C0}" data-duration="${EP.clip.duration}" data-track-index="1"></video>
      <div id="ex-fade"></div>
      <svg id="ex-svg" viewBox="0 0 1080 1064">
        ${EP.bar ? `<g id="ex-paths" opacity="0" fill="none" stroke-linecap="round" stroke-linejoin="round">${repStarts.map((_, i) => `<g id="ex-p${i}"><path d="M0 0" stroke="#0a1128" stroke-opacity="0.85" stroke-width="9"/><path d="M0 0" stroke="#fff" stroke-width="3.4"/></g>`).join('')}</g>
        <circle id="ex-dot" r="10" fill="#fff" stroke="#0a1128" stroke-width="4" opacity="0" cx="${f3(BX[0])}" cy="${f3(BY[0])}"/>` : ''}
        ${LABELS.map((l) => { const p = AP[l.anchor][0]; return `<line id="ld-${l.id}" x1="${f3(p[0])}" y1="${f3(p[1])}" x2="${l.joint[0]}" y2="${l.joint[1] - VT}" stroke="rgba(255,255,255,0.85)" stroke-width="2.2" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>
        <circle id="lo-${l.id}" r="8" fill="#fff" stroke="#0a1128" stroke-width="3" opacity="0" cx="${f3(p[0])}" cy="${f3(p[1])}"/>`; }).join('\n        ')}
      </svg>
      ${LABELS.map(labelHtml).join('\n      ')}
    </div>
    <div id="ex-hook" class="txt" aria-label="${esc(EP.hook)}">${words(EP.hook)}</div>
    ${EP.tempo ? `<div id="ex-tempo"><div id="ex-tempo-t"><svg viewBox="0 0 34 40" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M17 4v30M5 23l12 12 12-12"/></svg><span>${esc(EP.tempo.text)}</span></div><div id="ex-tempo-b"><div id="ex-tempo-f"></div></div></div>` : ''}
    <div id="ex-credit">${esc(EP.exercise.credit)}</div>
`, `
      // 0-2 gancho: texto sobre preto; o 3D acende por trás a partir de ${C0} s
      // frame 0 já mostra o gancho a sair do desfoque (miniatura do Reel nunca vazia)
      tl.fromTo("#ex-hook .w", { opacity: 0.3, y: 14, filter: "blur(9px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.55, ease: "power3.out", stagger: 0.08 }, 0);
      tl.fromTo("#ex-hook", { scale: 1, transformOrigin: "505px 750px" }, { scale: 1.03, duration: 1.95, ease: "sine.out" }, 0);
      tl.fromTo("#ex-cam", { opacity: 0, scale: 1.04, transformOrigin: "${ORIGIN}" }, { opacity: 0.38, scale: 1.02, duration: 0.7, ease: "power2.out" }, ${C0});
      tl.fromTo("#ex-credit", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "power2.out" }, ${C0 + 0.2});
      ${wordsOut('#ex-hook', 1.62)}
      tl.to("#ex-cam", { opacity: 1, scale: 1, duration: 0.45, ease: "power2.out" }, 1.85);
      tl.to("#ex-cam", { scale: 1.03, duration: ${f3(T_OUT - 2.3)}, ease: "sine.inOut" }, 2.3);
      // seguimento frame a frame: trajeto da barra e pontas das etiquetas
      const F = ${JSON.stringify(frames)};
      const L = ${JSON.stringify(LABELS.map((l) => l.id))};
      for (const f of F) {
        const at = Math.max(0, f.t - 0.001);
        ${EP.bar ? `tl.set("#ex-p" + f.p + " path", { attr: { d: f.d } }, at);
        tl.set("#ex-dot", { attr: { cx: f.x, cy: f.y } }, at);` : ''}
        for (const id of L) {
          const [x, y] = f.a[id];
          tl.set("#ld-" + id, { attr: { x1: x, y1: y } }, at);
          tl.set("#lo-" + id, { attr: { cx: x, cy: y } }, at);
        }
      }
      ${EP.bar ? `${repStarts.slice(1).map((k, i) => `tl.to("#ex-p${i}", { opacity: 0, duration: 0.4, ease: "power2.out" }, ${tOf(k)});`).join(' ')}
      tl.fromTo("#ex-paths, #ex-dot", { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power2.out" }, ${T_IN});` : ''}
      // etiquetas nos downbeats
      ${LABELS.map((l) => `tl.fromTo("#lo-${l.id}", { opacity: 0, scale: 0.4, transformOrigin: "center" }, { opacity: 1, scale: 1, duration: 0.2, ease: "power3.out" }, ${l.at});
      tl.fromTo("#ld-${l.id}", { attr: { "stroke-dashoffset": 1 } }, { attr: { "stroke-dashoffset": 0 }, duration: 0.35, ease: "power3.out" }, ${f3(l.at + 0.03)});
      tl.fromTo("#lbp-${l.id}", { opacity: 0, y: 10, filter: "blur(6px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.35, ease: "power3.out" }, ${f3(l.at + 0.15)});
      ${wordsIn(`#lbn-${l.id}`, l.at + 0.22, { y: 18, d: 0.45, s: 0.06 })}`).join('\n      ')}
      // marcador de tempo: só durante as descidas medidas no seguimento
      ${visDescents.map(([a, b]) => `tl.fromTo("#ex-tempo", { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.12, ease: "power2.out", immediateRender: false }, ${a});
      tl.fromTo("#ex-tempo-f", { scaleX: 0 }, { scaleX: 1, duration: ${f3(b - a)}, ease: "power1.inOut", immediateRender: false }, ${a});
      tl.to("#ex-tempo", { opacity: 0, y: 6, duration: 0.12, ease: "power2.in" }, ${f3(b - 0.02)});`).join('\n      ')}
      // saída: etiquetas e grafismo saem, a câmara entra no músculo e passa para o mapa
      tl.to("${LABELS.map((l) => `#lb-${l.id}, #ld-${l.id}, #lo-${l.id}`).join(', ')}${EP.bar ? ', #ex-paths, #ex-dot' : ''}", { opacity: 0, duration: 0.25, ease: "power2.in" }, ${T_OUT});
      tl.to("#ex-credit", { opacity: 0, duration: 0.3, ease: "power2.in" }, ${T_X});
      tl.to("#ex-cam", { scale: 1.55, opacity: 0, duration: 0.6, ease: "power2.in" }, ${T_X});
`);
sfx(C0, 'w', 0.3);
LABELS.forEach((l) => sfx(l.at, 'c', l.badge === 'alvo' ? 0.85 : 0.7));
visDescents.forEach(([a]) => sfx(a, 'c', 0.35));
sfx(T_X, 'w', 0.55);

// =====================================================================================
// 3. MAPA (7,7 a 11,4): silhueta oficial, alvo em branco, apoio em marinho claro, dica
// =====================================================================================
const MP0 = 7.7, MP_OUT = 11.1, MPD = 3.8; // mapa até 11,5 (saída 11,1 a 11,5)
const mT = (abs) => f3(abs - MP0);
const FIG = { top: 552, w: 405, h: 790, front: 95, back: 515 };
const TIPS = EP.map.tips.slice(0, 2), TIP_AT = [8.55, 9.1];
const vbF = [37, 80, 654, 1276];
const FRONT_CHEST = [FIG.front + (365 - vbF[0]) * (FIG.w / vbF[2]), FIG.top + (380 - vbF[1]) * (FIG.h / vbF[3])];
const CHEST_ABS = [CHEST[0], CHEST[1] + VT];
const regSel = (r, glow = false) => { const [v, id] = r.split(':'); return `#mp${v === 'front' ? 'f' : 'b'}${glow ? 'g' : ''}-${id}`; };
const body = readFileSync('tools/body-front.svg', 'utf8') + readFileSync('tools/body-back.svg', 'utf8');
const mapa = scene('mapa', `
  #mp-glow { position: absolute; left: 40px; top: 560px; width: 1000px; height: 820px; border-radius: 50%; background: radial-gradient(ellipse at 50% 50%, rgba(20,33,68,1) 0%, rgba(14,24,52,0.75) 42%, rgba(0,0,0,0) 74%); opacity: 0; }
  #mp-map { position: absolute; inset: 0; opacity: 0; }
  .mp-fig { position: absolute; top: ${FIG.top}px; width: ${FIG.w}px; height: ${FIG.h}px; overflow: visible; }
  #mp-front { left: ${FIG.front}px; }
  #mp-back { left: ${FIG.back}px; }
  .mp-tip { font-size: 54px; }
  #mp-tip0 { top: 282px; }
  #mp-tip1 { top: 384px; }
`, `
    <div id="mp-glow"></div>
    <div id="mp-map">${body}</div>
    ${TIPS.map((t, i) => `<div id="mp-tip${i}" class="txt mp-tip" aria-label="${esc(t)}">${words(t)}</div>`).join('\n    ')}
`, `
      ${EP.map.target.map((r) => `tl.set("${regSel(r)}", { fill: "#eef2ff" }, 0); tl.set("${regSel(r, true)}", { opacity: 0.55 }, 0);`).join('\n      ')}
      // o peito do 3D passa para o peito da silhueta
      tl.fromTo("#mp-map", { opacity: 0, x: ${f3(CHEST_ABS[0] - FRONT_CHEST[0])}, y: ${f3(CHEST_ABS[1] - FRONT_CHEST[1])}, scale: 1.35, filter: "blur(10px)", transformOrigin: "${f3(FRONT_CHEST[0])}px ${f3(FRONT_CHEST[1])}px" }, { opacity: 1, x: 0, y: 0, scale: 1, filter: "blur(0px)", duration: 0.75, ease: "expo.out" }, ${mT(7.82)});
      tl.fromTo("#mp-glow", { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1.06, duration: ${f3(MP_OUT - 0.05 - 7.9)}, ease: "sine.inOut" }, ${mT(7.9)});
      tl.to("#mp-map", { scale: 1.05, duration: ${f3(MP_OUT - 8.6)}, ease: "none", transformOrigin: "505px 947px" }, ${mT(8.6)}); // push contínuo até à saída (sem patamar parado)
      ${EP.map.support.map((r, i) => `tl.fromTo("${regSel(r)}", { fill: "#16213d" }, { fill: "#8ea6d6", duration: 0.22, ease: "power2.out" }, ${mT(8.5 + i * 0.5)});
      tl.fromTo("${regSel(r, true)}", { opacity: 0 }, { opacity: 0.28, duration: 0.3, ease: "power2.out" }, ${mT(8.5 + i * 0.5)});`).join('\n      ')}
      ${TIPS.map((_, i) => wordsIn(`#mp-tip${i}`, mT(TIP_AT[i]))).join('\n      ')}
      ${TIPS.map((_, i) => wordsOut(`#mp-tip${i}`, mT(MP_OUT - 0.1 + i * 0.05))).join('\n      ')}
      tl.to("#mp-map", { opacity: 0, scale: 0.94, y: -30, filter: "blur(8px)", duration: 0.4, ease: "power2.in" }, ${mT(MP_OUT)});
      tl.to("#mp-glow", { opacity: 0, duration: 0.4, ease: "power2.in" }, ${mT(MP_OUT)});
`);
EP.map.support.forEach((_, i) => sfx(8.5 + i * 0.5, 'c', 0.45));
TIPS.forEach((_, i) => i && sfx(TIP_AT[i], 'c', 0.3));
sfx(MP_OUT + 0.05, 'w', 0.45);

// =====================================================================================
// 4. FECHO (10,9 a 14,0): logo vetorial, push contínuo até ao último frame
// =====================================================================================
const FC0 = 11.2, FCD = f3(DUR - FC0); // fecho encurtado: logo a 11,3, push até ao último frame
const cT = (abs) => f3(abs - FC0);
const fecho = scene('fecho', `
  #fc-all { position: absolute; inset: 0; }
  #fc-halo { position: absolute; left: -45px; top: 250px; width: 1100px; height: 1100px; border-radius: 50%; background: radial-gradient(circle at 50% 50%, rgba(29,53,87,0.8) 0%, rgba(17,30,62,0.66) 34%, rgba(10,17,40,0.4) 52%, rgba(0,0,0,0) 72%); opacity: 0; }
  #fc-logo { position: absolute; left: ${505 - 190}px; top: ${800 - 190}px; width: 380px; height: 380px; }
  #fc-l1 { top: 1040px; }
  #fc-l2 { top: 1128px; font-size: 44px; font-weight: 500; color: rgba(255,255,255,0.72); letter-spacing: -0.015em; }
`, `
    <div id="fc-all">
      <div id="fc-halo"></div>
      <img id="fc-logo" src="assets/ab-logo-branco.svg" alt="AB Fitness">
      <div id="fc-l1" class="txt" aria-label="${esc(EP.close.title)}">${words(EP.close.title)}</div>
      <div id="fc-l2" class="txt" aria-label="${esc(EP.close.cta)}">${words(EP.close.cta)}</div>
    </div>
`, `
      tl.fromTo("#fc-halo", { opacity: 0 }, { opacity: 1, duration: 0.45, ease: "power2.out" }, 0);
      tl.fromTo("#fc-halo", { scale: 0.8 }, { scale: 1.1, duration: ${FCD}, ease: "sine.out" }, 0);
      tl.fromTo("#fc-all", { scale: 1, transformOrigin: "505px 900px" }, { scale: 1.1, duration: ${FCD}, ease: "none" }, 0);
      tl.fromTo("#fc-logo", { clipPath: "circle(0% at 50% 50%)", scale: 0.9 }, { clipPath: "circle(72% at 50% 50%)", scale: 1, duration: 0.5, ease: "expo.out" }, ${cT(11.3)});
      tl.to("#fc-logo", { y: -70, duration: 0.55, ease: "power3.inOut" }, ${cT(11.52)});
      ${wordsIn('#fc-l1', cT(11.6))}
      ${wordsIn('#fc-l2', cT(11.9), { s: 0.06 })}
`);
sfx(11.3, 'c', 0.8);
sfx(11.9, 'c', 0.45);

// =====================================================================================
const SC = [['exercicio', 0, EX_END], ['mapa', MP0, MPD], ['fecho', FC0, FCD]];
const files = { exercicio, mapa, fecho };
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
    <!-- Músculo da semana #${EP.episode} (${esc(EP.exercise.name)}) · gerado por tools/build.mjs a partir de episode.json · grelha 120 BPM. 0-2 gancho, 2-8 exercício 3D, 8-11,5 mapa, 11,3-14 fecho -->
    <div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-fps="${FPS}" data-width="1080" data-height="1920">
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
writeFileSync('assets/sfx-events.json', JSON.stringify(SFX, null, 1));
console.log(`ok: episódio #${EP.episode}; descidas medidas (s do filme):`, descents.map(([a, b]) => `${tOf(a)}-${tOf(b)}`).join(', '),
  '| marcador em', visDescents.map(([a, b]) => `${a}-${b}`).join(', '), '| sfx', SFX.length);
