import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RACES, assignDays, buildMaintainPlan, buildPlanFromConfig, buildRacePlan, buildStartPlan, currentWeekIndex, defaultRunDays, describePlan, nearestWeeklyChoice, runnerBaseline, runsOptionsFor, todayInPlan, weekProgress } from './runPlan.js';

const today = new Date(2026, 11, 7, 9); // segunda, 7 dez 2026

describe('runPlan — plano de prova', () => {
  it('maratona com 20 semanas disponíveis usa 16, acaba na semana da prova e chega aos 32 km com base suficiente', () => {
    const plan = buildRacePlan({ raceId: 'marathon', raceDate: '2027-04-25', runsPerWeek: 5, weeklyKm: 55, longestKm: 22, today });
    assert.equal(plan.ok, true);
    assert.equal(plan.weeks.length, 16);
    const last = plan.weeks.at(-1);
    assert.equal(last.phase, 'race');
    assert.ok(last.sessions.some((s) => s.kind === 'race'));
    const longs = plan.weeks.map((w) => w.sessions.find((s) => s.kind === 'long_run')?.target.value || 0);
    assert.equal(Math.max(...longs), 32);
    assert.equal(plan.meta.limitedLong, false);
    // Redução: as duas semanas antes da prova descem
    assert.deepEqual(plan.weeks.slice(-3, -1).map((w) => w.phase), ['taper', 'taper']);
    assert.ok(longs[13] < longs[12] && longs[14] < longs[13]);
    // Semana de alívio a cada 4
    assert.equal(plan.weeks[3].phase, 'recovery');
    assert.ok(longs[3] < longs[2]);
    assert.match(describePlan(plan), /^16 semanas · longão até 32 km · até \d+ km por semana · redução nas 3 últimas$/);
  });

  it('parte do volume atual: pouca base não leva a um longão de 32 km', () => {
    const plan = buildRacePlan({ raceId: 'marathon', raceDate: '2027-04-25', runsPerWeek: 4, weeklyKm: 20, longestKm: 12, today });
    assert.ok(plan.weeks[0].km <= 25, `semana 1 com ${plan.weeks[0].km} km`);
    assert.ok(plan.weeks[0].sessions.find((s) => s.kind === 'long_run').target.value <= 12);
    assert.equal(plan.meta.limitedLong, true);
    assert.ok(plan.meta.peakLongKm < 32);
  });

  it('regras de carga em todas as distâncias e bases: subida semanal, peso do longão e redução', () => {
    for (const raceId of ['5k', '10k', 'half', 'marathon']) {
      for (const runsPerWeek of runsOptionsFor(raceId)) {
        for (const weeklyKm of [null, 5, 20, 45, 60]) {
          const plan = buildRacePlan({ raceId, raceDate: '2027-06-27', runsPerWeek, weeklyKm, today });
          assert.equal(plan.ok, true);
          const race = RACES[raceId];
          const build = plan.weeks.filter((w) => w.phase === 'build');
          const long = (w) => w.sessions.find((s) => s.kind === 'long_run')?.target.value || 0;
          const easy = (w) => Math.max(0, ...w.sessions.filter((s) => s.kind === 'z2_easy').map((s) => s.target.param));
          build.forEach((w, k) => {
            // Longão limitado pela fração do volume (arredondamentos e mínimos de 20 min dão folga de 1 km);
            // com 2 corridas por semana não há corridas leves para diluir e o longão pesa mais
            const share = runsPerWeek === 2 ? 0.65 : race.longShare;
            assert.ok(long(w) <= Math.ceil(w.km * share) + 1, `${raceId} ${runsPerWeek}x ${weeklyKm} S${w.index + 1}: longão ${long(w)} em ${w.km} km`);
            if (k > 0) assert.ok(long(w) - long(build[k - 1]) <= 2, `${raceId} longão sobe mais de 2 km na S${w.index + 1}`);
          });
          const lastBuild = build.at(-1);
          plan.weeks.filter((w) => w.phase === 'taper').forEach((w) => {
            assert.ok(long(w) < long(lastBuild), `${raceId} redução com longão a subir`);
            assert.ok(easy(w) <= easy(lastBuild), `${raceId} redução com corridas leves a subir`);
          });
          // Uma única sessão de qualidade por semana e o número de corridas pedido
          for (const w of plan.weeks.filter((x) => x.phase !== 'race')) {
            assert.equal(w.sessions.filter((s) => s.kind === 'intervals' || s.kind === 'tempo').length, 1);
            assert.equal(w.sessions.length, plan.meta.runsPerWeek);
          }
        }
      }
    }
  });

  it('o volume sobe no máximo ~10% entre semanas de carga seguidas', () => {
    const plan = buildRacePlan({ raceId: 'half', raceDate: '2027-03-14', runsPerWeek: 4, weeklyKm: 20, today });
    const build = plan.weeks.filter((w) => w.phase === 'build');
    for (let k = 1; k < build.length; k += 1) {
      if (build[k].index !== build[k - 1].index + 1) continue;
      assert.ok(build[k].km <= Math.ceil(build[k - 1].km * 1.1) + 2, `S${build[k].index + 1}: ${build[k - 1].km} -> ${build[k].km}`);
    }
  });

  it('treino específico por distância', () => {
    const kinds = (raceId, runsPerWeek = 4) => buildRacePlan({ raceId, raceDate: '2027-06-27', runsPerWeek, today }).weeks.flatMap((w) => w.sessions.map((s) => s.target.id));
    const fiveK = kinds('5k');
    assert.ok(fiveK.some((id) => /^guided_intervals_\d+_m1$/.test(id)), 'tiros de 1 min no início do 5K');
    assert.ok(fiveK.some((id) => id.endsWith('_s')), 'acelerações no fim de uma Z2');
    const marathon = kinds('marathon');
    assert.equal(marathon.filter((id) => id.startsWith('guided_intervals')).length, 0, 'maratona sem tiros curtos');
    assert.ok(marathon.some((id) => /^guided_tempo_\d+_b10$/.test(id)), 'limiar em blocos na maratona');
    assert.ok(marathon.filter((id) => /^guided_long_run_\d+_mp\d+$/.test(id)).length >= 2, 'longões com final no ritmo de prova');
    assert.ok(kinds('half', 3).some((id) => /_mp\d+$/.test(id)));
  });

  it('corridas por semana válidas por distância', () => {
    assert.deepEqual(runsOptionsFor('5k'), [2, 3, 4, 5]);
    assert.deepEqual(runsOptionsFor('half'), [3, 4, 5]);
    assert.deepEqual(runsOptionsFor('marathon'), [4, 5]);
    assert.equal(buildRacePlan({ raceId: 'marathon', raceDate: '2027-04-25', runsPerWeek: 2, today }).meta.runsPerWeek, 4);
    const two = buildRacePlan({ raceId: '10k', raceDate: '2027-01-31', runsPerWeek: 2, today });
    assert.deepEqual(two.weeks[1].sessions.map((s) => s.kind), ['tempo', 'long_run']);
  });

  it('ponto de partida a partir das corridas registadas', () => {
    const now = new Date(2026, 11, 7, 12).getTime();
    const day = 86400000;
    const runs = [
      { timestamp: now - 2 * day, distanceKm: 8, durationSeconds: 8 * 360 },
      { timestamp: now - 9 * day, distanceKm: 6, avgPaceSeconds: 340 },
      { timestamp: now - 20 * day, distanceKm: 10, avgPaceSeconds: 370 },
      { timestamp: now - 40 * day, distanceKm: 16, avgPaceSeconds: 400 },
      { timestamp: now - 3 * day, distanceKm: 30, isSimulation: true }
    ];
    const b = runnerBaseline(runs, now);
    assert.equal(b.weeklyKm, 6);
    assert.equal(b.longestKm, 16);
    assert.equal(b.easyPaceSec, 360);
    assert.deepEqual(runnerBaseline([], now), { weeklyKm: null, longestKm: null, easyPaceSec: null });
    assert.equal(nearestWeeklyChoice(6), 5);
    assert.equal(nearestWeeklyChoice(26), 30);
    assert.equal(nearestWeeklyChoice(1), null);
  });

  it('80/20: só uma sessão de qualidade por semana', () => {
    const plan = buildRacePlan({ raceId: 'half', raceDate: '2027-03-14', runsPerWeek: 4, today });
    for (const w of plan.weeks.filter((x) => x.phase !== 'race')) {
      assert.equal(w.sessions.filter((s) => s.kind === 'intervals' || s.kind === 'tempo').length, 1);
      assert.equal(w.sessions.length, 4);
    }
  });

  it('recusa datas impossíveis', () => {
    assert.equal(buildRacePlan({ raceId: 'marathon', raceDate: '2027-01-10', today }).error, 'too_soon');
    assert.equal(buildRacePlan({ raceId: '5k', raceDate: '2026-11-01', today }).error, 'past');
    assert.equal(buildRacePlan({ raceId: '5k', raceDate: '2029-01-01', today }).error, 'too_far');
    assert.equal(buildRacePlan({ raceId: 'x', raceDate: '2027-01-10', today }).error, 'invalid');
  });

  it('semana atual e sessões feitas a partir das corridas', () => {
    const plan = buildRacePlan({ raceId: '10k', raceDate: '2027-01-31', today });
    assert.equal(plan.weeks.length, 8);
    assert.equal(currentWeekIndex(plan, today), 0);
    assert.equal(currentWeekIndex(plan, new Date(2026, 11, 1)), -1);
    const w0 = plan.weeks[0];
    const quality = w0.sessions.find((s) => s.kind === 'intervals' || s.kind === 'tempo');
    const ts = (d) => new Date(2026, 11, d, 8).getTime();
    const prog = weekProgress(w0, [
      { id: 'a', timestamp: ts(8), targetId: quality.target.id, distanceKm: 6 },
      { id: 'b', timestamp: ts(10), targetId: 'free', distanceKm: 5 },
      { id: 'c', timestamp: ts(11), targetId: 'free', distanceKm: 1 },
      { id: 'd', timestamp: ts(20), targetId: 'free', distanceKm: 8 }
    ], plan.race);
    assert.deepEqual(prog.sessions.map((s) => s.done), [true, true, false]);
    assert.equal(prog.doneCount, 2);
    // Sessão guiada com variante (Z2 com acelerações) conta como Z2
    const w1 = plan.weeks[1];
    const strides = w1.sessions.find((s) => s.target.id.endsWith('_s'));
    assert.ok(strides);
    const p1 = weekProgress(w1, [{ id: 'e', timestamp: ts(15), targetId: strides.target.id, distanceKm: 5 }], plan.race);
    assert.equal(p1.doneCount, 1);
  });

  it('dias da semana: longão ao fim de semana, qualidade longe dele, prova no dia real', () => {
    const plan = buildRacePlan({ raceId: '10k', raceDate: '2027-01-30', runsPerWeek: 4, runDays: [0, 2, 3, 5], today });
    const w = plan.weeks[1];
    assert.deepEqual(w.sessions.map((s) => s.day), [0, 2, 3, 5]);
    assert.equal(w.sessions.find((s) => s.kind === 'long_run').day, 5);
    const qDay = w.sessions.find((s) => s.kind === 'tempo' || s.kind === 'intervals').day;
    assert.equal(qDay, 2, 'qualidade a 3 dias do longão de sábado');
    const race = plan.weeks.at(-1);
    assert.equal(race.sessions.find((s) => s.kind === 'race').day, 5, 'prova num sábado');
    assert.ok(race.sessions.filter((s) => s.kind !== 'race').every((s) => s.day !== null && s.day < 4), 'leves antes da prova, sem ser na véspera');
    assert.deepEqual(plan.meta.runDays, [0, 2, 3, 5]);
    // Dias inválidos ou em número diferente das corridas: usa os dias por omissão
    assert.deepEqual(buildRacePlan({ raceId: '10k', raceDate: '2027-01-30', runsPerWeek: 3, runDays: [1, 2], today }).meta.runDays, defaultRunDays(3));
    assert.ok(assignDays([{ kind: 'z2_easy' }, { kind: 'long_run' }], [3]).every((s) => s.day === null));
  });

  it('hoje no plano: sessão do dia e a próxima', () => {
    const plan = buildRacePlan({ raceId: '10k', raceDate: '2027-01-31', runsPerWeek: 3, today });
    // Dias por omissão com 3 corridas: terça, quinta, domingo
    const tue = todayInPlan(plan, [], new Date(2026, 11, 8, 10));
    assert.equal(tue.weekIndex, 0);
    assert.equal(tue.todaySession.day, 1);
    assert.equal(tue.next.day, 3);
    const wed = todayInPlan(plan, [], new Date(2026, 11, 9, 10));
    assert.equal(wed.todaySession, null);
    assert.equal(wed.next.day, 3);
    const sun = todayInPlan(plan, [], new Date(2026, 11, 13, 10));
    assert.equal(sun.todaySession.kind, 'long_run');
    assert.equal(sun.nextInNextWeek, true);
    assert.equal(todayInPlan(plan, [], new Date(2026, 10, 1)), null);
  });
});

