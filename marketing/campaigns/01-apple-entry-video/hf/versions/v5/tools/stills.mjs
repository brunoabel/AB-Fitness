#!/usr/bin/env node
// Capturas estáticas dos ecrãs (1080x2398) para compor no vidro do clipe 00-phone-tap.
//   node tools/stills.mjs <pasta-saida>
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { FONTS, UI_CSS, workScreen, lockScreen, liveActivity } from './ui.mjs';

const require = createRequire(resolve('../../../../tools/marketing/package.json'));
const { chromium } = require('playwright');
const out = resolve(process.argv[2] || '.');
const Z = 1080 / 390;
const page = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
html,body{margin:0;background:#000;width:1080px;height:${Math.round(866 * Z)}px;overflow:hidden}
${UI_CSS}</style></head><body><div class="u-screen" style="zoom:${Z}">${body}</div></body></html>`;
const screens = {
  lock: lockScreen('st', { la: liveActivity('st', 'done', { top: 600 }) }),
  work: workScreen('sw')
};
const browser = await chromium.launch();
const pg = await browser.newPage({ viewport: { width: 1080, height: Math.round(866 * Z) } });
for (const [name, body] of Object.entries(screens)) {
  const file = resolve(`_still-${name}.html`);
  writeFileSync(file, page(body));
  await pg.goto('file://' + file);
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: join(out, `${name}.png`) });
  console.log(join(out, `${name}.png`));
}
await browser.close();
