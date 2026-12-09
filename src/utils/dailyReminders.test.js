import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeReminder,
  saveReminder,
  getReminders,
  deleteReminder,
  remindersForDay,
  getDoneToday,
  setReminderDone,
  buildReminderNotifications,
  MAX_REMINDERS,
  MAX_REMINDER_TEXT,
  REMINDER_NOTIFICATION_ID_BASE
} from './dailyReminders.js';

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

test('normalizeReminder limpa texto, hora e dias', () => {
  assert.equal(normalizeReminder({ text: '   ' }), null);
  const r = normalizeReminder({ id: 'x', text: '  Tomar   creatina ', hour: 30, minute: -5, days: [9, 1, 1, 3] });
  assert.deepEqual(r, { id: 'x', text: 'Tomar creatina', hour: 23, minute: 0, days: [1, 3] });
  assert.equal(normalizeReminder({ text: 'a'.repeat(80) }).text.length, MAX_REMINDER_TEXT);
  assert.deepEqual(normalizeReminder({ text: 'x', days: [] }).days, [0, 1, 2, 3, 4, 5, 6]);
});

test('guardar, editar, apagar e limite de lembretes', () => {
  const storage = memoryStorage();
  saveReminder({ id: 'a', text: 'Creatina', hour: 8 }, { storage });
  saveReminder({ id: 'a', text: 'Creatina 5 g', hour: 9 }, { storage });
  assert.deepEqual(getReminders({ storage }).map((r) => [r.text, r.hour]), [['Creatina 5 g', 9]]);
  for (let i = 0; i < 10; i++) saveReminder({ id: `r${i}`, text: `R${i}` }, { storage });
  assert.equal(getReminders({ storage }).length, MAX_REMINDERS);
  deleteReminder('a', { storage });
  assert.equal(getReminders({ storage }).some((r) => r.id === 'a'), false);
});

test('remindersForDay filtra pelo dia da semana e ordena pela hora', () => {
  const list = [
    normalizeReminder({ id: 'tarde', text: 'Alongar', hour: 21, days: [3] }),
    normalizeReminder({ id: 'manha', text: 'Creatina', hour: 8 }),
    normalizeReminder({ id: 'seg', text: 'Pesar', hour: 7, days: [1] })
  ];
  const quarta = new Date(2026, 11, 9, 12);
  assert.deepEqual(remindersForDay(list, quarta).map((r) => r.id), ['manha', 'tarde']);
});

test('feito de hoje alterna e não passa para o dia seguinte', () => {
  const storage = memoryStorage();
  const hoje = new Date(2026, 11, 9, 10);
  assert.deepEqual(setReminderDone('a', undefined, { now: hoje, storage }).ids, ['a']);
  assert.deepEqual(setReminderDone('a', true, { now: hoje, storage }).ids, ['a']);
  assert.deepEqual(setReminderDone('a', undefined, { now: hoje, storage }).ids, []);
  setReminderDone('b', true, { now: hoje, storage });
  assert.deepEqual(getDoneToday({ now: new Date(2026, 11, 10, 8), storage }).ids, []);
});

test('notificações: uma diária para todos os dias, uma por dia da semana nos outros', () => {
  const list = [
    normalizeReminder({ id: 'a', text: 'Creatina', hour: 8, minute: 15 }),
    normalizeReminder({ id: 'b', text: 'Pesar', hour: 7, days: [0, 1] })
  ];
  const plan = buildReminderNotifications(list, { body: 'corpo' });
  assert.deepEqual(plan.map((n) => [n.id, n.title, n.schedule.on]), [
    [REMINDER_NOTIFICATION_ID_BASE, 'Creatina', { hour: 8, minute: 15 }],
    [REMINDER_NOTIFICATION_ID_BASE + 11, 'Pesar', { weekday: 1, hour: 7, minute: 0 }],
    [REMINDER_NOTIFICATION_ID_BASE + 12, 'Pesar', { weekday: 2, hour: 7, minute: 0 }]
  ]);
  assert.equal(plan[0].body, 'corpo');
});
