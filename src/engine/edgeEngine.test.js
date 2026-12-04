import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeMotor, allowedExerciseIds, applyEngine } from '../../supabase/functions/ab-coach/engine.ts';
import { sanitizePerfil, buildCoachSystemInstruction, validateAndSanitizeCoachResponse } from '../../supabase/functions/ab-coach/index.ts';
import { getExerciseMeta } from './exerciseMeta.js';

const ctx = sanitizeMotor({ experience: 'beginner', goal: 'strength', location: 'home_gym', equipment: ['dumbbell', 'bench'], injuries: ['shoulder'] });
const treino = {
  nome: 'Peito', duracao_min: 40, exercicios: [
    { id: 'supino-reto-barra', nome: 'Supino Reto com Barra', series: 5, reps: '3-5', descanso_seg: 300 },
    { id: 'desenvolvimento-militar', nome: 'Desenvolvimento Militar', series: 4, reps: '8', descanso_seg: 90 },
    { id: 'crossover-polia-alta', nome: 'Crossover Polia Alta', series: 5, reps: '15', descanso_seg: 60 },
    { id: 'triceps-corda', nome: 'Tríceps Corda', series: 4, reps: '12', descanso_seg: 60 }
  ]
};

describe('motor da função ab-coach', () => {
  it('rejeita perfis inválidos e filtra listas', () => {
    assert.equal(sanitizeMotor({ experience: 'x' }), null);
    assert.deepEqual(ctx.equipment, ['dumbbell', 'bench']);
  });

  it('ids permitidos respeitam equipamento e lesões', () => {
    for (const id of allowedExerciseIds(ctx)) {
      const m = getExerciseMeta(id);
      assert.ok(m.equipment.every((i) => ctx.equipment.includes(i)), id);
      assert.notEqual(m.contra.shoulder, 'avoid', id);
    }
  });

  it('exercícios a evitar ficam fora da lista e são trocados', () => {
    const c = sanitizeMotor({ experience: 'intermediate', goal: 'hypertrophy', location: 'gym', avoid: ['triceps-corda', 'nao-existe'] });
    assert.deepEqual(c.avoid, ['triceps-corda']);
    assert.ok(!allowedExerciseIds(c).includes('triceps-corda'));
    const { treino: out } = applyEngine({ duracao_min: 60, exercicios: [{ id: 'triceps-corda', nome: 'Tríceps Corda', series: 3, reps: '12', descanso_seg: 60 }, { id: 'supino-reto-barra', nome: 'Supino', series: 3, reps: '8', descanso_seg: 120 }] }, c);
    assert.ok(!out.exercicios.some((e) => e.id === 'triceps-corda'));
  });

  it('troca exercícios proibidos, prescreve pela tabela e cabe no tempo', () => {
    const { treino: out, ajustes } = applyEngine(treino, ctx);
    assert.ok(ajustes.length > 0);
    const allowed = new Set(allowedExerciseIds(ctx));
    for (const ex of out.exercicios) {
      assert.ok(allowed.has(ex.id), ex.id);
      assert.equal(typeof ex.rir_alvo, 'number');
      assert.ok(ex.rir_alvo >= 2, 'iniciante nunca abaixo de RIR 2');
      assert.ok(ex.series >= 2 && ex.series <= 5);
    }
    assert.ok(out.duracao_min <= 40);
  });

  it('sanitizePerfil valida wearableReadiness e recentCheckins e inclui ambos no prompt', () => {
    const clean = sanitizePerfil({
      nivel: 'Intermédio',
      objetivo: 'Hipertrofia',
      dias_semana: 4,
      wearableReadiness: {
        score: 42.6,
        status: 'recovery',
        label: 'Fadiga Elevada',
        hrv: 38.4,
        restingHr: 64,
        sleepScore: 55,
        providerUsed: 'apple_health'
      },
      recentCheckins: [
        {
          treino: 'Pernas',
          data: '2026-11-29',
          carga: 'Demais',
          desconforto: 'joelho',
          mudar: 'menos volume',
          nota: 'Senti cansaço acumulado'
        }
      ]
    });

    assert.equal(clean.wearableReadiness.score, 43);
    assert.equal(clean.wearableReadiness.providerUsed, 'apple_health');
    assert.equal(clean.recentCheckins.length, 1);
    assert.equal(clean.recentCheckins[0].carga, 'Demais');

    const prompt = buildCoachSystemInstruction(clean);
    assert.match(prompt, /PRONTIDÃO WEARABLE \(apple_health\): 43\/100/);
    assert.match(prompt, /CHECK-INS RECENTES DO ATLETA: 2026-11-29 Pernas: carga Demais/);

    const invalid = sanitizePerfil({
      wearableReadiness: { score: 999, status: 'bogus', providerUsed: 'unknown' },
      recentCheckins: [{ treino: 'Sem carga' }, 'invalido']
    });
    assert.equal(invalid.wearableReadiness, undefined);
    assert.equal(invalid.recentCheckins, undefined);
  });

  it('applyEngine devolve duracao_min real calculada em vez de mascarar com Math.max(limit, ...)', () => {
    const gymCtx = sanitizeMotor({ experience: 'beginner', goal: 'hypertrophy', location: 'gym' });
    const { treino: out } = applyEngine({
      duracao_min: 60,
      exercicios: [
        { id: 'supino-reto-barra', nome: 'Supino Reto com Barra', series: 3, reps: '8-10', descanso_seg: 120 },
        { id: 'crucifixo-reto-halteres', nome: 'Crucifixo Reto com Halteres', series: 2, reps: '12-15', descanso_seg: 75 }
      ]
    }, gymCtx);
    assert.ok(out.duracao_min < 60, `esperava duracao_min < 60, recebeu ${out.duracao_min}`);
    assert.ok(out.duracao_min >= 15);
  });

  it('applyEngine rejeita exercícios sem metadados em EXERCISE_META', () => {
    const gymCtx = sanitizeMotor({ experience: 'intermediate', goal: 'hypertrophy', location: 'gym' });
    const { treino: out, ajustes } = applyEngine({
      duracao_min: 50,
      exercicios: [
        { id: 'exercicio-inexistente-sem-meta', nome: 'Exercício Sem Meta', series: 3, reps: '10', descanso_seg: 60 },
        { id: 'agachamento-sumo-step-deficit-adutores', nome: 'Agachamento Sumô no Step com Déficit', series: 3, reps: '10', descanso_seg: 90 },
        { id: 'agachamento-livre', nome: 'Agachamento Livre', series: 3, reps: '8', descanso_seg: 120 },
        { id: 'cadeira-extensora', nome: 'Cadeira Extensora', series: 3, reps: '12', descanso_seg: 75 }
      ]
    }, gymCtx);
    assert.equal(out.exercicios.length, 2);
    assert.ok(!out.exercicios.some((e) => e.id === 'exercicio-inexistente-sem-meta' || e.id === 'agachamento-sumo-step-deficit-adutores'));
    assert.ok(ajustes.some((a) => a.includes('sem metadados')));
  });

  it('validateAndSanitizeCoachResponse evita fallback cego para supino-reto-barra e preserva o grupo em duplicados', () => {
    const legRes = validateAndSanitizeCoachResponse({
      mensagem: 'Treino de pernas.',
      treino: {
        nome: 'Pernas Hipertrofia',
        foco: 'Pernas (Quadríceps e Glúteos)',
        duracao_min: 45,
        exercicios: [
          { id: 'agachamento-inexistente-99', nome: 'Agachamento Fantasma', series: 3, reps: '10', descanso_seg: 90 },
          { id: 'agachamento-livre', nome: 'Agachamento Livre', series: 4, reps: '8', descanso_seg: 120 },
          { id: 'agachamento-livre', nome: 'Agachamento Livre', series: 3, reps: '10', descanso_seg: 90 }
        ]
      }
    });
    assert.equal(legRes.isValid, true);
    assert.ok(legRes.data.treino);
    assert.ok(!legRes.data.treino.exercicios.some((e) => e.id === 'supino-reto-barra'));
    assert.ok(legRes.data.treino.exercicios.every((e) => e.grupo === 'Quadríceps'));

    const unknownRes = validateAndSanitizeCoachResponse({
      mensagem: 'Sugestão genérica.',
      treino: {
        nome: 'Geral',
        foco: 'Geral',
        duracao_min: 45,
        exercicios: [
          { id: 'xyz-foo-1', nome: 'Movimento Alienígena 1', series: 3, reps: '10', descanso_seg: 60 },
          { id: 'xyz-foo-2', nome: 'Movimento Alienígena 2', series: 3, reps: '10', descanso_seg: 60 }
        ]
      }
    });
    assert.equal(unknownRes.isValid, true);
    assert.equal(unknownRes.data.treino, null);
  });
});
