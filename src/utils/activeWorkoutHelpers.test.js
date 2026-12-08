import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { localDateKey } from './dateKey.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
}

describe('buildInitialExercisesData — Ease Mode com histórico salvo', () => {
  it('reduz 1 série de trabalho mesmo quando já existem pesos salvos para o exercício', async () => {
    const prevWindow = globalThis.window;
    const prevStorage = globalThis.localStorage;
    const mockStorage = createMemoryStorage();
    mockStorage.setItem(
      'ab_fitness_weights_v1',
      JSON.stringify({
        'supino-reto': [
          { weight: 80, reps: 8, type: 'N' },
          { weight: 80, reps: 8, type: 'N' },
          { weight: 80, reps: 8, type: 'N' },
          { weight: 80, reps: 8, type: 'N' }
        ],
        'remada-baixa': [
          { weight: 60, reps: 10, type: 'N' },
          { weight: 60, reps: 10, type: 'N' },
          { weight: 60, reps: 10, type: 'N' }
        ]
      })
    );
    mockStorage.setItem(`ab_ease_mode_${localDateKey(new Date())}`, 'peito');

    globalThis.localStorage = mockStorage;
    globalThis.window = { localStorage: mockStorage };

    try {
      const { buildInitialExercisesData } = await import('./activeWorkoutHelpers.js');
      const workout = {
        exercises: [
          { id: 'supino-reto', name: 'Supino Reto', target: 'Peitoral Maior', secondary: 'Tríceps' },
          { id: 'remada-baixa', name: 'Remada Baixa', target: 'Dorsais', secondary: 'Bíceps' }
        ]
      };

      const initial = buildInitialExercisesData(workout, null, null);
      assert.equal(initial['supino-reto'].length, 3, 'Deve remover 1 série do grupo fatigado mesmo com pesos salvos');
      assert.equal(initial['remada-baixa'].length, 3, 'Não deve reduzir séries de grupos não fatigados');
    } finally {
      globalThis.window = prevWindow;
      globalThis.localStorage = prevStorage;
    }
  });
});

describe('buildInitialExercisesData: alvo de repetições do plano', () => {
  it('começa no mínimo do intervalo do plano ("6-10" vira 6) para o campo numérico não ficar vazio', async () => {
    const prevWindow = globalThis.window;
    const prevStorage = globalThis.localStorage;
    const mockStorage = createMemoryStorage();
    globalThis.localStorage = mockStorage;
    globalThis.window = { localStorage: mockStorage };
    try {
      const { buildInitialExercisesData } = await import('./activeWorkoutHelpers.js');
      const workout = { exercises: [{ id: 'agachamento-livre', name: 'Agachamento Livre', suggestedReps: '6-10', defaultSets: 2 }] };
      const initial = buildInitialExercisesData(workout, null, null);
      assert.deepEqual(initial['agachamento-livre'].map((s) => s.reps), [6, 6]);
    } finally {
      globalThis.window = prevWindow;
      globalThis.localStorage = prevStorage;
    }
  });

  it('corrige rascunhos antigos que guardavam o intervalo como repetições', async () => {
    const { buildInitialExercisesData } = await import('./activeWorkoutHelpers.js');
    const draft = { exercisesData: { ex1: [{ weight: 20, reps: 8, done: true }, { weight: '', reps: '8-12', done: false }] } };
    const data = buildInitialExercisesData({ exercises: [] }, draft, null);
    assert.equal(data.ex1[0].reps, 8);
    assert.equal(data.ex1[1].reps, 8);
  });
});

const screenOnly = ({ voice, ...rest }) => rest;

