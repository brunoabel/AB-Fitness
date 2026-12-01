import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractFirstName,
  buildHydrationReminderBody,
  buildHydrationNotificationsPlan,
  HYDRATION_TOMORROW_NOTIFICATION_ID
} from './hydrationNotifications.js';

describe('hydrationNotifications', () => {
  it('extrai o primeiro nome válido e ignora e-mails ou convidado', () => {
    assert.equal(extractFirstName('Bruno Araújo'), 'Bruno');
    assert.equal(extractFirstName('  Maria '), 'Maria');
    assert.equal(extractFirstName('bruno@teste.pt'), '');
    assert.equal(extractFirstName('Atleta Convidado'), '');
    assert.equal(extractFirstName(null), '');
  });

  it('gera textos em pt-PT sem travessões conforme o que falta e a presença de nome', () => {
    const withName = buildHydrationReminderBody({
      firstName: 'Bruno',
      remainingMl: 750,
      targetMl: 2800
    });
    assert.equal(withName, 'Bruno, faltam 750 ml para a tua meta de 2,80 L. Um copo agora e ficas quase lá.');
    assert.equal(withName.includes('—'), false);

    const lowWithName = buildHydrationReminderBody({
      firstName: 'Bruno',
      remainingMl: 250,
      targetMl: 2800
    });
    assert.equal(lowWithName, 'Bruno, só mais um copo para fechares a meta de hoje.');

    const lowWithoutName = buildHydrationReminderBody({
      firstName: '',
      remainingMl: 200,
      targetMl: 2500
    });
    assert.equal(lowWithoutName, 'Só mais um copo para fechares a meta de hoje.');
  });

  it('agenda apenas horários futuros de hoje e a primeira notificação de amanhã', () => {
    const now = new Date(2026, 11, 1, 13, 0, 0, 0); // 13:00
    const prefs = { enabled: true, startHour: 8, endHour: 21, intervalMinutes: 120 };
    const plan = buildHydrationNotificationsPlan({
      prefs,
      consumedMl: 2050,
      targetMl: 2800,
      fullName: 'Bruno Silva',
      now
    });

    // Slots futuros hoje às 14:00, 16:00, 18:00, 20:00 + amanhã às 08:00
    assert.equal(plan.length, 5);
    assert.deepEqual(
      plan.slice(0, 4).map((n) => n.at.getHours()),
      [14, 16, 18, 20]
    );
    assert.ok(plan[0].body.startsWith('Bruno, faltam 750 ml'));

    const tomorrow = plan[4];
    assert.equal(tomorrow.id, HYDRATION_TOMORROW_NOTIFICATION_ID);
    assert.equal(tomorrow.at.getDate(), 2);
    assert.equal(tomorrow.at.getHours(), 8);
    assert.ok(tomorrow.body.includes('2,80 L'));
  });

  it('quando a meta de hoje está cumprida, cancela o resto de hoje e mantém apenas amanhã', () => {
    const now = new Date(2026, 11, 1, 13, 0, 0, 0);
    const prefs = { enabled: true, startHour: 8, endHour: 21, intervalMinutes: 120 };
    const plan = buildHydrationNotificationsPlan({
      prefs,
      consumedMl: 2800,
      targetMl: 2800,
      fullName: '',
      now
    });
    assert.equal(plan.length, 1);
    assert.equal(plan[0].id, HYDRATION_TOMORROW_NOTIFICATION_ID);
  });
});
