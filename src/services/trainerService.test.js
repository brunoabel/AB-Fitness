import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canUseTrainerHub,
  assignedProgramToWorkout,
  classifyPostWorkoutCheckinResult,
  computeRosterAdherence,
  isMissingColumnError,
  mergeAssignedProgramsIntoSchedule
} from './trainerService.js';
import { EXERCISE_CATALOG } from '../data/exerciseMedia.js';
import {
  STARTER_TEMPLATES,
  filterExerciseCatalog,
  moveExerciseRow
} from '../components/trainer/trainerBuilderHelpers.js';
import {
  estimateE1rm,
  formatFitnessLabels,
  groupSessionLogsForReview,
  computeFourWeekVolumeTrend,
  extractTopPrsAndLatestWeights,
  sanitizeScheduledDays,
  formatScheduledDays,
  computeExpiryIso,
  getProgramExpiryStatus,
  buildTrainerWhatsAppUrl
} from '../components/trainer/trainerAnalytics.js';
import { buildAthleteReportCardContent } from '../components/trainer/trainerReportCard.js';

describe('trainerService — validações de sessão e conversão de prescrição', () => {
  const mockEnv = { configured: true, client: {} };

  it('canUseTrainerHub aceita chamadas sem userId quando o cliente Supabase está configurado (RPCs autenticadas via JWT)', () => {
    assert.equal(canUseTrainerHub(undefined, mockEnv), true);
  });

  it('canUseTrainerHub aceita um UUID válido de utilizador autenticado', () => {
    assert.equal(canUseTrainerHub('c0ffee00-1111-2222-3333-444455556666', mockEnv), true);
  });

  it('canUseTrainerHub rejeita modo convidado, null, string vazia ou Supabase não configurado', () => {
    assert.equal(canUseTrainerHub('guest-local-user', mockEnv), false);
    assert.equal(canUseTrainerHub(null, mockEnv), false);
    assert.equal(canUseTrainerHub('', mockEnv), false);
    assert.equal(canUseTrainerHub('c0ffee00-1111-2222-3333-444455556666', { configured: false, client: null }), false);
  });

  it('assignedProgramToWorkout preserva equipment, targetWeight, coachNotes e adapta badge para iniciantes vs avançados', () => {
    const program = {
      id: 'prog-1',
      title: 'Upper A — Força',
      target_rpe: 8,
      rest_timer_seconds: 90,
      coach_notes: 'Controla 2s na descida em todas as séries.',
      structure_json: [
        {
          exerciseCode: 'supino-reto-barra',
          name: 'Supino Reto com Barra',
          targetMuscle: 'Peito',
          equipment: 'barbell',
          sets: 4,
          repsRange: '6-8',
          restSeconds: 120,
          targetWeight: 72.5,
          coachNote: 'Escápulas retraídas'
        }
      ]
    };

    const advWorkout = assignedProgramToWorkout(program, 'Coach Miguel', { isBeginner: false });
    assert.equal(advWorkout.assignedProgramId, 'prog-1');
    assert.equal(advWorkout.trainerName, 'Coach Miguel');
    assert.equal(advWorkout.coachNotes, 'Controla 2s na descida em todas as séries.');
    assert.equal(advWorkout.exercises.length, 1);
    assert.equal(advWorkout.exercises[0].equipment, 'barbell');
    assert.equal(advWorkout.exercises[0].suggestedWeight, 72.5);
    assert.equal(advWorkout.exercises[0].defaultSets, 4);
    assert.equal(advWorkout.exercises[0].restTime, 120);
    assert.equal(advWorkout.exercises[0].badge, 'RPE 8');
    assert.equal(advWorkout.exercises[0].notes, 'Escápulas retraídas');

    const begWorkout = assignedProgramToWorkout(program, 'Coach Miguel', { isBeginner: true });
    assert.equal(begWorkout.exercises[0].badge, 'Esforço 8/10');
  });

  it('classifyPostWorkoutCheckinResult distingue sessão ausente (retry), erro de schema (skip) e sucesso', () => {
    assert.equal(classifyPostWorkoutCheckinResult({ data: [{ id: 's1' }], error: null }), true);
    assert.equal(classifyPostWorkoutCheckinResult({ data: [], error: null }), false);
    assert.equal(classifyPostWorkoutCheckinResult({ data: null, error: null }), false);
    assert.equal(classifyPostWorkoutCheckinResult({ data: null, error: { code: '503', message: 'timeout' } }), false);
    assert.deepEqual(
      classifyPostWorkoutCheckinResult({ data: null, error: { code: '23514', message: 'check_violation' } }),
      { skip: true, error: 'check_violation' }
    );
  });

  it('computeRosterAdherence usa days_per_week real do atleta com fallback 4 e teto de 100%', () => {
    assert.equal(computeRosterAdherence([]), 0);
    assert.equal(
      computeRosterAdherence([
        { workouts_7d: 3, days_per_week: 3 },
        { workouts_7d: 6, days_per_week: 4 },
        { workouts_7d: 2, days_per_week: null }
      ]),
      Math.round(((1 + 1 + 0.5) / 3) * 100)
    );
    assert.equal(computeRosterAdherence([{ workouts_7d: 2, days_per_week: 0 }]), 50);
  });
});

