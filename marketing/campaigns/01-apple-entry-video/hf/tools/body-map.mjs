#!/usr/bin/env node
/**
 * Gera os SVG do mapa de recuperação a partir do modelo anatómico atual do app
 * (src/components/recovery/bodyPaths.js, só leitura), na mesma ordem de MuscleRecoveryMap.jsx:
 * estrutura neutra (contorno preto 3), cabelo, halo por região (desfoque 22), regiões (contorno preto 3) e brilho.
 * Cores do Reel (sem a rampa do app, que passa por âmbar): regiões inativas em marinho escuro; as acesas são
 * animadas na cena (peito #d3dcf1, ombros #8ea6d6, tríceps #6a84b6).
 *
 *   node tools/body-map.mjs        (corre em hf/)
 */
import { writeFileSync } from 'node:fs';
import { BODY } from '../../../../../src/components/recovery/bodyPaths.js';

const P = (arr) => arr.map((d) => `<path d="${d}"/>`).join('');
function svg(view, o) {
  const b = BODY[view];
  const k = view === 'front' ? 'f' : 'b';
  const pre = o.prefix;
  const regs = Object.entries(b.regions);
  return `<svg id="${pre}-${view}" class="${o.cls}" viewBox="${b.viewBox}" xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision">
<defs><filter id="${pre}-glow-${k}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="22"/></filter>
<linearGradient id="${pre}-sheen-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(255,255,255,0.16)"/><stop offset="55%" stop-color="rgba(255,255,255,0)"/><stop offset="100%" stop-color="rgba(0,0,0,0.24)"/></linearGradient></defs>
<g fill="${o.neutral}" stroke="#000" stroke-width="3" stroke-linejoin="round">${P(b.neutral)}</g>
<g fill="${o.hair}">${P(b.hair)}</g>
<g filter="url(#${pre}-glow-${k})">${regs.map(([id, a]) => `<g id="${pre}${k}g-${id}" fill="${o.glow}" opacity="0">${P(a)}</g>`).join('')}</g>
${regs.map(([id, a]) => `<g id="${pre}${k}-${id}" fill="${o.region}" stroke="#000" stroke-width="3" stroke-linejoin="round">${P(a)}</g>`).join('')}
<g fill="url(#${pre}-sheen-${k})" stroke="none">${regs.map(([, a]) => P(a)).join('')}</g>
</svg>`;
}

// mapa do loop: marinho escuro do app (surface-3 / surface-2) e regiões inativas um degrau acima
const MAP = { prefix: 'lp', cls: 'lp-fig', neutral: '#0f172a', hair: '#0a1128', region: '#16213d', glow: '#dbe4ff' };
writeFileSync('tools/body-map-front.svg', svg('front', MAP));
writeFileSync('tools/body-map-back.svg', svg('back', MAP));
// silhueta do canto do supino: mesmo modelo, um pouco mais clara para ler por cima do banco marinho
const FIG = { prefix: 'sp', cls: 'sp-figsvg', neutral: '#2a3a64', hair: '#1b2849', region: '#3a4f84', glow: '#dbe4ff' };
writeFileSync('tools/body-front-official.svg', svg('front', FIG));
console.log('ok: body-map-front.svg, body-map-back.svg, body-front-official.svg');
