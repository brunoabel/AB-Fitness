import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import i18n from 'i18next';
import { nameKey, exerciseName, muscleName, equipmentName } from './exerciseNames.js';

const dir = fileURLToPath(new URL('./locales/', import.meta.url));
const read = (lng) => JSON.parse(readFileSync(`${dir}${lng}/exercises.json`, 'utf8'));
const PT = read('pt-PT');

const DAYS = /^(Segunda|Terça|Quarta|Quinta|Sexta)-feira$|^Sábado$|^Domingo$/;
const MUSCLE_FIELDS = new Set(['primary_muscle', 'secondary_muscles', 'grupo', 'target', 'targetGroup', 'alvo', 'porcao']);

/** Recolhe nomes (name/nome) e músculos de todas as exportações de um módulo de dados. */
function collect(node, out, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 8) return;
  if (Array.isArray(node)) return node.forEach((x) => collect(x, out, depth + 1));
  for (const [k, v] of Object.entries(node)) {
    if ((k === 'name' || k === 'nome') && typeof v === 'string') out.names.add(v);
    else if (MUSCLE_FIELDS.has(k) && typeof v === 'string') out.muscles.add(v);
    else if (MUSCLE_FIELDS.has(k) && Array.isArray(v)) v.forEach((m) => typeof m === 'string' && out.muscles.add(m));
    else collect(v, out, depth + 1);
  }
}

test('nameKey ignora acentos, maiúsculas e pontuação', () => {
  assert.equal(nameKey('Supino Reto com Barra'), 'supino-reto-com-barra');
  assert.equal(nameKey('Elevação Lateral "Cruz de Ferro" (Iron Cross)'), 'elevacao-lateral-cruz-de-ferro-iron-cross');
  assert.equal(nameKey('Agachamento livre'), nameKey('Agachamento Livre'));
});

test('todos os exercícios e músculos dos dados têm tradução', async () => {
  const out = { names: new Set(), muscles: new Set() };
  for (const f of ['exerciseCatalog', 'exercises100', 'openExercisesBatch', 'homeExercises', 'workouts', 'workoutGenerator', 'exerciseVideos', 'recoveryProtocols']) {
    collect(Object.values(await import(`../data/${f}.js`)), out);
  }
  const names = [...out.names].filter((n) => !DAYS.test(n) && !PT.names[nameKey(n)]);
  const muscles = [...out.muscles].filter((m) => m.length <= 60 && !PT.muscles[nameKey(m)]);
  assert.deepEqual(names, [], 'exercícios sem tradução em locales/*/exercises.json');
  assert.deepEqual(muscles, [], 'músculos sem tradução em locales/*/exercises.json');
});

test('PT-PT mantém o nome guardado; inglês traduz; desconhecido fica igual', async () => {
  assert.equal(exerciseName('Agachamento livre'), 'Agachamento livre');
  assert.equal(exerciseName('Gêmeos Sentado'), 'Gémeos Sentado');
  assert.equal(exerciseName('Exercício que não existe'), 'Exercício que não existe');
  assert.equal(muscleName('Abdômen'), 'Abdómen');

  i18n.addResourceBundle('en', 'exercises', read('en'));
  await i18n.changeLanguage('en');
  try {
    assert.equal(exerciseName('Supino Reto com Barra'), 'Barbell Bench Press');
    assert.equal(exerciseName('Exercício que não existe'), 'Exercício que não existe');
    assert.equal(muscleName('Quadríceps'), 'Quads');
    assert.equal(muscleName('lombar'), 'lower back');
    assert.equal(equipmentName('dumbbell'), 'Dumbbell');
    assert.equal(exerciseName(undefined), undefined);
  } finally {
    await i18n.changeLanguage('pt-PT');
  }
});
