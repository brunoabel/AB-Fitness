import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import i18n from 'i18next';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

// Os componentes são JSX: o Vite transforma-os e o React desenha-os em texto, sem browser
let vite;
const load = async (path) => (await vite.ssrLoadModule(path)).default;

before(async () => {
  vite = await createServer({ server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  for (const ns of ['common', 'trainer']) {
    i18n.addResourceBundle('en', ns, JSON.parse(readFileSync(new URL(`../../i18n/locales/en/${ns}.json`, import.meta.url), 'utf8')));
  }
});
after(() => vite.close());

describe('WeekStrip', () => {
  const cells = (html) => html.match(/<span[^>]*>/g);
  const wednesday = new Date(2026, 11, 9);

  it('sem treinos: 7 células vazias, sem cores do mapa de recuperação', async () => {
    const WeekStrip = await load('/src/components/trainer/WeekStrip.jsx');
    const html = renderToStaticMarkup(createElement(WeekStrip, { daysTrainedThisWeek: [], today: wednesday }));
    assert.equal(cells(html).length, 7);
    assert.ok(cells(html).every((c) => c.includes('bg-white/[0.06]')));
    assert.ok(!html.includes('heat'));
    assert.match(html, /aria-label="Treinou 0 de 7 dias esta semana"/);
  });

  it('[1, 3]: segunda e quarta a branco, contorno só em hoje', async () => {
    const WeekStrip = await load('/src/components/trainer/WeekStrip.jsx');
    const html = renderToStaticMarkup(createElement(WeekStrip, { daysTrainedThisWeek: [1, 3], today: wednesday }));
    assert.deepEqual(cells(html).map((c) => c.includes('bg-white border-white')), [true, false, true, false, false, false, false]);
    assert.deepEqual(cells(html).map((c) => c.includes('outline')), [false, false, true, false, false, false, false]);
    assert.match(html, /aria-label="Treinou 2 de 7 dias esta semana"/);
  });
});

describe('rótulos seguem o idioma', () => {
  it('mudar o idioma altera os dias, a validade, o equipamento, as fases e os modelos', async () => {
    const WeekStrip = await load('/src/components/trainer/WeekStrip.jsx');
    const { WEEKDAY_OPTIONS, EXPIRY_WEEKS_OPTIONS, formatScheduledDays } = await import('./trainerAnalytics.js');
    const { EQUIPMENT_FILTERS, STARTER_TEMPLATES } = await import('./trainerBuilderHelpers.js');
    const { BLOCK_PHASES } = await import('./trainerPeriodization.js');
    const snapshot = () => ({
      semana: renderToStaticMarkup(createElement(WeekStrip, { daysTrainedThisWeek: [1] })),
      dias: WEEKDAY_OPTIONS.map((d) => d.short).join(),
      agenda: formatScheduledDays([1, 3]),
      validade: EXPIRY_WEEKS_OPTIONS.map((o) => o.label).join(),
      equipamento: EQUIPMENT_FILTERS.map((e) => e.label).join(),
      fases: BLOCK_PHASES.map((p) => p.label).join(),
      modelos: STARTER_TEMPLATES.map((t) => [t.title, ...t.structure_json.map((e) => e.coachNote)]).join()
    });
    const pt = snapshot();
    await i18n.changeLanguage('en');
    try {
      const en = snapshot();
      for (const key of Object.keys(pt)) assert.notEqual(en[key], pt[key], key);
    } finally {
      await i18n.changeLanguage('pt-PT');
    }
  });
});
