import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOME_LOCALES, HOME_TEXTS, localizeHome } from '../../scripts/home_locales.mjs';

const template = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const SITE = 'https://www.abfitness.app';
const withoutComments = (html) => html.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '');

test('cada texto da página inicial existe nos três idiomas', () => {
  for (const row of HOME_TEXTS) {
    assert.equal(row.length, 3);
    assert.ok(row.every(Boolean), row[0]);
  }
});

test('/en não tem restos em português e aponta para si própria', () => {
  const html = withoutComments(localizeHome(template, HOME_LOCALES.find((l) => l.locale === 'en'), SITE));
  assert.match(html, /<html lang="en"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/www\.abfitness\.app\/en" \/>/);
  assert.match(html, /og:locale" content="en_US"/);
  const text = html.replace(/Gondomar|São Cosme|Rua das Mimosas, n\.º 115, 1\.º Esquerdo/g, '');
  assert.equal(text.match(/[ãõçáéíóúâêôà]/i), null);
  assert.doesNotMatch(text, /\b(treinos?|corrida|para|uma|dos|das)\b/i);
  for (const [, json] of html.matchAll(/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(json);
});

test('/pt-br usa português do Brasil', () => {
  const html = withoutComments(localizeHome(template, HOME_LOCALES.find((l) => l.locale === 'pt-BR'), SITE));
  assert.match(html, /<html lang="pt-BR"/);
  assert.doesNotMatch(html, /telemóvel|ecrã|\bregist[oea]r?\b|anatómic/i);
});
