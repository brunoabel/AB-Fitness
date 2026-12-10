import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { groupRoster, trainedToday } from './rosterView.js';
import { formatVolumes, painReportOf } from './trainerAnalytics.js';

const NOW = new Date(2026, 11, 10, 18, 0, 0);
const daysAgo = (n) => new Date(2026, 11, 10 - n, 9, 0, 0).toISOString();
const ROSTER = [
  { full_name: 'João Pião', last_session_at: daysAgo(0), workouts_7d: 3, tags: ['online'] },
  { full_name: 'Ana', last_session_at: daysAgo(19), workouts_7d: 0, last_pain_flag: true, tags: [] },
  { full_name: 'Zé', last_session_at: daysAgo(6), workouts_7d: 1 },
  { full_name: 'Bia', last_session_at: daysAgo(1), workouts_7d: 5, tags: ['online'] }
];
const view = (options) => groupRoster(ROSTER, options, NOW).map((g) => [g.id, g.rows.map((r) => r.ath.full_name)]);

describe('groupRoster', () => {
  it('por prioridade: quem precisa do PT vem primeiro e os grupos vazios não aparecem', () => {
    const groups = view();
    assert.deepEqual(groups.map(([id]) => id), ['needs', 'quiet', 'ok']);
    assert.deepEqual(groups[0][1], ['Ana']);
    assert.deepEqual(groups[1][1], ['Zé']);
    assert.deepEqual(groups[2][1].sort(), ['Bia', 'João Pião']);
    assert.deepEqual(groupRoster([], {}, NOW), []);
  });

  it('a pesquisa ignora acentos, maiúsculas e espaços à volta', () => {
    assert.deepEqual(view({ search: ' joao PIAO ' }), [['ok', ['João Pião']]]);
    assert.deepEqual(view({ search: 'ninguém' }), []);
  });

  it('filtra por etiqueta e por quem treinou hoje', () => {
    assert.deepEqual(view({ filter: 'tag:online', sort: 'name' }), [['all', ['Bia', 'João Pião']]]);
    assert.deepEqual(view({ filter: 'today' }), [['ok', ['João Pião']]]);
  });

  it('as outras ordenações devolvem uma lista única, sem mexer na original', () => {
    assert.deepEqual(view({ sort: 'name' }), [['all', ['Ana', 'Bia', 'João Pião', 'Zé']]]);
    assert.deepEqual(view({ sort: 'recent' })[0][1], ['João Pião', 'Bia', 'Zé', 'Ana']);
    assert.deepEqual(view({ sort: 'adherence' })[0][1], ['Bia', 'João Pião', 'Zé', 'Ana']);
    assert.equal(ROSTER[0].full_name, 'João Pião');
  });
});

it('trainedToday conta o dia do calendário e não 24 horas', () => {
  assert.equal(trainedToday({ last_session_at: daysAgo(0) }, NOW), true);
  assert.equal(trainedToday({ last_session_at: new Date(2026, 11, 9, 23, 0).toISOString() }, NOW), false);
  assert.equal(trainedToday({}, NOW), false);
});

it('formatVolumes usa a mesma unidade em toda a série', () => {
  assert.deepEqual(formatVolumes([0, 800, 12400]), ['0 t', '0,8 t', '12,4 t']);
  assert.deepEqual(formatVolumes([0, 640]), ['0 kg', '640 kg']);
});

it('painReportOf só fala de dor se o último treino a trouxe e aceita dor sem frase', () => {
  const feedback = [{ pain_flag: true, athlete_feedback: ' Picada no ombro. ' }];
  assert.equal(painReportOf({ last_pain_flag: false }, feedback), null);
  assert.deepEqual(painReportOf({ last_pain_flag: true }, feedback), { text: 'Picada no ombro.' });
  assert.deepEqual(painReportOf({ last_pain_flag: true }, undefined), { text: '' });
});
