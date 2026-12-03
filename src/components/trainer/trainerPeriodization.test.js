import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLOCK_PHASES,
  sanitizeVideoUrl,
  normalizeBlockInput,
  formatBlockBadge,
  computeNextBlockStep,
  customExerciseToCatalogEntry,
} from './trainerPeriodization.js';

test('BLOCK_PHASES contem as 4 fases esperadas', () => {
  assert.deepEqual(
    BLOCK_PHASES.map((p) => p.id),
    ['base', 'carga', 'pico', 'deload'],
  );
});

test('sanitizeVideoUrl aceita apenas http/https validos ate 500 chars', () => {
  assert.equal(sanitizeVideoUrl('https://youtube.com/watch?v=abc'), 'https://youtube.com/watch?v=abc');
  assert.equal(sanitizeVideoUrl('  http://cdn.exemplo.com/vid.mp4  '), 'http://cdn.exemplo.com/vid.mp4');
  assert.equal(sanitizeVideoUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeVideoUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeVideoUrl('ftp://files.exemplo.com/vid.mp4'), null);
  assert.equal(sanitizeVideoUrl('nao-e-url'), null);
  assert.equal(sanitizeVideoUrl(''), null);
  assert.equal(sanitizeVideoUrl(null), null);
  assert.equal(sanitizeVideoUrl(`https://exemplo.com/${'a'.repeat(500)}`), null);
});

test('normalizeBlockInput devolve nulos para treino avulso sem bloco', () => {
  assert.deepEqual(normalizeBlockInput({}), {
    block_name: null,
    block_week: null,
    block_total_weeks: null,
    block_phase: null,
  });
});

test('normalizeBlockInput aplica limites 1..16 e ajusta week <= totalWeeks', () => {
  assert.deepEqual(
    normalizeBlockInput({
      blockName: '  Hipertrofia Q1  ',
      blockWeek: 10,
      blockTotalWeeks: 6,
      blockPhase: 'pico',
    }),
    {
      block_name: 'Hipertrofia Q1',
      block_week: 6,
      block_total_weeks: 6,
      block_phase: 'pico',
    },
  );
});

test('formatBlockBadge monta resumo limpo com ponto medio', () => {
  assert.equal(
    formatBlockBadge({
      block_name: 'Forca Q2',
      block_week: 2,
      block_total_weeks: 4,
      block_phase: 'carga',
    }),
    'Forca Q2 · Sem 2/4 · Carga',
  );
  assert.equal(formatBlockBadge({ block_name: 'Base Geral' }), 'Base Geral');
  assert.equal(formatBlockBadge({}), null);
});

test('computeNextBlockStep avanca semana/fase e reinicia ciclo no fim do bloco', () => {
  assert.deepEqual(
    computeNextBlockStep({
      block_name: 'Bloco A',
      block_week: 1,
      block_total_weeks: 4,
      block_phase: 'base',
    }),
    {
      blockName: 'Bloco A',
      blockWeek: 2,
      blockTotalWeeks: 4,
      blockPhase: 'carga',
    },
  );

  assert.deepEqual(
    computeNextBlockStep({
      block_name: 'Bloco A',
      block_week: 3,
      block_total_weeks: 4,
      block_phase: 'pico',
    }),
    {
      blockName: 'Bloco A',
      blockWeek: 4,
      blockTotalWeeks: 4,
      blockPhase: 'deload',
    },
  );

  assert.deepEqual(
    computeNextBlockStep({
      block_name: 'Bloco A',
      block_week: 4,
      block_total_weeks: 4,
      block_phase: 'deload',
    }),
    {
      blockName: 'Bloco A',
      blockWeek: 1,
      blockTotalWeeks: 4,
      blockPhase: 'base',
    },
  );
});

test('customExerciseToCatalogEntry mapeia exercicio proprio com URL segura', () => {
  const mapped = customExerciseToCatalogEntry({
    id: 'ex-123',
    name: 'Agachamento Zercher',
    muscle_group: 'Quadríceps',
    equipment: 'barbell',
    video_url: 'https://vimeo.com/12345',
    cues: 'Cotovelos altos e tronco firme',
  });

  assert.deepEqual(mapped, {
    id: 'custom-ex-123',
    custom_id: 'ex-123',
    is_custom: true,
    name: 'Agachamento Zercher',
    primary_muscle: 'Quadríceps',
    secondary_muscles: [],
    environment: 'all',
    equipment: 'barbell',
    video_url: 'https://vimeo.com/12345',
    video_source: 'custom',
    form_cues: ['Cotovelos altos e tronco firme'],
  });

  const unsafe = customExerciseToCatalogEntry({
    id: 'ex-999',
    name: 'Teste XSS',
    video_url: 'javascript:alert(1)',
  });
  assert.equal(unsafe.video_url, null);
});
