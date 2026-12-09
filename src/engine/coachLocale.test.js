import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLocale, msg, LANGUAGE_RULE } from '../../supabase/functions/ab-coach/locale.ts';
import { buildCoachSystemInstruction, quotaMessage } from '../../supabase/functions/ab-coach/index.ts';
import { applyEngine, sanitizeMotor } from '../../supabase/functions/ab-coach/engine.ts';

describe('ab-coach responde no idioma da app', () => {
  it('normalizeLocale aceita as variantes e cai em PT-PT sem idioma', () => {
    assert.equal(normalizeLocale('pt-BR'), 'pt-BR');
    assert.equal(normalizeLocale('pt_br'), 'pt-BR');
    assert.equal(normalizeLocale('en'), 'en');
    assert.equal(normalizeLocale('en-US'), 'en');
    assert.equal(normalizeLocale('pt-PT'), 'pt-PT');
    assert.equal(normalizeLocale(undefined), 'pt-PT');
    assert.equal(normalizeLocale('fr'), 'pt-PT');
  });

  it('o prompt leva a regra de idioma pedida e nunca o marcador', () => {
    for (const l of ['pt-PT', 'pt-BR', 'en']) {
      const p = buildCoachSystemInstruction(null, '', null, l);
      assert.ok(p.includes(LANGUAGE_RULE[l]));
      assert.ok(!p.includes('{{IDIOMA}}'));
    }
    assert.ok(buildCoachSystemInstruction(null).includes(LANGUAGE_RULE['pt-PT']));
  });

  it('mensagens do servidor e da quota saem traduzidas', () => {
    assert.match(msg('en', 'timeout'), /took too long/);
    assert.match(msg('pt-BR', 'consentRequired'), /seus dados/);
    assert.equal(quotaMessage('chat', { out_is_pro: true, out_limit: 30 }, 'en'), "You've reached the daily limit of 30 chats with AB Coach. Come back tomorrow.");
    assert.match(quotaMessage('chat', { out_limit: 3 }), /Já usaste as 3 conversas/);
  });

  it('as notas do motor seguem o idioma', () => {
    const ctx = sanitizeMotor({ experience: 'beginner', goal: 'strength', location: 'home_gym', equipment: ['dumbbell'], injuries: [] });
    const { ajustes } = applyEngine({ duracao_min: 40, exercicios: [{ id: 'nao-existe', nome: 'Inventado', series: 3, reps: '10', descanso_seg: 60 }] }, ctx, 'en');
    assert.ok(ajustes.some((a) => a.startsWith('removed Inventado')));
  });
});