describe('runPlan — começar a correr', () => {
  const plan = buildStartPlan({ today, runDays: [0, 2, 4] });

  it('9 semanas de 3 sessões nos dias escolhidos, com o tempo a correr sempre a subir', () => {
    assert.equal(plan.ok, true);
    assert.equal(plan.weeks.length, 9);
    let prevRun = 0;
    for (const w of plan.weeks) {
      assert.equal(w.sessions.length, 3);
      assert.deepEqual(w.sessions.map((x) => x.day), [0, 2, 4]);
      const rw = w.sessions.find((x) => x.kind === 'run_walk').target;
      const runSec = rw.steps.filter((st) => st.kind === 'run').reduce((t, st) => t + st.seconds, 0);
      assert.ok(runSec >= prevRun, `semana ${w.index + 1}: ${runSec} s a correr`);
      assert.ok(rw.steps[0].kind === 'walk' && rw.steps.at(-1).kind === 'walk');
      prevRun = runSec;
    }
    assert.equal(prevRun, 30 * 60);
  });

  it('acaba nos primeiros 5 km, que contam pela distância ou pelo objetivo de 5 km', () => {
    const last = plan.weeks.at(-1);
    assert.equal(last.sessions.at(-1).kind, 'race');
    const ts = last.start.getTime() + 4 * 86400000 + 9 * 3600000;
    const prog = weekProgress(last, [{ distanceKm: 5.02, durationSeconds: 2100, timestamp: ts }], plan.race);
    assert.equal(prog.sessions.at(-1).done, true);
  });

  it('as sessões guiadas e as corridas livres de 2 km ou mais contam para as sessões da semana', () => {
    const w = plan.weeks[0];
    const at = (d) => w.start.getTime() + d * 86400000 + 8 * 3600000;
    const runs = [
      { distanceKm: 2.6, durationSeconds: 1700, timestamp: at(0), targetId: 'guided_run_walk' },
      { distanceKm: 2.1, durationSeconds: 1500, timestamp: at(2) }
    ];
    assert.equal(weekProgress(w, runs, plan.race).doneCount, 2);
  });

  it('criado ao fim de semana, começa na segunda seguinte', () => {
    const sat = buildStartPlan({ today: new Date(2026, 11, 12, 10) });
    assert.equal(sat.weeks[0].start.getTime(), new Date(2026, 11, 14).getTime());
    assert.equal(currentWeekIndex(sat, new Date(2026, 11, 12, 10)), -1);
  });

  it('a configuração guardada reconstrói o mesmo plano a partir da data de criação', () => {
    const again = buildPlanFromConfig({ kind: 'start', runDays: [0, 2, 4], createdAt: today.getTime() }, new Date(2027, 0, 20));
    assert.equal(again.kind, 'start');
    assert.equal(again.weeks[0].start.getTime(), plan.weeks[0].start.getTime());
  });
});

