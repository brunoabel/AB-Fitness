#!/usr/bin/env node
/**
 * Silhueta oficial do app (src/components/recovery/bodyPaths.js, só leitura), frente e costas, na mesma ordem de
 * MuscleRecoveryMap.jsx: estrutura neutra, cabelo, halo por região (desfoque 22), regiões e brilho.
 * Derivado de campaigns/01-apple-entry-video/hf/tools/body-map.mjs. Todas as regiões saem em marinho escuro
 * (inativas); as de episode.json (map.target / map.support) acendem na cena (build.mjs), nunca com a rampa do app.
 *
 *   node tools/body-map.mjs        (corre em hf/) -> tools/body-front.svg, tools/body-back.svg
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { BODY } from '../../../../../src/components/recovery/bodyPaths.js';

const EP = JSON.parse(readFileSync('episode.json', 'utf8'));
const want = [...EP.map.target, ...EP.map.support];
for (const r of want) {
  const [view, id] = r.split(':');
  if (!BODY[view]?.regions?.[id]) throw new Error(`região inexistente em bodyPaths.js: ${r}`);
}
const P = (arr) => arr.map((d) => `<path d="${d}"/>`).join('');
const COL = { neutral: '#0f172a', hair: '#0a1128', region: '#16213d', glow: '#dbe4ff' };
function svg(view) {
  const b = BODY[view];
  const k = view === 'front' ? 'f' : 'b';
  const regs = Object.entries(b.regions);
  return `<svg id="mp-${view}" class="mp-fig" viewBox="${b.viewBox}" xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision">
<defs><filter id="mp-glow-${k}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="22"/></filter>
<linearGradient id="mp-sheen-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(255,255,255,0.16)"/><stop offset="55%" stop-color="rgba(255,255,255,0)"/><stop offset="100%" stop-color="rgba(0,0,0,0.24)"/></linearGradient></defs>
<g fill="${COL.neutral}" stroke="#000" stroke-width="3" stroke-linejoin="round">${P(b.neutral)}</g>
<g fill="${COL.hair}">${P(b.hair)}</g>
<g filter="url(#mp-glow-${k})">${regs.map(([id, a]) => `<g id="mp${k}g-${id}" fill="${COL.glow}" opacity="0">${P(a)}</g>`).join('')}</g>
${regs.map(([id, a]) => `<g id="mp${k}-${id}" fill="${COL.region}" stroke="#000" stroke-width="3" stroke-linejoin="round">${P(a)}</g>`).join('')}
<g fill="url(#mp-sheen-${k})" stroke="none">${regs.map(([, a]) => P(a)).join('')}</g>
</svg>`;
}
writeFileSync('tools/body-front.svg', svg('front'));
writeFileSync('tools/body-back.svg', svg('back'));
console.log('ok: tools/body-front.svg, tools/body-back.svg; acendem', want.join(', '));
