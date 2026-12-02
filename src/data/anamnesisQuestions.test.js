import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PARQ_QUESTIONS,
  normalizeAnamnesisAnswers,
  parqNeedsClearance,
  sanitizeExtraQuestions
} from './anamnesisQuestions.js';
import { cleanMeasurements } from '../services/assessmentService.js';

const allNo = Object.fromEntries(PARQ_QUESTIONS.map((q) => [q.id, false]));

test('PAR-Q incompleto é recusado e lista o que falta', () => {
  const { missing } = normalizeAnamnesisAnswers({ parq_coracao: false });
  assert.equal(missing.length, PARQ_QUESTIONS.length - 1);
});

test('normaliza respostas: texto aparado, números no intervalo, extras do PT', () => {
  const { answers, missing } = normalizeAnamnesisAnswers(
    { ...allNo, objetivo: '  Hipertrofia  ', sono_horas: '7,5', stress: 9, fumador: false, extra_0: 'Sim, 2x', extra_1: '' },
    ['Treina em jejum?', 'Faz cardio?']
  );
  assert.deepEqual(missing, []);
  assert.equal(answers.objetivo, 'Hipertrofia');
  assert.equal(answers.sono_horas, 7.5);
  assert.equal(answers.stress, undefined); // fora de 1-5
  assert.equal(answers.fumador, false);
  assert.deepEqual(answers.extras, [{ question: 'Treina em jejum?', answer: 'Sim, 2x' }]);
});

test('um sim no PAR-Q pede liberação médica', () => {
  assert.equal(parqNeedsClearance(allNo), false);
  assert.equal(parqNeedsClearance({ ...allNo, parq_tontura: true }), true);
});

test('perguntas extra: sem vazias, sem repetidas, máximo 10', () => {
  const many = Array.from({ length: 14 }, (_, i) => `Pergunta ${i}`);
  assert.equal(sanitizeExtraQuestions(many).length, 10);
  assert.deepEqual(sanitizeExtraQuestions([' A ', 'a', '', null, 'B']), ['A', 'B']);
});

test('medidas: aceita vírgula, ignora zero, negativos e absurdos', () => {
  assert.deepEqual(cleanMeasurements({ triceps: '12,5', coxa: 0, peitoral: -3, abdominal: 'x', subescapular: 500 }, 80), { triceps: 12.5 });
});