describe('runPlan — manter a forma', () => {
  it('ciclo de 4 semanas com a última mais leve, um treino forte e um longão por semana', () => {
    for (const runs of [2, 3, 4, 5]) {
      const plan = buildMaintainPlan({ createdAt: today, now: today, runsPerWeek: runs, weeklyKm: 30 });
      assert.equal(plan.weeks.length, 4);
      assert.equal(plan.cycle, 1);
      assert.equal(plan.weeks[3].phase, 'recovery');
      assert.ok(plan.weeks[3].km < plan.weeks[2].km);
      for (const w of plan.weeks) {
        assert.equal(w.sessions.length, runs);
        assert.equal(w.sessions.filter((x) => x.kind === 'long_run').length, 1);
        assert.equal(w.sessions.filter((x) => x.kind === 'tempo' || x.kind === 'intervals').length, 1);
        assert.ok(w.sessions.find((x) => x.kind === 'long_run').target.value <= 16);
      }
    }
  });

  it('avança de ciclo com o tempo e varia o treino forte entre ciclos', () => {
    const c1 = buildMaintainPlan({ createdAt: today, now: today, weeklyKm: 25 });
    const c2 = buildMaintainPlan({ createdAt: today, now: new Date(2027, 0, 6), weeklyKm: 25 });
    assert.equal(c2.cycle, 2);
    assert.equal(currentWeekIndex(c2, new Date(2027, 0, 6)), 0);
    assert.notEqual(c1.weeks[0].sessions.find((x) => x.kind === 'intervals' || x.kind === 'tempo').target.id, c2.weeks[0].sessions.find((x) => x.kind === 'intervals' || x.kind === 'tempo').target.id);
  });

  it('o volume fica perto do habitual (manter, não subir)', () => {
    const plan = buildMaintainPlan({ createdAt: today, now: today, runsPerWeek: 4, weeklyKm: 30 });
    for (const w of plan.weeks.slice(0, 3)) assert.ok(w.km >= 24 && w.km <= 36, `${w.km} km`);
    assert.ok(describePlan(plan).length > 0);
  });
});