describe('computeNextUpForRest — próximo exercício e próxima série na Live Activity', () => {
  it('mostra a série seguinte do mesmo exercício quando ainda há séries pendentes', async () => {
    const { computeNextUpForRest } = await import('./activeWorkoutHelpers.js');
    const exercises = [
      { id: 'ex1', name: 'Puxada Frontal' },
      { id: 'ex2', name: 'Remada Apoiada' }
    ];
    const data = {
      ex1: [
        { weight: 50, reps: 10, completed: true, done: true, type: 'N' },
        { weight: 50, reps: 10, completed: false, done: false, type: 'N' },
        { weight: 50, reps: 10, completed: false, done: false, type: 'N' }
      ],
      ex2: [
        { weight: 22, reps: 10, completed: false, done: false, type: 'N' }
      ]
    };
    const next = computeNextUpForRest(exercises, data, 'ex1');
    assert.deepEqual(screenOnly(next), {
      exerciseName: 'Puxada Frontal',
      nextSetInfo: 'Série 2 de 3 · 50 kg × 10',
      nextSetShort: 'série 2'
    });
  });

  it('dá à voz o novo exercício e a subida de carga face à última vez', async () => {
    const { computeNextUpForRest } = await import('./activeWorkoutHelpers.js');
    const exercises = [{ id: 'ex1', name: 'Puxada Frontal' }, { id: 'ex2', name: 'Remada Apoiada' }];
    const data = {
      ex1: [{ weight: 50, reps: 10, completed: true, type: 'N' }],
      ex2: [{ weight: 24.5, reps: 10, completed: false, type: 'N' }, { weight: 24.5, reps: 10, completed: false, type: 'N' }]
    };
    const prev = { ex2: [{ weight: 22, reps: 10 }] };
    const { voice } = computeNextUpForRest(exercises, data, 'ex1', prev);
    assert.equal(voice.changedExercise, true);
    assert.equal(voice.exerciseName, 'Remada Apoiada');
    assert.equal(voice.setNumber, 1);
    assert.equal(voice.totalSets, 2);
    assert.equal(voice.deltaKg, 2.5);
  });

  it('avança para o próximo exercício quando todas as séries do exercício atual estão concluídas', async () => {
    const { computeNextUpForRest } = await import('./activeWorkoutHelpers.js');
    const exercises = [
      { id: 'ex1', name: 'Puxada Frontal' },
      { id: 'ex2', name: 'Remada Apoiada' }
    ];
    const data = {
      ex1: [
        { weight: 50, reps: 10, completed: true, done: true, type: 'N' }
      ],
      ex2: [
        { weight: 22, reps: 10, completed: false, done: false, type: 'N' },
        { weight: 22, reps: 10, completed: false, done: false, type: 'N' },
        { weight: 22, reps: 10, completed: false, done: false, type: 'N' }
      ]
    };
    const next = computeNextUpForRest(exercises, data, 'ex1');
    assert.deepEqual(screenOnly(next), {
      exerciseName: 'Remada Apoiada',
      nextSetInfo: 'Série 1 de 3 · 22 kg × 10',
      nextSetShort: 'série 1'
    });
  });

  it('omite a carga quando é exercício sem peso adicionado e formata isometria', async () => {
    const { computeNextUpForRest } = await import('./activeWorkoutHelpers.js');
    const exercises = [
      { id: 'ex-peso-livre', name: 'Flexões' },
      { id: 'prancha-abdominal', name: 'Prancha Abdominal' }
    ];
    const data = {
      'ex-peso-livre': [{ weight: 0, reps: 12, completed: false, done: false, type: 'N' }],
      'prancha-abdominal': [{ seconds: 45, reps: 45, completed: false, done: false, type: 'N' }]
    };
    assert.deepEqual(screenOnly(computeNextUpForRest(exercises, data, 'ex-peso-livre')), {
      exerciseName: 'Flexões',
      nextSetInfo: 'Série 1 de 1 · 12 reps',
      nextSetShort: 'série 1'
    });
    assert.deepEqual(screenOnly(computeNextUpForRest(exercises, data, 'prancha-abdominal')), {
      exerciseName: 'Prancha Abdominal',
      nextSetInfo: 'Série 1 de 1 · 45s',
      nextSetShort: 'série 1'
    });
  });
});
