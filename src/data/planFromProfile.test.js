import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlanFromProfile, generateMesocyclePlan, toLegacyProfile } from './planFromProfile.js';
import { formatTrainingDays } from '../components/onboarding/profileSchema.js';
import { findExerciseIn100 } from './exercises100.js';

describe('Plano a partir do perfil Onboarding (planFromProfile)', () => {
  const baseProfile = {
    primaryGoal: 'hypertrophy',
    experienceLevel: 'intermediate',
    trainingLocation: 'gym',
    daysPerWeek: 4,
    trainingDays: null,
    sessionMinutes: 60,
    splitPreference: 'auto',
    injuries: [],
    priorityMuscles: []
  };

  it('formata os dias da semana ordenados com formatTrainingDays', () => {
    assert.equal(formatTrainingDays([0, 2, 4]), 'Seg · Qua · Sex');
    assert.equal(formatTrainingDays([6, 1, 3, 5]), 'Ter · Qui · Sáb · Dom');
    assert.equal(formatTrainingDays([]), '');
    assert.equal(formatTrainingDays(null), '');
  });

  it('distribui o plano pelos dias predefinidos quando trainingDays não é indicado', () => {
    const { plan } = buildPlanFromProfile(baseProfile);
    assert.equal(plan.length, 7);

    // 4 dias predefinidos: Seg(0), Ter(1), Qui(3), Sex(4)
    assert.equal(plan[0].isRestDay, false, 'Segunda deve ser treino');
    assert.equal(plan[0].dayId, 1);
    assert.equal(plan[1].isRestDay, false, 'Terça deve ser treino');
    assert.equal(plan[1].dayId, 2);
    assert.equal(plan[2].isRestDay, true, 'Quarta deve ser descanso');
    assert.equal(plan[2].dayId, 3);
    assert.equal(plan[3].isRestDay, false, 'Quinta deve ser treino');
    assert.equal(plan[3].dayId, 4);
    assert.equal(plan[4].isRestDay, false, 'Sexta deve ser treino');
    assert.equal(plan[4].dayId, 5);
    assert.equal(plan[5].isRestDay, true, 'Sábado deve ser descanso');
    assert.equal(plan[5].dayId, 6);
    assert.equal(plan[6].isRestDay, true, 'Domingo deve ser descanso');
    assert.equal(plan[6].dayId, 0);

    const activeDays = plan.filter((d) => !d.isRestDay);
    assert.equal(activeDays.length, 4);
  });

  it('distribui o plano com precisão nos dias customizados pelo utilizador', () => {
    // Exemplo do amigo: quer treinar Terça, Quinta, Sábado e Domingo
    const customDays = [1, 3, 5, 6];
    const profile = {
      ...baseProfile,
      daysPerWeek: 4,
      trainingDays: customDays
    };

    const { plan } = buildPlanFromProfile(profile);
    assert.equal(plan.length, 7);

    // Segunda (idx 0, dayId 1) = Descanso
    assert.equal(plan[0].isRestDay, true);
    assert.equal(plan[0].exercises.length, 0);
    assert.equal(plan[0].dayId, 1);

    // Terça (idx 1, dayId 2) = Treino Ativo 1
    assert.equal(plan[1].isRestDay, false);
    assert.ok(plan[1].exercises.length > 0);
    assert.equal(plan[1].dayId, 2);

    // Quarta (idx 2, dayId 3) = Descanso
    assert.equal(plan[2].isRestDay, true);
    assert.equal(plan[2].exercises.length, 0);
    assert.equal(plan[2].dayId, 3);

    // Quinta (idx 3, dayId 4) = Treino Ativo 2
    assert.equal(plan[3].isRestDay, false);
    assert.ok(plan[3].exercises.length > 0);
    assert.equal(plan[3].dayId, 4);

    // Sexta (idx 4, dayId 5) = Descanso
    assert.equal(plan[4].isRestDay, true);
    assert.equal(plan[4].exercises.length, 0);
    assert.equal(plan[4].dayId, 5);

    // Sábado (idx 5, dayId 6) = Treino Ativo 3
    assert.equal(plan[5].isRestDay, false);
    assert.ok(plan[5].exercises.length > 0);
    assert.equal(plan[5].dayId, 6);

    // Domingo (idx 6, dayId 0) = Treino Ativo 4
    assert.equal(plan[6].isRestDay, false);
    assert.ok(plan[6].exercises.length > 0);
    assert.equal(plan[6].dayId, 0);

    const activeDays = plan.filter((d) => !d.isRestDay);
    assert.equal(activeDays.length, 4);
  });

  it('toLegacyProfile inclui trainingDays', () => {
    const legacy = toLegacyProfile({ ...baseProfile, trainingDays: [0, 2, 4] });
    assert.deepEqual(legacy.trainingDays, [0, 2, 4]);
    assert.equal(legacy.frequencyDays, 4);
  });

  describe('Motor biomecânico do atleta híbrido', () => {
    const LEG_GROUPS = new Set(['Quadríceps', 'Posteriores', 'Glúteos']);
    const legShare = (day) => {
      if (!day.exercises?.length) return 0;
      return day.exercises.filter((e) => LEG_GROUPS.has(findExerciseIn100(e.id)?.grupo)).length / day.exercises.length;
    };

    it('não altera o plano quando o utilizador não é atleta híbrido', () => {
      const { plan } = buildPlanFromProfile({ ...baseProfile, hasSport: false });
      assert.ok(plan.every((d) => !d.sportPrevention));
    });

    it('afasta o treino pesado de pernas da véspera/dia de um desporto de alto impacto competitivo', () => {
      const profile = {
        ...baseProfile,
        daysPerWeek: 4,
        trainingDays: [0, 1, 3, 4],
        hasSport: true,
        sports: ['futebol_futsal'],
        sportDays: [2], // quarta
        sportIntensity: 'competitive'
      };
      const { plan } = buildPlanFromProfile(profile);
      // véspera (terça, idx 1) e dia do jogo (quarta, idx 2) não podem ser dominados por pernas
      assert.ok(legShare(plan[1]) < 0.5, 'véspera do jogo não deve ser dia de pernas pesado');
      assert.ok(legShare(plan[2]) < 0.5, 'dia do jogo não deve ser dia de pernas pesado');
    });

    it('Modo Futebol: sem pernas pesadas na véspera, no jogo e no dia seguinte, mas livre nos treinos de equipa', () => {
      const profile = {
        ...baseProfile,
        daysPerWeek: 4,
        trainingDays: [0, 1, 3, 4],
        hasSport: true,
        sports: ['futebol_futsal'],
        sportDays: [1, 3, 5], // treinos de equipa terça e quinta, jogo sábado
        footballMatchDay: 5,
        sportIntensity: 'competitive'
      };
      const { plan } = buildPlanFromProfile(profile);
      assert.ok(legShare(plan[4]) < 0.5, 'véspera do jogo (sexta) não deve ser dia de pernas pesado');
      assert.ok(legShare(plan[5]) < 0.5, 'dia do jogo não deve ser dia de pernas pesado');
      assert.ok(legShare(plan[6]) < 0.5, 'dia seguinte ao jogo não deve ser dia de pernas pesado');
      const legDays = plan.filter((d) => !d.isRestDay && legShare(d) >= 0.5);
      assert.ok(legDays.length >= 1, 'continua a haver pelo menos um dia de pernas longe do jogo');
    });

    it('reduz volume acessório e remove exercícios de terra/stiff em sessão dupla', () => {
      const profile = {
        ...baseProfile,
        daysPerWeek: 4,
        trainingDays: [0, 1, 3, 4],
        hasSport: true,
        sports: ['padel_tenis'],
        sportDays: [0],
        sportIntensity: 'moderate',
        sessionOrder: 'gym_first'
      };
      const { plan, notes } = buildPlanFromProfile(profile);
      const sameDay = plan[0];
      assert.ok(sameDay.exercises.every((e) => !/terra|stiff/i.test(e.name)));
      assert.ok(notes.some((n) => n.includes('sessão dupla')));
    });

    it('injeta mobilidade/prevenção específica do desporto nos dias praticados', () => {
      const profile = {
        ...baseProfile,
        hasSport: true,
        sports: ['boxe_lutas'],
        sportDays: [5],
        sportIntensity: 'recreational'
      };
      const { plan } = buildPlanFromProfile(profile);
      assert.ok(Array.isArray(plan[5].sportPrevention) && plan[5].sportPrevention.length > 0);
      assert.ok(plan[0].sportPrevention === undefined);
    });
  });

  describe('Mesociclos com Sobrecarga Progressiva, Deload e Bi-Sets', () => {
    it('gera mesociclo de 5 semanas com progressão RIR e Deload na semana 5', () => {
      const meso = generateMesocyclePlan({ ...baseProfile, sessionMinutes: 45 }, 5);
      assert.equal(meso.totalWeeks, 5);
      assert.equal(meso.weeks.length, 5);
      assert.equal(meso.weeks[0].isDeload, false);
      assert.equal(meso.weeks[0].targetRir, 3);
      assert.equal(meso.weeks[3].targetRir, 0);
      assert.equal(meso.weeks[4].isDeload, true);
      assert.equal(meso.weeks[4].loadMultiplier, 0.9);

      const activeDayW1 = meso.weeks[0].plan.find((d) => !d.isRestDay);
      const activeDayW5 = meso.weeks[4].plan.find((d) => !d.isRestDay);
      assert.ok(activeDayW5.exercises[0].defaultSets < activeDayW1.exercises[0].defaultSets);
      assert.ok(activeDayW1.exercises.some((ex) => Boolean(ex.supersetGroupId)));
    });
  });
});

