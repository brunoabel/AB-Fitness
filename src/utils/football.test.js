import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  mdLabel, legBlockedDays, matchDayOf, matchDayIdOf, footballLoadAU, sessionRpeLoad,
  addFootballSession, getFootballSessions, removeFootballSession, mergeFootballSessions, footballSessionDates
} from './football.js';
import { computeWorkloadACWR } from './workloadAcwr.js';
import { computeStreak } from './streak.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

describe('Modo Futebol', () => {
  const footballer = { hasSport: true, sports: ['futebol_futsal'], footballMatchDay: 6 }; // domingo (índice do onboarding)

  it('etiquetas MD à volta do jogo', () => {
    assert.equal(matchDayOf(footballer), 6);
    assert.equal(matchDayIdOf(footballer), 0); // domingo no plano semanal
    assert.equal(mdLabel(0, 0), 'MD');
    assert.equal(mdLabel(1, 0), 'MD+1');
    assert.equal(mdLabel(6, 0), 'MD-1');
    assert.equal(mdLabel(3, 0), 'MD+3');
    assert.equal(mdLabel(4, 0), 'MD-3');
    assert.equal(matchDayOf({ hasSport: true, sports: ['corrida'], footballMatchDay: 6 }), null);
  });

  it('pernas pesadas fora da véspera, do jogo e do dia seguinte', () => {
    assert.deepEqual(legBlockedDays(6).sort(), [0, 5, 6]);
    assert.deepEqual(legBlockedDays(null), []);
  });

  it('carga sRPE: jogo de 90 min a RPE 8', () => {
    assert.equal(sessionRpeLoad({ minutes: 90, rpe: 8 }), 720);
    assert.equal(footballLoadAU({ minutes: 90, rpe: 8 }), 324);
  });

  it('regista, junta da nuvem e remove sessões', () => {
    const store = memory();
    const s = addFootballSession({ kind: 'match', minutes: 70, rpe: 8, date: '2026-11-29' }, store);
    assert.equal(getFootballSessions(store).length, 1);
    mergeFootballSessions([{ id: s.id, date: '2026-11-29', kind: 'match', minutes: 70, rpe: 8 }, { id: 'x', date: '2026-11-27', kind: 'team_training', minutes: 75, rpe: 6 }], store);
    assert.equal(getFootballSessions(store).length, 2);
    assert.deepEqual(footballSessionDates(store).sort(), ['2026-11-27', '2026-11-29']);
    removeFootballSession('x', store);
    assert.equal(getFootballSessions(store).length, 1);
  });

  it('treinos de equipa entram no ACWR e na sequência', () => {
    const now = new Date(2026, 10, 30, 12).getTime();
    const day = (n) => new Date(now - n * 86400000).toISOString().slice(0, 10);
    const football = [0, 2, 4, 9, 11, 13, 16, 18, 20, 23, 25, 27].map((n, i) => ({ id: String(i), date: day(n), minutes: 75, rpe: 6 }));
    const acwr = computeWorkloadACWR({ football, now });
    assert.equal(acwr.ready, true);
    assert.ok(acwr.acuteLoad > 0);
    const streak = computeStreak([], [], [], new Date(now), { shieldedDays: [], footballDates: [day(0), day(1)] });
    assert.equal(streak, 2);
  });
});
