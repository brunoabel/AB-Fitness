/**
 * Testes em node: inicia o i18next com as traduções PT-PT lidas do disco (sem Vite),
 * para que tr() devolva os mesmos textos que a app mostra em PT-PT.
 * Carregado com `node --import ./src/i18n/nodeSetup.js --test ...`.
 */
import i18n from 'i18next';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SOURCE_LOCALE } from './locale.js';

const dir = fileURLToPath(new URL(`./locales/${SOURCE_LOCALE}/`, import.meta.url));
const resources = { [SOURCE_LOCALE]: {} };
for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
  resources[SOURCE_LOCALE][f.slice(0, -5)] = JSON.parse(readFileSync(dir + f, 'utf8'));
}

i18n.init({
  resources,
  lng: SOURCE_LOCALE,
  fallbackLng: SOURCE_LOCALE,
  defaultNS: 'common',
  interpolation: { escapeValue: false },
  initAsync: false
});
