import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { supabase } from '../lib/supabase.js';
import { getAthleteContext, getMyTrainerPlan, getRosterMember, getRosterOverview } from './trainerService.js';
import { getAthleteWeeklyRunsCount, getMyHabitTargets, getUnreadTrainerMessagesCount } from './trainerProService.js';
import { ensureMonthlyCharges, getMyOpenCharges, getMyPixSettings, listAthleteCharges, settleRosterPayment } from './trainerPixService.js';

const ME = 'c0ffee00-1111-2222-3333-444455556666';
const ATHLETE = 'a7717e7e-1111-2222-3333-444455556666';
const realRpc = supabase.rpc;
const realFrom = supabase.from;
const calls = [];

/** Cliente simulado: `answers` por nome de RPC ou de tabela, `fallback` para o resto. */
function mockClient(answers = {}, fallback = { data: [], error: null }) {
  calls.length = 0;
  const answer = (name) => {
    calls.push(name);
    return name in answers ? answers[name] : fallback;
  };
  supabase.rpc = async (name) => answer(name);
  supabase.from = (table) => {
    const query = { then: (ok, ko) => Promise.resolve(answer(table)).then(ok, ko) };
    for (const m of ['select', 'eq', 'neq', 'gte', 'is', 'in', 'order', 'limit', 'maybeSingle']) query[m] = () => query;
    return query;
  };
}

afterEach(() => {
  supabase.rpc = realRpc;
  supabase.from = realFrom;
});

const READS = {
  getRosterMember: () => getRosterMember(ATHLETE),
  getMyTrainerPlan: () => getMyTrainerPlan(),
  getMyHabitTargets: () => getMyHabitTargets(ME),
  getAthleteWeeklyRunsCount: () => getAthleteWeeklyRunsCount(ATHLETE),
  getUnreadTrainerMessagesCount: () => getUnreadTrainerMessagesCount({ trainerId: ME, athleteId: ATHLETE, readerId: ME }),
  getMyPixSettings: () => getMyPixSettings(ME),
  listAthleteCharges: () => listAthleteCharges(ME, ATHLETE),
  ensureMonthlyCharges: () => ensureMonthlyCharges(),
  getMyOpenCharges: () => getMyOpenCharges(ME)
};

describe('Trainer Hub: as leituras não engolem erros', () => {
  for (const [name, read] of Object.entries(READS)) {
    it(`${name}: 403 (42501) e 401 (PGRST301) chegam a quem chama`, async () => {
      for (const error of [
        { code: '42501', message: 'permission denied for table trainer_rosters' },
        { code: 'PGRST301', message: 'JWT expired' }
      ]) {
        mockClient({}, { data: null, count: null, error });
        assert.equal((await read()).error, error.message);
      }
    });

    it(`${name}: tabela que ainda não existe (42P01, PGRST205) continua a contar como vazio`, async () => {
      for (const code of ['42P01', 'PGRST205']) {
        mockClient({}, { data: null, count: null, error: { code, message: 'relation does not exist' } });
        const res = await read();
        assert.equal(res.error, null);
        assert.ok(!res.data || res.data.length === 0);
      }
    });
  }
});

describe('Trainer Hub: lista e ficha do atleta', () => {
  it('a lista faz um só pedido e traz a mensalidade', async () => {
    mockClient({ get_roster_overview: { data: [{ athlete_id: ATHLETE, monthly_fee_cents: 5000 }], error: null } });
    const { data, error } = await getRosterOverview();
    assert.equal(error, null);
    assert.equal(data[0].monthly_fee_cents, 5000);
    assert.deepEqual(calls, ['get_roster_overview']);
  });

  it('um erro na nota não apaga o perfil nem as lesões', async () => {
    mockClient({
      profiles: { data: { id: ATHLETE, full_name: 'Ana' }, error: null },
      user_fitness_profiles: { data: { injuries: ['ombro'] }, error: null },
      get_roster_member: { data: null, error: { code: '42501', message: 'permission denied' } }
    });
    const { data, error } = await getAthleteContext(ATHLETE);
    assert.equal(error, null);
    assert.equal(data.profile.full_name, 'Ana');
    assert.deepEqual(data.fitness.injuries, ['ombro']);
    assert.equal(data.member, null);
    assert.equal(data.memberError, 'permission denied');
    assert.ok(!calls.includes('trainer_rosters'), 'não lê trainer_rosters diretamente');
  });

  it('lesões que não carregaram ficam assinaladas, para o PT não prescrever às cegas', async () => {
    mockClient({
      profiles: { data: { id: ATHLETE }, error: null },
      user_fitness_profiles: { data: null, error: { code: '42501', message: 'permission denied' } },
      get_roster_member: { data: [{ private_notes: 'nota', tags: ['vip'] }], error: null }
    });
    const { data } = await getAthleteContext(ATHLETE);
    assert.equal(data.fitnessError, 'permission denied');
    assert.equal(data.member.private_notes, 'nota');
  });

  it('sem perfil a ficha falha', async () => {
    mockClient({ profiles: { data: null, error: { code: '42501', message: 'permission denied' } } });
    assert.equal((await getAthleteContext(ATHLETE)).error, 'permission denied');
  });
});

describe('marcar como pago a partir da lista', () => {
  const ath = { athlete_id: ATHLETE, billing_due_day: 5, next_due_date: '2026-12-05' };
  const now = new Date('2026-12-10T10:00:00Z');

  it('com cobrança Pix em aberto confirma essa cobrança; sem ela regista só o pagamento', async () => {
    mockClient({ trainer_charges: { data: [{ id: 'c1', status: 'reported', due_date: '2026-12-05' }], error: null } });
    assert.equal((await settleRosterPayment(ME, ath, now)).error, null);
    assert.deepEqual(calls, ['trainer_charges', 'confirm_trainer_charge_paid']);
    mockClient({ trainer_charges: { data: [{ id: 'c0', status: 'paid', due_date: '2026-11-05' }], error: null } });
    assert.equal((await settleRosterPayment(ME, ath, now)).error, null);
    assert.deepEqual(calls, ['trainer_charges', 'mark_roster_paid']);
  });

  it('se as cobranças não carregarem, não regista nada', async () => {
    mockClient({ trainer_charges: { data: null, error: { code: '42501', message: 'permission denied' } } });
    assert.equal((await settleRosterPayment(ME, ath, now)).error, 'permission denied');
    assert.deepEqual(calls, ['trainer_charges']);
  });
});
