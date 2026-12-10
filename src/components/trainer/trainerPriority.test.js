import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { comparePriority, getAthletePriority, needsTrainer } from './trainerAnalytics.js';

const NOW = new Date(2026, 11, 10, 18, 0, 0);
const daysAgo = (n) => new Date(2026, 11, 10 - n, 9, 0, 0).toISOString();
const inDays = (n) => new Date(2026, 11, 10 + n, 23, 59, 0).toISOString();
const base = { last_session_at: daysAgo(0), workouts_7d: 3 };
const check = (patch) => getAthletePriority({ ...base, ...patch }, NOW);

describe('getAthletePriority', () => {
  it('urgent: dor reportada ou esforço 9,5 ou mais', () => {
    assert.deepEqual(check({ last_pain_flag: true, last_session_at: daysAgo(19) }), { level: 'urgent', reason: 'Reportou dor há 19 d', tone: 'danger', kind: 'pain' });
    assert.equal(check({ last_actual_rpe: 9.5 }).level, 'urgent');
    assert.equal(check({ last_actual_rpe: 9 }).level, 'ok');
  });

  it('attention: treino expirado, mensalidade em atraso ou 7 treinos em 7 dias', () => {
    assert.equal(check({ nearest_program_expires_at: daysAgo(1) }).reason, 'O treino prescrito expirou');
    assert.equal(check({ monthly_fee_cents: 5000, next_due_date: '2026-12-01' }).reason, 'Mensalidade em atraso');
    assert.equal(check({ workouts_7d: 7 }).reason, '7 treinos em 7 dias');
    for (const p of [{ nearest_program_expires_at: daysAgo(1) }, { workouts_7d: 8 }]) assert.equal(check(p).level, 'attention');
  });

  it('quiet: sem treinar há 4 dias ou mais, treino a expirar ou mensalidade a vencer', () => {
    assert.deepEqual(check({ last_session_at: daysAgo(4) }), { level: 'quiet', reason: 'Sem treinar há 4 d', tone: 'muted', kind: 'inactive' });
    assert.equal(check({ last_session_at: daysAgo(3) }).level, 'ok');
    assert.equal(check({ last_session_at: null }).level, 'quiet');
    assert.equal(check({ nearest_program_expires_at: inDays(3) }).reason, 'O treino prescrito expira em 3 d');
    assert.equal(check({ monthly_fee_cents: 5000, next_due_date: '2026-12-11' }).reason, 'Mensalidade vence amanhã');
  });

  it('ok: o resto, com o último treino', () => {
    assert.deepEqual(check({}), { level: 'ok', reason: 'Treinou hoje', tone: 'ok', kind: 'ok' });
    assert.equal(check({ last_session_at: daysAgo(1) }).reason, 'Treinou ontem');
  });

  it('a dor ganha a tudo o resto e só urgent e attention pedem o PT', () => {
    assert.equal(check({ last_pain_flag: true, next_due_date: '2026-12-01', workouts_7d: 9 }).level, 'urgent');
    assert.deepEqual(['urgent', 'attention', 'quiet', 'ok'].map((level) => needsTrainer({ level })), [true, true, false, false]);
  });

  it('comparePriority ordena por nível e depois por quem não treina há mais tempo', () => {
    const list = [
      { id: 'ok', ...base },
      { id: 'quiet5', ...base, last_session_at: daysAgo(5) },
      { id: 'quiet20', ...base, last_session_at: daysAgo(20) },
      { id: 'dor', ...base, last_pain_flag: true },
      { id: 'excesso', ...base, workouts_7d: 7 }
    ];
    assert.deepEqual(list.sort((a, b) => comparePriority(a, b, NOW)).map((a) => a.id), ['dor', 'excesso', 'quiet20', 'quiet5', 'ok']);
  });
});
