import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWidgetSnapshot, toWidgetDays, widgetLabels } from '../utils/widgetSnapshot.js';
import { widgetTargetForLink } from '../platform/widgetLinks.js';

const minutesOf = (exs) => exs.length * 8;

test('toWidgetDays resume o plano e marca descanso sem exercícios', () => {
  const days = toWidgetDays([
    { dayId: 1, title: 'Superior', focus: 'Peito', exercises: [{ id: 'a' }, { id: 'b' }] },
    { dayId: 0, title: 'Descanso', isRestDay: true, exercises: [] },
    { dayId: 3, title: 'Vazio', exercises: [] },
    { title: 'sem dia' }
  ], { minutesOf });
  assert.deepEqual(days.map((d) => [d.dayId, d.exercises, d.minutes, d.rest]), [
    [1, 2, 16, false],
    [0, 0, 0, true],
    [3, 0, 0, true]
  ]);
  assert.equal(days[0].subtitle, 'Peito');
});

test('buildWidgetSnapshot conta só os km desta semana e fixa os dias locais', () => {
  const now = new Date(2026, 11, 9, 10); // quarta 9/12/2026
  const snap = buildWidgetSnapshot({
    now,
    week: [{ dayId: 3, title: 'Pernas', exercises: [{ id: 'x' }] }],
    runsHistory: [
      { distanceKm: 5, timestamp: new Date(2026, 11, 8, 7).getTime() },
      { distanceKm: 9, timestamp: new Date(2026, 11, 6, 7).getTime() }
    ],
    weeklyGoalKm: 20,
    waterConsumedMl: 1250.4,
    waterTargetMl: 2800,
    streakDays: 4,
    streakSecured: true,
    minutesOf
  });
  assert.equal(snap.dayKey, '2026-12-09');
  assert.equal(snap.weekStart, '2026-12-07');
  assert.equal(snap.waterDayKey, '2026-12-09');
  assert.deepEqual(snap.run, { weekKm: 5, goalKm: 20, runs: 1 });
  assert.deepEqual(snap.water, { consumedMl: 1250, targetMl: 2800 });
  assert.deepEqual(snap.streak, { days: 4, secured: true });
  assert.equal(snap.week[0].minutes, 8);
});

test('widgetLabels deixa o marcador {km} para o widget substituir', () => {
  assert.match(widgetLabels().kmLeft, /\{km\}/);
});

test('widgetTargetForLink só aceita links abfitness:// e destinos conhecidos', () => {
  assert.deepEqual(widgetTargetForLink('abfitness://open?tab=running'), { tab: 'running', anchor: null });
  assert.deepEqual(widgetTargetForLink('abfitness://open?tab=dashboard&focus=reminders'), { tab: 'dashboard', anchor: 'daily-reminders' });
  assert.deepEqual(widgetTargetForLink('abfitness://open?tab=admin&focus=x'), { tab: 'dashboard', anchor: null });
  assert.equal(widgetTargetForLink('https://www.abfitness.app/?tab=running'), null);
  assert.equal(widgetTargetForLink('lixo'), null);
});

test('sem PRO o resumo não leva os textos dos lembretes', () => {
  const reminders = [{ id: 'a', text: 'Tomar creatina', hour: 8, minute: 0, days: [0, 1, 2, 3, 4, 5, 6] }];
  const free = buildWidgetSnapshot({ reminders, remindersDoneIds: ['a'], isPro: false });
  assert.deepEqual(free.reminders, []);
  assert.deepEqual(free.remindersDone.ids, []);
  const pro = buildWidgetSnapshot({ reminders, remindersDoneIds: ['a'], isPro: true });
  assert.equal(pro.reminders[0].text, 'Tomar creatina');
  assert.deepEqual(pro.remindersDone.ids, ['a']);
});
