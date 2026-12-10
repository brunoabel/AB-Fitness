/**
 * Questionário padrão da anamnese do Trainer Hub.
 * Texto em registo formal de 3.ª pessoa ("Sente dor..."), válido em PT-BR e PT-PT sem variantes.
 * O bloco de prontidão segue as 7 perguntas clássicas do PAR-Q (formulação própria, não a versão oficial):
 * um "sim" em qualquer uma recomenda liberação médica antes de aumentar a intensidade.
 */
import { localized } from '../i18n/tr.js';

export const PARQ_QUESTIONS = localized('system:anamnesis', [
  { id: 'parq_coracao', text: 'Algum médico já disse que tem um problema de coração e que só deve fazer atividade física com recomendação médica?' },
  { id: 'parq_dor_esforco', text: 'Sente dor no peito quando faz atividade física?' },
  { id: 'parq_dor_repouso', text: 'No último mês, sentiu dor no peito sem estar a fazer atividade física?' },
  { id: 'parq_tontura', text: 'Perde o equilíbrio por tonturas ou já perdeu a consciência?' },
  { id: 'parq_articular', text: 'Tem algum problema ósseo ou articular que possa piorar com atividade física?' },
  { id: 'parq_medicacao', text: 'Toma medicação para a pressão arterial ou para o coração?' },
  { id: 'parq_outra', text: 'Conhece alguma outra razão para não fazer atividade física?' }
], ['text']);

export const HISTORY_QUESTIONS = localized('system:anamnesis', [
  { id: 'objetivo', text: 'Qual é o principal objetivo com o treino?', type: 'text' },
  { id: 'lesoes', text: 'Lesões ou cirurgias (onde e quando)', type: 'text' },
  { id: 'condicoes', text: 'Condições de saúde (diabetes, hipertensão, asma, outras)', type: 'text' },
  { id: 'medicacao', text: 'Medicação de uso contínuo', type: 'text' },
  { id: 'experiencia', text: 'Há quanto tempo treina e com que frequência?', type: 'text' },
  { id: 'sono_horas', text: 'Horas de sono por noite (média)', type: 'number', min: 0, max: 14 },
  { id: 'stress', text: 'Nível de stress no dia a dia (1 = baixo, 5 = alto)', type: 'scale', min: 1, max: 5 },
  { id: 'fumador', text: 'É fumador?', type: 'yesno' },
  { id: 'observacoes', text: 'Mais alguma coisa que o treinador deva saber?', type: 'text' }
], ['text']);

export const MAX_TEXT_ANSWER = 500;
export const MAX_EXTRA_QUESTIONS = 10;

/** Algum "sim" no PAR-Q: recomenda liberação médica. */
export function parqNeedsClearance(answers = {}) {
  return PARQ_QUESTIONS.some((q) => answers?.[q.id] === true);
}

/** Valida e normaliza as respostas antes de enviar (PAR-Q completo é obrigatório). */
export function normalizeAnamnesisAnswers(raw = {}, extraQuestions = []) {
  const out = {};
  const missing = [];
  for (const q of PARQ_QUESTIONS) {
    if (raw[q.id] === true || raw[q.id] === false) out[q.id] = raw[q.id];
    else missing.push(q.id);
  }
  for (const q of HISTORY_QUESTIONS) {
    const v = raw[q.id];
    if (q.type === 'yesno') {
      if (v === true || v === false) out[q.id] = v;
    } else if (q.type === 'number' || q.type === 'scale') {
      const n = Number(String(v ?? '').replace(',', '.'));
      if (v !== '' && v != null && Number.isFinite(n) && n >= q.min && n <= q.max) out[q.id] = n;
    } else if (typeof v === 'string' && v.trim()) {
      out[q.id] = v.trim().slice(0, MAX_TEXT_ANSWER);
    }
  }
  const extras = (Array.isArray(extraQuestions) ? extraQuestions : []).slice(0, MAX_EXTRA_QUESTIONS);
  const extraAnswers = extras
    .map((question, i) => ({ question: String(question).slice(0, 200), answer: String(raw[`extra_${i}`] ?? '').trim().slice(0, MAX_TEXT_ANSWER) }))
    .filter((e) => e.answer);
  if (extraAnswers.length) out.extras = extraAnswers;
  return { answers: out, missing };
}

/** Limpa a lista de perguntas extra do PT (máx. 10, sem vazias nem repetidas). */
export function sanitizeExtraQuestions(list = []) {
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const q = String(raw ?? '').trim().slice(0, 200);
    const key = q.toLowerCase();
    if (!q || seen.has(key)) continue;
    seen.add(key);
    out.push(q);
    if (out.length >= MAX_EXTRA_QUESTIONS) break;
  }
  return out;
}
