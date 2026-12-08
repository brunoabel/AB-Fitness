import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SOURCE_LOCALE, SUPPORTED_LOCALES } from './locale.js';

const dir = fileURLToPath(new URL('./locales/', import.meta.url));
const read = (lng, ns) => JSON.parse(readFileSync(`${dir}${lng}/${ns}.json`, 'utf8'));
const base = (k) => k.replace(/_(zero|one|two|few|many|other)$/, '');
function keys(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, `${prefix}${k}.`) : [base(`${prefix}${k}`)]));
}

const namespaces = readdirSync(`${dir}${SOURCE_LOCALE}`).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));

for (const lng of SUPPORTED_LOCALES.filter((l) => l !== SOURCE_LOCALE)) {
  for (const ns of namespaces) {
    test(`${lng}/${ns}.json tem as mesmas chaves que ${SOURCE_LOCALE}`, () => {
      const source = new Set(keys(read(SOURCE_LOCALE, ns)));
      const target = new Set(keys(read(lng, ns)));
      assert.deepEqual([...source].filter((k) => !target.has(k)), [], 'chaves em falta');
      assert.deepEqual([...target].filter((k) => !source.has(k)), [], 'chaves a mais');
    });
  }
}