describe('trainerBuilderHelpers — catálogo completo, reordenação e modelos prontos', () => {
  it('todos os modelos prontos referenciam exercícios existentes no EXERCISE_CATALOG com equipamento válido', () => {
    assert.equal(STARTER_TEMPLATES.length, 4);
    for (const tpl of STARTER_TEMPLATES) {
      assert.ok(tpl.title && tpl.structure_json.length >= 4);
      for (const ex of tpl.structure_json) {
        const entry = EXERCISE_CATALOG[ex.exerciseCode];
        assert.ok(entry, `Exercício em falta no catálogo: ${ex.exerciseCode}`);
        assert.equal(ex.equipment, entry.equipment);
      }
    }
  });

  it('moveExerciseRow reordena linhas e desliga Bi-Set que fique isolado', () => {
    const rows = [
      { rowId: 'a', supersetGroupId: 'bi_0' },
      { rowId: 'b', supersetGroupId: 'bi_0' },
      { rowId: 'c', supersetGroupId: null }
    ];
    // Desce 'b' para o fim: 'a' e 'b' deixam de ser adjacentes, logo ambos perdem supersetGroupId
    const moved = moveExerciseRow(rows, 1, 1);
    assert.deepEqual(moved.map((r) => r.rowId), ['a', 'c', 'b']);
    assert.deepEqual(moved.map((r) => r.supersetGroupId), [null, null, null]);

    // Fora dos limites devolve a própria lista
    assert.equal(moveExerciseRow(rows, 0, -1), rows);
    assert.equal(moveExerciseRow(rows, 2, 1), rows);
  });

  it('filterExerciseCatalog pesquisa sem acentos e filtra por músculo e equipamento', () => {
    const list = Object.values(EXERCISE_CATALOG);
    const gluteo = filterExerciseCatalog(list, { search: 'pelvica', muscle: 'Glúteos', equipment: 'barbell' });
    assert.ok(gluteo.some((e) => e.id === 'elevacao-pelvica-hip-thrust'));

    const abdomen = filterExerciseCatalog(list, { search: 'abdomen' });
    assert.ok(abdomen.length > 0);
  });
});

