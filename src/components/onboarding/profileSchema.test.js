/**
 * profileSchema.test.js — Testes Unitários do Modo Iniciante (progressive disclosure)
 * Executado nativamente com Node.js test runner (`node --test`)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PROFILE, isBeginnerProfile, normalizeProfile } from './profileSchema.js';

describe('profileSchema — isBeginnerProfile (modo simples da interface)', () => {
  it('é verdadeiro quando o onboarding diz "Iniciante"', () => {
    assert.equal(isBeginnerProfile({ experienceLevel: 'beginner' }), true);
  });

  it('é falso para intermédio e avançado', () => {
    assert.equal(isBeginnerProfile({ experienceLevel: 'intermediate' }), false);
    assert.equal(isBeginnerProfile({ experienceLevel: 'advanced' }), false);
  });

  it('por omissão é verdadeiro sem perfil (convidado que ainda não fez onboarding)', () => {
    assert.equal(isBeginnerProfile(null), true);
    assert.equal(isBeginnerProfile(undefined), true);
  });
});

describe('profileSchema — normalizeProfile', () => {
  it('preserva valores por omissão quando o perfil guardado traz nulls', () => {
    const out = normalizeProfile({
      age: null,
      weightKg: null,
      heightCm: undefined,
      injuries: null,
      priorityMuscles: 'quads',
      sports: null,
      sportDays: null,
      equipment: null,
      splitPreference: null,
      otherSport: null,
      primaryGoal: 'strength'
    });
    assert.equal(out.age, DEFAULT_PROFILE.age);
    assert.equal(out.weightKg, DEFAULT_PROFILE.weightKg);
    assert.equal(out.heightCm, DEFAULT_PROFILE.heightCm);
    assert.equal(out.splitPreference, DEFAULT_PROFILE.splitPreference);
    assert.equal(out.otherSport, DEFAULT_PROFILE.otherSport);
    assert.deepEqual(out.injuries, []);
    assert.deepEqual(out.priorityMuscles, []);
    assert.deepEqual(out.sports, []);
    assert.deepEqual(out.sportDays, []);
    assert.deepEqual(out.equipment, []);
    assert.equal(out.primaryGoal, 'strength');
  });

  it('devolve uma cópia segura com arrays independentes quando recebe null', () => {
    const out = normalizeProfile(null);
    out.injuries.push('joelho');
    assert.deepEqual(DEFAULT_PROFILE.injuries, []);
  });
});
