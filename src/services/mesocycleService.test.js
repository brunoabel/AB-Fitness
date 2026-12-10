import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { supabase } from '../lib/supabase.js';
import { syncMesocycle } from './mesocycleService.js';

const ME = 'c0ffee00-1111-2222-3333-444455556666';
const realFrom = supabase.from;
const calls = [];

/** Cada upsert devolve a próxima resposta de `answers` e regista as linhas enviadas. */
function mockUpsert(answers = []) {
  calls.length = 0;
  supabase.from = (table) => ({
    upsert: async (rows, opts) => {
      calls.push({ table, rows, opts });
      return answers[calls.length - 1] || { error: null };
    }
  });
}

afterEach(() => {
  supabase.from = realFrom;
});

const state = {
  startDate: '2026-12-07',
  weeks: 5,
  deloadWeek: null,
  deloadReasons: [],
  calibration: { chest: 2 },
  volumeRecords: [{ muscle: 'chest', sets: 12 }],
  history: [{ startDate: '2026-11-23', weeks: 2, deloadReasons: ['fadiga'], reactive: true }]
};

describe('syncMesocycle', () => {
  it('envia o ativo com calibração e o histórico à parte, sem colunas de calibração', async () => {
    mockUpsert();
    assert.deepEqual(await syncMesocycle(ME, state), { synced: true });
    assert.equal(calls.length, 2);
    const [active] = calls[0].rows;
    assert.equal(calls[0].rows.length, 1);
    assert.equal(active.status, 'active');
    assert.deepEqual(active.calibration, { chest: 2 });
    assert.deepEqual(active.volume_records, [{ muscle: 'chest', sets: 12 }]);
    const [past] = calls[1].rows;
    assert.equal(past.status, 'completed');
    assert.equal(past.weeks, 2);
    assert.equal(past.deload_week, 2);
    assert.ok(!('calibration' in past) && !('volume_records' in past));
    assert.equal(calls[1].opts.onConflict, 'user_id,start_date');
  });

  it('um histórico recusado não impede o mesociclo ativo de ficar guardado', async () => {
    mockUpsert([{ error: null }, { error: { message: 'violates check constraint "mesocycles_weeks_check"' } }]);
    assert.deepEqual(await syncMesocycle(ME, state), { synced: true });
  });

  it('sem as colunas de calibração volta a enviar o ativo sem elas', async () => {
    mockUpsert([{ error: { message: 'column "calibration" does not exist' } }]);
    assert.deepEqual(await syncMesocycle(ME, { ...state, history: [] }), { synced: true });
    assert.equal(calls.length, 2);
    assert.ok(!('calibration' in calls[1].rows[0]));
  });

  it('erro no ativo devolve synced false e não envia o histórico', async () => {
    mockUpsert([{ error: { message: 'offline' } }]);
    assert.deepEqual(await syncMesocycle(ME, state), { synced: false, error: 'offline' });
    assert.equal(calls.length, 1);
  });

  it('sem conta não envia nada', async () => {
    mockUpsert();
    assert.deepEqual(await syncMesocycle('guest-local-user', state), { synced: false });
    assert.equal(calls.length, 0);
  });
});