describe('trainerAnalytics — Prescrito vs. Realizado, tendência 4 semanas e PRs', () => {
  it('estimateE1rm calcula 1RM exato para 1 rep e Epley limitado para múltiplas reps', () => {
    assert.equal(estimateE1rm(100, 1), 100);
    assert.equal(estimateE1rm(80, 10), Math.round(80 * (1 + 10 / 30) * 10) / 10);
    assert.equal(estimateE1rm(0, 8), 0);
    assert.equal(estimateE1rm(60, 0), 0);
  });

  it('groupSessionLogsForReview compara séries reais com o prescrito e exclui aquecimento do volume', () => {
    const program = {
      structure_json: [
        { exerciseCode: 'supino-reto-barra', name: 'Supino Reto com Barra', sets: 3, repsRange: '6-8', targetWeight: 80 },
        { exerciseCode: 'remada-curvada-barra', name: 'Remada Curvada com Barra', sets: 3, repsRange: '8-10', targetWeight: 70 }
      ]
    };
    const logs = [
      { exercise_code: 'supino-reto-barra', set_number: 1, weight_kg: '40', reps_completed: 10, set_type: 'W', completed: true },
      { exercise_code: 'supino-reto-barra', set_number: 2, weight_kg: '80', reps_completed: 8, set_type: 'N', completed: true },
      { exercise_code: 'supino-reto-barra', set_number: 3, weight_kg: '80', reps_completed: 8, set_type: 'N', completed: true },
      { exercise_code: 'supino-reto-barra', set_number: 4, weight_kg: '80', reps_completed: 7, set_type: 'N', completed: true },
      { exercise_code: 'remada-curvada-barra', set_number: 1, weight_kg: '65', reps_completed: 8, set_type: 'N', completed: true },
      { exercise_code: 'rosca-direta-barra', set_number: 1, weight_kg: '30', reps_completed: 12, set_type: 'N', completed: true }
    ];

    const review = groupSessionLogsForReview(logs, program, EXERCISE_CATALOG);
    assert.equal(review.exercises.length, 3);
    assert.equal(review.exercises[0].adherenceStatus, 'hit');
    assert.equal(review.exercises[0].completedSets, 3);
    assert.equal(review.exercises[0].totalVolumeKg, 80 * (8 + 8 + 7));
    assert.equal(review.exercises[1].adherenceStatus, 'under');
    assert.equal(review.exercises[2].adherenceStatus, 'unplanned');
    assert.equal(review.exercises[2].name, 'Rosca Direta com Barra');
    assert.equal(review.totalCompletedSets, 5);
    assert.equal(review.totalVolumeKg, 80 * 23 + 65 * 8 + 30 * 12);
  });

  it('computeFourWeekVolumeTrend agrupa 4 janelas de 7 dias e calcula delta semanal', () => {
    const now = new Date(2026, 11, 2, 15, 0, 0);
    const sessions = [
      { id: 's-prev', completed_at: new Date(2026, 10, 24, 10, 0, 0).toISOString() },
      { id: 's-curr', completed_at: new Date(2026, 11, 1, 10, 0, 0).toISOString() }
    ];
    const logs = [
      { session_id: 's-prev', weight_kg: 100, reps_completed: 10, set_type: 'N', completed: true },
      { session_id: 's-curr', weight_kg: 120, reps_completed: 10, set_type: 'N', completed: true }
    ];
    const trend = computeFourWeekVolumeTrend(sessions, logs, now);
    assert.equal(trend.buckets.length, 4);
    assert.equal(trend.buckets[2].volumeKg, 1000);
    assert.equal(trend.buckets[3].volumeKg, 1200);
    assert.equal(trend.totalSessions28d, 2);
    assert.equal(trend.deltaPct, 20);
  });

  it('extractTopPrsAndLatestWeights extrai PRs estimados e última carga real por sessão mais recente', () => {
    const logs = [
      {
        session_id: 's1',
        exercise_code: 'supino-reto-barra',
        weight_kg: 90,
        reps_completed: 5,
        set_type: 'N',
        completed: true,
        created_at: '2026-11-20T10:00:00Z'
      },
      {
        session_id: 's2',
        exercise_code: 'supino-reto-barra',
        weight_kg: 82.5,
        reps_completed: 6,
        set_type: 'N',
        completed: true,
        created_at: '2026-11-28T10:00:00Z'
      },
      {
        session_id: 's2',
        exercise_code: 'supino-reto-barra',
        weight_kg: 120,
        reps_completed: 3,
        set_type: 'W',
        completed: true,
        created_at: '2026-11-28T09:50:00Z'
      }
    ];

    const { topPrs, latestWeightsByCode } = extractTopPrsAndLatestWeights(logs, EXERCISE_CATALOG, 4);
    assert.equal(topPrs.length, 1);
    assert.equal(topPrs[0].weightKg, 90);
    assert.equal(latestWeightsByCode['supino-reto-barra'].weightKg, 82.5);
    assert.equal(latestWeightsByCode['supino-reto-barra'].reps, 6);
  });

  it('formatFitnessLabels formata métricas corporais e objetivo em PT-PT', () => {
    const formatted = formatFitnessLabels({
      experience_level: 'intermediate',
      primary_goal: 'hypertrophy',
      training_location: 'gym',
      weight_kg: 78.5,
      height_cm: 179,
      age: 28,
      days_per_week: 4
    });
    assert.equal(formatted.summaryLine, 'Intermédio · Hipertrofia');
    assert.equal(formatted.metricsLine, '78.5 kg · 179 cm · 28 anos · Ginásio · 4x/sem');
  });
});

