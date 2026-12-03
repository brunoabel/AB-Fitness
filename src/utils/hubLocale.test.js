import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hubLocale } from './hubLocale.js';
import { buildTrainerWhatsAppUrl } from '../components/trainer/trainerAnalytics.js';

test('a variante do Trainer Hub segue o idioma do aparelho', () => {
  assert.equal(hubLocale(['pt-BR', 'en-US']), 'pt-BR');
  assert.equal(hubLocale(['pt-PT']), 'pt-PT');
  assert.equal(hubLocale(['en-US']), 'pt-PT');
});

test('o convite por WhatsApp sai numa variante coerente (sem misturar tu e você)', () => {
  const url = decodeURIComponent(buildTrainerWhatsAppUrl('K7Q2M9', 'https://www.abfitness.app/?coach=K7Q2M9'));
  const ptPT = /Usa o meu código K7Q2M9 na AB Fitness para te vinculares/.test(url);
  const ptBR = /Use meu código K7Q2M9 no AB Fitness para se vincular/.test(url);
  assert.ok(ptPT !== ptBR, url);
});
