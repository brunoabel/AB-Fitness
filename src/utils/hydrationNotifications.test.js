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

  it('gera textos em pt-PT adaptados ao consumo real e sem travessões', () => {
    const zeroConsumed = buildHydrationReminderBody({
      firstName: 'Bruno',
      consumedMl: 0,
      remainingMl: 2800,
      targetMl: 2800
    });
    assert.equal(zeroConsumed.startsWith('Bruno, ainda não registaste água hoje'), true);
    assert.equal(zeroConsumed.includes('2,80 L'), true);
    assert.equal(zeroConsumed.includes('quase lá'), false);

    const earlyConsumed = buildHydrationReminderBody({
      firstName: 'Bruno',
      consumedMl: 500,
      remainingMl: 2300,
      targetMl: 2800
    });
    assert.equal(earlyConsumed.includes('500 ml'), true);
    assert.equal(earlyConsumed.includes('2,80 L'), true);
    assert.equal(earlyConsumed.includes('quase lá'), false);

    const midConsumed = buildHydrationReminderBody({
      firstName: 'Bruno',
      consumedMl: 1500,
      remainingMl: 1300,
      targetMl: 2800
    });
    assert.equal(midConsumed.includes('1,50 L'), true);
    assert.equal(midConsumed.includes('1,30 L'), true);

    const lateConsumed = buildHydrationReminderBody({
      firstName: 'Bruno',
      consumedMl: 2250,
      remainingMl: 550,
      targetMl: 2800
    });
    assert.equal(lateConsumed.includes('550 ml'), true);
    assert.equal(lateConsumed.includes('2,80 L'), true);

    const lowWithName = buildHydrationReminderBody({
      firstName: 'Bruno',
      consumedMl: 2550,
      remainingMl: 250,
      targetMl: 2800
    });
    assert.equal(lowWithName, 'Bruno, só mais um copo (250 ml) para fechares a meta de hoje.');

    const lowWithoutName = buildHydrationReminderBody({
      firstName: '',
      consumedMl: 2300,
      remainingMl: 200,
      targetMl: 2500
    });
    assert.equal(lowWithoutName, 'Só mais um copo (200 ml) para fechares a meta de hoje.');

    const tomorrowMsg = buildHydrationReminderBody({
      firstName: 'Bruno',
      consumedMl: 0,
      remainingMl: 2800,
      targetMl: 2800,
      isTomorrow: true
    });
    assert.equal(tomorrowMsg, 'Bruno, bom dia. Nova meta de 2,80 L hoje, começa com um copo de água.');
    assert.equal(tomorrowMsg.includes('quase lá'), false);

    for (const msg of [zeroConsumed, earlyConsumed, midConsumed, lateConsumed, lowWithName, lowWithoutName, tomorrowMsg]) {
      assert.equal(msg.includes('—'), false);
    }
  });

  it('agenda apenas horários futuros de hoje com variação entre slots e manhã seguinte', () => {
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
    assert.notEqual(plan[0].body, plan[1].body);
    assert.ok(plan[0].body.startsWith('Bruno, '));
    assert.ok(plan[0].body.includes('750 ml'));

    const tomorrow = plan[4];
    assert.equal(tomorrow.id, HYDRATION_TOMORROW_NOTIFICATION_ID);
    assert.equal(tomorrow.at.getDate(), 2);
    assert.equal(tomorrow.at.getHours(), 8);
    assert.ok(tomorrow.body.includes('Nova meta de 2,80 L'));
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