describe('Trainer Hub v2 — Agenda semanal integrada e validade da ficha', () => {
  it('sanitizeScheduledDays e formatScheduledDays ordenam de Segunda a Domingo e ignoram inválidos', () => {
    assert.deepEqual(sanitizeScheduledDays([5, 1, 0, 1, 9, -1]), [1, 5, 0]);
    assert.equal(formatScheduledDays([5, 1, 3]), 'Seg · Qua · Sex');
    assert.equal(formatScheduledDays(null), '');
  });

  it('getProgramExpiryStatus e computeExpiryIso classificam fichas vencidas, a vencer e futuras', () => {
    const now = new Date(2026, 11, 2, 12, 0, 0);
    const iso4w = computeExpiryIso(4, now);
    const future = getProgramExpiryStatus(iso4w, now);
    assert.equal(future.expired, false);
    assert.equal(future.expiringSoon, false);
    assert.ok(future.label.startsWith('Até '));

    const soon = getProgramExpiryStatus(new Date(2026, 11, 5, 23, 59, 0).toISOString(), now);
    assert.equal(soon.expiringSoon, true);
    assert.equal(soon.label, 'Vence em 3d');

    const tomorrow = getProgramExpiryStatus(new Date(2026, 11, 3, 10, 0, 0).toISOString(), now);
    assert.equal(tomorrow.expiringSoon, true);
    assert.equal(tomorrow.label, 'Vence amanhã');

    // Vence hoje às 23:59: menos de 24 h mas no mesmo dia de calendário
    const today = getProgramExpiryStatus(new Date(2026, 11, 2, 23, 59, 59).toISOString(), now);
    assert.equal(today.expired, false);
    assert.equal(today.expiringSoon, true);
    assert.equal(today.label, 'Vence hoje');

    // Amanhã às 08:00, menos de 24 h de distância: continua a ser "amanhã"
    const tomorrowEarly = getProgramExpiryStatus(new Date(2026, 11, 3, 8, 0, 0).toISOString(), now);
    assert.equal(tomorrowEarly.label, 'Vence amanhã');

    const expired = getProgramExpiryStatus(new Date(2026, 11, 1, 10, 0, 0).toISOString(), now);
    assert.equal(expired.expired, true);
    assert.equal(expired.label, 'Ficha vencida');
    assert.equal(getProgramExpiryStatus(null, now), null);
  });

  it('isMissingColumnError reconhece BD sem a migration 20261202 e ignora outros erros', () => {
    assert.equal(isMissingColumnError({ code: '42703', message: 'column assigned_programs.scheduled_days does not exist' }), true);
    assert.equal(isMissingColumnError({ code: 'PGRST204', message: "Could not find the 'expires_at' column of 'assigned_programs' in the schema cache" }), true);
    assert.equal(isMissingColumnError({ message: 'column workout_sessions.coach_reply does not exist' }), true);
    assert.equal(isMissingColumnError({ code: '42501', message: 'new row violates row-level security policy' }), false);
    assert.equal(isMissingColumnError({ code: 'PGRST301', message: 'JWT expired' }), false);
    assert.equal(isMissingColumnError(null), false);
  });

  it('mergeAssignedProgramsIntoSchedule substitui os dias agendados e mantém avulsos separados', () => {
    const base = [
      { dayId: 1, name: 'Segunda-feira', shortName: 'Seg', title: 'Base Seg', isRestDay: false, exercises: [] },
      { dayId: 2, name: 'Terça-feira', shortName: 'Ter', title: 'Descanso', isRestDay: true, exercises: [] },
      { dayId: 3, name: 'Quarta-feira', shortName: 'Qua', title: 'Base Qua', isRestDay: false, exercises: [] }
    ];
    const programs = [
      {
        id: 'p-seg-qua',
        title: 'Push PT',
        status: 'active',
        scheduled_days: [1, 3],
        structure_json: [{ exerciseCode: 'supino-reto-barra', name: 'Supino Reto', sets: 4 }]
      },
      {
        id: 'p-avulso',
        title: 'Cardio Extra',
        status: 'active',
        scheduled_days: [],
        structure_json: [{ exerciseCode: 'prancha-isometrica', name: 'Prancha', sets: 3 }]
      }
    ];
    const reply = { coach_reply: 'Excelente execução ontem.', workout_title: 'Lower A' };
    const { schedule, unscheduledPrograms } = mergeAssignedProgramsIntoSchedule(base, programs, 'Coach Bruno', {
      latestCoachReply: reply
    });

    assert.equal(schedule[0].dayId, 1);
    assert.equal(schedule[0].title, 'Push PT');
    assert.equal(schedule[0].isAssignedByTrainer, true);
    assert.equal(schedule[0].assignedProgramId, 'p-seg-qua');
    assert.equal(schedule[0].latestCoachReply.coach_reply, 'Excelente execução ontem.');
    assert.equal(schedule[1].isRestDay, true);
    assert.equal(schedule[2].dayId, 3);
    assert.equal(schedule[2].title, 'Push PT');
    assert.equal(unscheduledPrograms.length, 1);
    assert.equal(unscheduledPrograms[0].id, 'p-avulso');
  });

  it('buildAthleteReportCardContent e buildTrainerWhatsAppUrl geram conteúdo completo do cartão e link WhatsApp', () => {
    const content = buildAthleteReportCardContent({
      athleteContext: { profile: { full_name: 'Maria Silva' } },
      trainerName: 'Coach Bruno',
      volumeTrend: { totalSessions28d: 14, totalVolume28d: 18400, deltaPct: 12 },
      topPrs: [
        { name: 'Supino Reto com Barra', weightKg: 60, reps: 8, e1rm: 76 },
        { name: 'Agachamento Livre', weightKg: 90, reps: 5, e1rm: 105 }
      ],
      programs: [{ status: 'active' }],
      readiness: [{ score: 80 }, { score: 90 }]
    });

    assert.equal(content.athleteName, 'Maria Silva');
    assert.equal(content.trainerLine, 'Acompanhamento · Coach Bruno');
    assert.equal(content.sessions28d, 14);
    assert.equal(content.volumeFormatted.value, '18,4');
    assert.equal(content.volumeFormatted.unit, 't');
    assert.equal(content.avgReadiness, 85);
    assert.equal(content.prs.length, 2);

    const waUrl = buildTrainerWhatsAppUrl('AB7K2P', 'https://www.abfitness.app/?trainer=AB7K2P');
    assert.ok(waUrl.startsWith('https://wa.me/?text='));
    assert.ok(decodeURIComponent(waUrl).includes('AB7K2P'));
    assert.ok(decodeURIComponent(waUrl).includes('https://www.abfitness.app/?trainer=AB7K2P'));
  });
});
