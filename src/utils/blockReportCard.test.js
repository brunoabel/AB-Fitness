import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildBlockReportCardContent, buildBlockReportHero, buildBlockReportStatCols } from './blockReportCard.js';

describe('blockReportCard · lógica pura', () => {
  const baseReport = {
    block: { title: 'Hipertrofia Base', badge: '6 semanas' },
    workoutsCompleted: 21,
    totalVolumeKg: 128400,
    totalRunKm: 0,
    consistencyPct: 88,
    currentWeek: 6,
    totalWeeks: 6,
    isFinished: true,
    topProgressions: [
      { exerciseName: 'Supino Reto', deltaKg: 12.5, deltaPct: 14, best1RM: 102.5 },
      { exerciseName: 'Agachamento Livre', deltaKg: 15, deltaPct: 12, best1RM: 140 }
    ]
  };

  it('mantém o contrato de buildBlockReportCardContent', () => {
    const content = buildBlockReportCardContent(baseReport);
    assert.equal(content.headline, 'Hipertrofia Base');
    assert.equal(content.subline, '6 semanas concluídas · 6 semanas');
    assert.equal(content.stats.length, 3);
    assert.equal(content.progressions.length, 2);
  });

  it('escolhe a principal progressão como herói e mostra Semanas, Sessões e Volume em baixo', () => {
    const hero = buildBlockReportHero(baseReport);
    assert.equal(hero.kind, 'progression');
    assert.equal(hero.value, '+14');
    assert.equal(hero.unit, '%');
    assert.equal(hero.label, 'Supino Reto');

    const cols = buildBlockReportStatCols(baseReport, hero);
    assert.deepEqual(cols, [
      ['Semanas', '6'],
      ['Sessões', '21'],
      ['Volume', '128,4 t']
    ]);
  });

  it('não repete o volume em baixo quando o volume já é o herói', () => {
    const volReport = {
      ...baseReport,
      isFinished: false,
      currentWeek: 3,
      topProgressions: []
    };
    const hero = buildBlockReportHero(volReport);
    assert.equal(hero.kind, 'volume');
    assert.equal(hero.value, '128,4');
    assert.equal(hero.unit, 't');

    const cols = buildBlockReportStatCols(volReport, hero);
    assert.deepEqual(cols, [
      ['Semanas', '3/6'],
      ['Sessões', '21'],
      ['Consistência', '88%']
    ]);
  });

  it('usa corrida ou consistência como fallback de herói conforme os dados disponíveis', () => {
    const runHero = buildBlockReportHero({ ...baseReport, topProgressions: [], totalRunKm: 42.5, runsCompleted: 8 });
    assert.equal(runHero.kind, 'run');
    assert.equal(runHero.value, '42,5');
    assert.equal(runHero.unit, 'km');

    const consistencyHero = buildBlockReportHero({
      ...baseReport,
      topProgressions: [],
      totalRunKm: 0,
      totalVolumeKg: 0,
      consistencyPct: 75
    });
    assert.equal(consistencyHero.kind, 'consistency');
    assert.equal(consistencyHero.value, '75');
    assert.equal(consistencyHero.unit, '%');
    const cols = buildBlockReportStatCols({ ...baseReport, totalVolumeKg: 0 }, consistencyHero);
    assert.deepEqual(cols, [
      ['Semanas', '6'],
      ['Sessões', '21']
    ]);
  });
});
