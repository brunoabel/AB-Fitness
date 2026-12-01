import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStreakNotificationsPlan,
  shouldShowStreakLiveActivity,
  getNextMidnightMs
} from './streakNotifications.js';

const PLAN = [
  { dayId: 0, isRestDay: true, exercises: [] },
  { dayId: 1, isRestDay: false, exercises: [{ id: 1, name: 'Supino' }] },
  { dayId: 2, isRestDay: false, exercises: [{ id: 2, name: 'Agachamento' }] }
];

describe('streakNotifications', () => {
  // 2026-12-01 é terça-feira (dayId = 2)
  const tuesdayAfternoon = new Date(2026, 11, 1, 14, 0, 0, 0);
  const sundayAfternoon = new Date(2026, 11, 6, 14, 0, 0, 0); // dayId = 0 (descanso)

  it('agenda às 19:00 e 21:30 num dia de treino sem treino feito e sequência > 0', () => {
    const plan = buildStreakNotificationsPlan({
      now: tuesdayAfternoon,
      enabled: true,
      streak: 12,
      schedule: PLAN,
      completedDays: [{ date: '2026-11-30' }],
      runsHistory: [],
      footballDates: [],
      shieldAvailable: false
    });

    assert.equal(plan.length, 2);
    assert.equal(plan[0].id, 3001);
    assert.equal(plan[0].at.getHours(), 19);
    assert.equal(plan[0].body, 'Ainda não treinaste hoje. A tua sequência de 12 dias acaba à meia-noite.');
    assert.equal(plan[1].id, 3002);
    assert.equal(plan[1].at.getHours(), 21);
    assert.equal(plan[1].at.getMinutes(), 30);
    assert.equal(plan[1].body, 'Faltam 2h30 para perderes a sequência de 12 dias. Um treino curto chega.');
  });

  it('não envia nada em dia de descanso planeado', () => {
    const plan = buildStreakNotificationsPlan({
      now: sundayAfternoon,
      enabled: true,
      streak: 12,
      schedule: PLAN,
      completedDays: [{ date: '2026-12-05' }],
      runsHistory: [],
      footballDates: []
    });
    assert.deepEqual(plan, []);
  });

  it('não envia nada quando o treino ou corrida de hoje já foi concluído', () => {
    const withWorkout = buildStreakNotificationsPlan({
      now: tuesdayAfternoon,
      enabled: true,
      streak: 12,
      schedule: PLAN,
      completedDays: [{ date: '2026-12-01' }],
      runsHistory: [],
      footballDates: []
    });
    assert.deepEqual(withWorkout, []);

    const withRun = buildStreakNotificationsPlan({
      now: tuesdayAfternoon,
      enabled: true,
      streak: 12,
      schedule: PLAN,
      completedDays: [],
      runsHistory: [{ date: '2026-12-01T08:00:00Z' }],
      footballDates: []
    });
    assert.deepEqual(withRun, []);
  });

  it('não envia nada quando a sequência é 0 ou o interruptor está desligado', () => {
    assert.deepEqual(
      buildStreakNotificationsPlan({
        now: tuesdayAfternoon,
        enabled: true,
        streak: 0,
        schedule: PLAN,
        completedDays: [],
        runsHistory: [],
        footballDates: []
      }),
      []
    );
    assert.deepEqual(
      buildStreakNotificationsPlan({
        now: tuesdayAfternoon,
        enabled: false,
        streak: 5,
        schedule: PLAN,
        completedDays: [],
        runsHistory: [],
        footballDates: []
      }),
      []
    );
  });

  it('adapta os textos quando há escudo semanal disponível e só agenda horários futuros', () => {
    const tuesdayEvening = new Date(2026, 11, 1, 20, 0, 0, 0);
    const plan = buildStreakNotificationsPlan({
      now: tuesdayEvening,
      enabled: true,
      streak: 4,
      schedule: PLAN,
      completedDays: [],
      runsHistory: [],
      footballDates: [],
      shieldAvailable: true
    });
    assert.equal(plan.length, 1);
    assert.equal(plan[0].id, 3002);
    assert.ok(plan[0].body.includes('escudo'));
  });

  it('shouldShowStreakLiveActivity ativa só depois das 18:00 em dia de treino pendente', () => {
    assert.equal(
      shouldShowStreakLiveActivity({
        now: new Date(2026, 11, 1, 17, 59, 0),
        enabled: true,
        streak: 5,
        schedule: PLAN,
        completedDays: [],
        runsHistory: [],
        footballDates: []
      }),
      false
    );
    assert.equal(
      shouldShowStreakLiveActivity({
        now: new Date(2026, 11, 1, 18, 0, 0),
        enabled: true,
        streak: 5,
        schedule: PLAN,
        completedDays: [],
        runsHistory: [],
        footballDates: []
      }),
      true
    );
    assert.equal(getNextMidnightMs(new Date(2026, 11, 1, 18, 0, 0)), new Date(2026, 11, 2, 0, 0, 0, 0).getTime());
  });
});
