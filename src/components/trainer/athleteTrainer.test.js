import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isOverdueCharge, lastDoneByProgram, pickTrainerWorkoutForToday, replyKey, trainerPending } from './athleteTrainer.js';
import { mergeAssignedProgramsIntoSchedule } from '../../services/trainerService.js';

const NOW = new Date(2026, 11, 10, 18, 0, 0); // quinta-feira
const at = (day) => new Date(2026, 11, day, 9, 0, 0).toISOString();
const loose = { id: 'a', title: 'Tronco', status: 'active', scheduled_days: [], structure_json: [] };
const older = { ...loose, id: 'b', title: 'Pernas' };
const fixed = { ...loose, id: 'c', title: 'Marcado', scheduled_days: [4] };

describe('treino de hoje do PT', () => {
  it('um treino sem dias é o de hoje até ser feito uma vez', () => {
    assert.equal(pickTrainerWorkoutForToday([loose, older], { now: NOW }).id, 'a');
    assert.equal(pickTrainerWorkoutForToday([loose, older], { now: NOW, doneOn: { a: '2026-12-08' } }).id, 'b');
    assert.equal(pickTrainerWorkoutForToday([loose], { now: NOW, doneOn: { a: '2026-12-08' } }), null);
    assert.equal(pickTrainerWorkoutForToday([{ ...loose, status: 'archived' }, fixed], { now: NOW }), null);
  });

  it('um treino expirado não ocupa o dia de hoje', () => {
    assert.equal(pickTrainerWorkoutForToday([{ ...loose, expires_at: at(9) }], { now: NOW }), null);
    assert.equal(pickTrainerWorkoutForToday([{ ...loose, expires_at: at(9) }, { ...older, expires_at: at(20) }], { now: NOW }).id, 'b');
  });

  it('depois de o acabar hoje, o cartão não troca de treino nem passa ao seguinte', () => {
    assert.equal(pickTrainerWorkoutForToday([loose, older], { now: NOW, todayDone: true, doneOn: { a: '2026-12-10' } }).id, 'a');
    assert.equal(pickTrainerWorkoutForToday([loose, older], { now: NOW, todayDone: true }), null);
  });

  it('o treino marcado para hoje ganha ao treino sem dias e o resto da semana não muda', () => {
    const week = [3, 4, 5].map((dayId) => ({ dayId, title: `Plano ${dayId}`, isRestDay: dayId === 4, exercises: [] }));
    const titles = (programs) => mergeAssignedProgramsIntoSchedule(week, programs, 'PT', { today: { dayId: 4, program: loose } }).schedule.map((d) => d.title);
    assert.deepEqual(titles([loose]), ['Plano 3', 'Tronco', 'Plano 5']);
    assert.deepEqual(titles([loose, fixed]), ['Plano 3', 'Marcado', 'Plano 5']);
  });

  it('junta o histórico do aparelho e o da nuvem pelo dia mais recente', () => {
    const history = [{ assignedProgramId: 'a', completedAt: at(8) }, { completedAt: at(9) }];
    const sessions = [{ assigned_program_id: 'a', completed_at: at(10) }, { assigned_program_id: 'b', completed_at: at(2) }];
    assert.deepEqual(lastDoneByProgram(history, sessions), { a: '2026-12-10', b: '2026-12-02' });
  });
});

describe('trainerPending', () => {
  const reply = { id: 's1', coach_reply: 'Boa.', coach_replied_at: at(9) };
  const late = { status: 'pending', due_date: '2026-12-07' };

  it('mostra uma só coisa, pela ordem pagamento, questionário, mensagem e resposta', () => {
    const all = { charges: [late], form: {}, unread: 2, reply };
    assert.equal(trainerPending(all, NOW), 'payment');
    assert.equal(trainerPending({ ...all, charges: [] }, NOW), 'form');
    assert.equal(trainerPending({ unread: 2, reply }, NOW), 'message');
    assert.equal(trainerPending({ reply }, NOW), 'reply');
    assert.equal(trainerPending({}, NOW), null);
  });

  it('a resposta deixa de contar depois de vista ou passadas duas semanas', () => {
    assert.equal(trainerPending({ reply, seenReply: replyKey(reply) }, NOW), null);
    assert.equal(trainerPending({ reply: { ...reply, coach_replied_at: new Date(2026, 10, 20).toISOString() } }, NOW), null);
  });

  it('só está em atraso o que passou do dia e ainda não foi dado como pago', () => {
    assert.equal(isOverdueCharge(late, NOW), true);
    assert.equal(isOverdueCharge({ ...late, due_date: '2026-12-10' }, NOW), false);
    assert.equal(isOverdueCharge({ ...late, status: 'reported' }, NOW), false);
  });
});
