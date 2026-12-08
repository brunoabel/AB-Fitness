/**
 * Schema do perfil de treino recolhido pelo Onboarding do AB Coach.
 * Espelha a tabela public.user_fitness_profiles (supabase/migrations/20261108_user_fitness_profiles.sql).
 *
 * @typedef {'male'|'female'|'other'} Gender
 * @typedef {'hypertrophy'|'fat_loss'|'strength'|'conditioning'} PrimaryGoal
 * @typedef {'beginner'|'intermediate'|'advanced'} ExperienceLevel
 * @typedef {'gym'|'home_gym'|'bodyweight'} TrainingLocation
 * @typedef {'ppl'|'upper_lower'|'arnold'|'full_body'|'auto'} SplitPreference
 * @typedef {'shoulder'|'lower_back'|'knee'|'wrist_elbow'|'hip'} Injury
 * @typedef {'upper_chest'|'back_vtaper'|'glutes_hams'|'arms'|'shoulders'|'quads'} PriorityMuscle
 * @typedef {'futebol_futsal'|'corrida'|'padel_tenis'|'boxe_lutas'|'basquetebol'|'natacao'|'ciclismo'|'outro'} Sport
 * @typedef {'recreational'|'moderate'|'competitive'} SportIntensity
 * @typedef {'gym_first'|'sport_first'|'split_hours'} SessionOrder
 *
 * @typedef {Object} FitnessProfile
 * @property {Gender} gender
 * @property {number} age
 * @property {number} weightKg
 * @property {number} heightCm
 * @property {PrimaryGoal} primaryGoal
 * @property {ExperienceLevel} experienceLevel
 * @property {TrainingLocation} trainingLocation
 * @property {3|4|5|6} daysPerWeek
 * @property {45|60|75} sessionMinutes
 * @property {SplitPreference} splitPreference
 * @property {Injury[]} injuries
 * @property {PriorityMuscle[]} priorityMuscles
 * @property {boolean|null} hasSport
 * @property {Sport[]} sports
 * @property {number[]} sportDays
 * @property {SportIntensity|null} sportIntensity
 * @property {SessionOrder|null} sessionOrder
 * @property {number|null} [footballMatchDay] dia do jogo (0 = segunda ... 6 = domingo, como sportDays), Modo Futebol
 * @property {'gk'|'def'|'mid'|'fwd'|null} [footballPosition]
 */

import { localized, localizedMap, tr } from '../../i18n/tr.js';

// Textos em src/i18n/locales/<idioma>/onboarding.json (os literais abaixo são a referência PT-PT)
export const GENDERS = localized('onboarding:genders', [
  { id: 'male', label: 'Masculino', icon: 'Mars' },
  { id: 'female', label: 'Feminino', icon: 'Venus' },
  { id: 'other', label: 'Prefiro não dizer', icon: 'CircleDashed' }
]);

/** `intensity` (1–4) alimenta as barras de carga dos cartões. */
export const GOALS = localized('onboarding:goals', [
  { id: 'hypertrophy', label: 'Hipertrofia', hint: 'Massa muscular e volume de treino', icon: 'Dumbbell', intensity: 3 },
  { id: 'strength', label: 'Força', hint: 'Cargas máximas nos movimentos básicos', icon: 'Weight', intensity: 4 },
  { id: 'fat_loss', label: 'Recomposição', hint: 'Perder gordura e manter músculo', icon: 'Flame', intensity: 2 },
  { id: 'conditioning', label: 'Condicionamento', hint: 'Fôlego, densidade e resistência', icon: 'HeartPulse', intensity: 3 }
], ['label', 'hint']);

export const LEVELS = localized('onboarding:levels', [
  { id: 'beginner', label: 'Iniciante', hint: 'Menos de 6 meses de treino consistente', icon: 'Sprout', intensity: 1 },
  { id: 'intermediate', label: 'Intermédio', hint: '6 meses a 2 anos', icon: 'TrendingUp', intensity: 2 },
  { id: 'advanced', label: 'Avançado', hint: 'Mais de 2 anos, técnica sólida', icon: 'Trophy', intensity: 4 }
], ['label', 'hint']);

/** `environments`: ambientes do catálogo de exercícios disponíveis em cada local. */
export const LOCATIONS = localized('onboarding:locations', [
  { id: 'gym', label: 'Ginásio completo', hint: 'Máquinas, barras, cabos e halteres', icon: 'Building2', environments: ['gym', 'home_minimal', 'home_no_equip'] },
  { id: 'home_gym', label: 'Casa com equipamento', hint: 'Halteres, elásticos e barra fixa', icon: 'House', environments: ['home_minimal', 'home_no_equip'] },
  { id: 'bodyweight', label: 'Só peso corporal', hint: 'Calistenia, sem equipamento', icon: 'PersonStanding', environments: ['home_no_equip'] }
], ['label', 'hint']);

/** Dias de treino por frequência, segundo o gerador (0 = segunda … 6 = domingo). */
export const TRAINING_DAYS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };

/** Metadados dos 7 dias da semana (0 = segunda ... 6 = domingo; dayId espelha Date.getDay()). */
export const WEEK_DAYS = localized('onboarding:weekDays', [
  { index: 0, dayId: 1, letter: 'S', short: 'Seg', name: 'Segunda-feira' },
  { index: 1, dayId: 2, letter: 'T', short: 'Ter', name: 'Terça-feira' },
  { index: 2, dayId: 3, letter: 'Q', short: 'Qua', name: 'Quarta-feira' },
  { index: 3, dayId: 4, letter: 'Q', short: 'Qui', name: 'Quinta-feira' },
  { index: 4, dayId: 5, letter: 'S', short: 'Sex', name: 'Sexta-feira' },
  { index: 5, dayId: 6, letter: 'S', short: 'Sáb', name: 'Sábado' },
  { index: 6, dayId: 0, letter: 'D', short: 'Dom', name: 'Domingo' }
], ['letter', 'short', 'name']);

export const formatTrainingDays = (days) => {
  if (!Array.isArray(days) || days.length === 0) return '';
  return [...days]
    .sort((a, b) => a - b)
    .map((idx) => WEEK_DAYS.find((w) => w.index === idx)?.short)
    .filter(Boolean)
    .join(' · ');
};

export const SPLIT_SUMMARY = {
  2: 'Full Body A / B',
  3: 'Full Body A / B / C',
  4: 'Upper / Lower · Upper / Lower',
  5: 'Push / Pull / Legs / Upper / Lower',
  6: 'Push / Pull / Legs × 2'
};

/** Mesma divisão que SPLIT_SUMMARY, em português simples — usada para quem é iniciante. */
export const SPLIT_SUMMARY_SIMPLE = localizedMap('onboarding:splitSimple', {
  2: 'Corpo inteiro, 2 treinos diferentes',
  3: 'Corpo inteiro, 3 treinos diferentes',
  4: 'Metade de cima e metade de baixo do corpo, 2 vezes por semana',
  5: 'Empurrar, puxar e pernas, mais um dia de cima e um de baixo',
  6: 'Empurrar, puxar e pernas, 2 vezes por semana'
});

export const DAYS = [2, 3, 4, 5, 6];
export const MINUTES = [45, 60, 75];

/** Split que o gerador aplica para cada frequência semanal. */
export const SPLIT_BY_DAYS = { 2: 'full_body', 3: 'full_body', 4: 'upper_lower', 5: 'ppl', 6: 'ppl' };

/** Equipamento em casa (ids iguais aos de src/engine/exerciseMeta.js EQUIPMENT_ITEMS). */
export const HOME_EQUIPMENT = localized('onboarding:equipment', [
  { id: 'dumbbell', label: 'Halteres' },
  { id: 'bench', label: 'Banco' },
  { id: 'pull_up_bar', label: 'Barra fixa' },
  { id: 'bands', label: 'Elásticos' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'barbell', label: 'Barra e anilhas' },
  { id: 'box', label: 'Caixa ou degrau' },
  { id: 'stability_ball', label: 'Bola suíça' },
  { id: 'medicine_ball', label: 'Bola medicinal' },
  { id: 'foam_roller', label: 'Rolo de espuma' },
  { id: 'rings', label: 'Argolas' },
  { id: 'ab_wheel', label: 'Roda abdominal' },
  { id: 'jump_rope', label: 'Corda de saltar' }
]);
/** Pré-seleção ao escolher "Casa com equipamento" (o utilizador ajusta). */
export const DEFAULT_HOME_EQUIPMENT = ['dumbbell', 'bench', 'pull_up_bar', 'bands'];

export const INJURIES = localized('onboarding:injuries', [
  { id: 'shoulder', label: 'Ombro' },
  { id: 'lower_back', label: 'Lombar' },
  { id: 'knee', label: 'Joelho' },
  { id: 'wrist_elbow', label: 'Punho / cotovelo' },
  { id: 'hip', label: 'Quadril' }
]);

export const PRIORITY_MUSCLES = localized('onboarding:priorityMuscles', [
  { id: 'upper_chest', label: 'Peitoral superior' },
  { id: 'back_vtaper', label: 'Dorsal / V-taper' },
  { id: 'glutes_hams', label: 'Glúteos / posterior' },
  { id: 'arms', label: 'Braços' },
  { id: 'shoulders', label: 'Ombros' },
  { id: 'quads', label: 'Quadríceps' }
]);
export const MAX_PRIORITY = 2;

/** Catálogo de modalidades do screening de atleta híbrido. */
export const SPORTS = localized('onboarding:sports', [
  { id: 'futebol_futsal', label: 'Futebol' },
  { id: 'corrida', label: 'Corrida / Running' },
  { id: 'padel_tenis', label: 'Padel / Ténis' },
  { id: 'boxe_lutas', label: 'Boxe / Lutas' },
  { id: 'basquetebol', label: 'Basquetebol' },
  { id: 'natacao', label: 'Natação' },
  { id: 'ciclismo', label: 'Ciclismo' },
  { id: 'outro', label: 'Outro' }
]);

export const SPORT_INTENSITIES = localized('onboarding:sportIntensities', [
  { id: 'recreational', label: 'Lazer / Recreativo' },
  { id: 'moderate', label: 'Moderado' },
  { id: 'competitive', label: 'Competitivo / Alta Performance' }
]);

export const SESSION_ORDERS = localized('onboarding:sessionOrders', [
  { id: 'gym_first', label: 'Antes do desporto' },
  { id: 'sport_first', label: 'Depois do desporto' },
  { id: 'split_hours', label: 'Em momentos totalmente separados' }
]);

/** Desportos de alto impacto nos membros inferiores: disparam a regra anti-fadiga de pernas. */
export const HIGH_IMPACT_LEG_SPORTS = ['futebol_futsal', 'corrida', 'padel_tenis', 'basquetebol'];

/** Regiões do módulo de alongamentos/prevenção (src/data/recoveryProtocols.js) relevantes por desporto. */
export const SPORT_PREVENTION_REGIONS = {
  futebol_futsal: ['adutores', 'gemeos', 'posteriores', 'quadriceps'],
  corrida: ['gemeos', 'posteriores', 'quadriceps'],
  padel_tenis: ['ombros', 'trapezio', 'adutores'],
  boxe_lutas: ['ombros', 'trapezio', 'triceps'],
  basquetebol: ['gemeos', 'quadriceps', 'posteriores', 'adutores'],
  natacao: ['ombros', 'trapezio', 'costas'],
  ciclismo: ['quadriceps', 'posteriores', 'gemeos'],
  outro: ['quadriceps', 'posteriores']
};

/** Dias (0–6) em que há desporto e também ginásio agendado. */
export function overlapSportDays(profile) {
  const gymDays = new Set(profile.trainingDays || []);
  return (profile.sportDays || []).filter((d) => gymDays.has(d));
}

/** Veredito dinâmico do AB Coach para o screening de atleta híbrido. */
export function sportVerdict(profile) {
  if (profile.hasSport !== true) return null;
  if (!profile.sports?.length || !profile.sportDays?.length || !profile.sportIntensity) {
    return tr('onboarding:verdict.incomplete');
  }
  const highImpact = profile.sports.some((s) => HIGH_IMPACT_LEG_SPORTS.includes(s));
  const risky = profile.sportIntensity !== 'recreational';
  const overlap = overlapSportDays(profile);

  if (profile.sports.includes('futebol_futsal') && Number.isInteger(profile.footballMatchDay)) {
    return tr('onboarding:verdict.football');
  }
  if (highImpact && risky) {
    return tr('onboarding:verdict.highImpact');
  }
  if (overlap.length > 0) {
    return tr('onboarding:verdict.overlap');
  }
  if (profile.sportIntensity === 'competitive') {
    return tr('onboarding:verdict.competitive');
  }
  return tr('onboarding:verdict.default');
}

/** @type {FitnessProfile} */
export const DEFAULT_PROFILE = {
  gender: null,
  age: 25,
  weightKg: 75,
  heightCm: 175,
  primaryGoal: null,
  experienceLevel: null,
  trainingLocation: null,
  equipment: [],
  daysPerWeek: null,
  trainingDays: null,
  sessionMinutes: null,
  splitPreference: 'auto',
  injuries: [],
  priorityMuscles: [],
  hasSport: null,
  sports: [],
  otherSport: '',
  sportDays: [],
  sportIntensity: null,
  sessionOrder: null,
  footballMatchDay: null,
  footballPosition: null
};

const PROFILE_ARRAY_FIELDS = new Set(['equipment', 'injuries', 'priorityMuscles', 'sports', 'sportDays']);
const PROFILE_NUMERIC_DEFAULTS = new Set(['age', 'weightKg', 'heightCm']);

/** Garante um perfil seguro mesmo quando valores guardados trazem null/undefined da BD. */
export function normalizeProfile(saved) {
  const base = {
    ...DEFAULT_PROFILE,
    equipment: [],
    injuries: [],
    priorityMuscles: [],
    sports: [],
    sportDays: []
  };
  if (!saved || typeof saved !== 'object') return base;
  for (const key of Object.keys(DEFAULT_PROFILE)) {
    const val = saved[key];
    if (PROFILE_ARRAY_FIELDS.has(key)) {
      base[key] = Array.isArray(val) ? [...val] : [];
      continue;
    }
    if (key === 'trainingDays') {
      base[key] = Array.isArray(val) ? [...val] : null;
      continue;
    }
    if (PROFILE_NUMERIC_DEFAULTS.has(key)) {
      base[key] = val !== null && val !== undefined && Number.isFinite(Number(val)) ? Number(val) : DEFAULT_PROFILE[key];
      continue;
    }
    if (val !== null && val !== undefined) {
      base[key] = val;
    }
  }
  return base;
}

/** Uma etapa é válida quando todos os campos que exige estão preenchidos (arrays exigem pelo menos 1 item). */
export function fieldsFilled(profile, fields = []) {
  return fields.every((k) => {
    const v = profile[k];
    if (Array.isArray(v)) return v.length > 0;
    return v !== null && v !== undefined;
  });
}

const VALID_GENDERS = new Set(['male', 'female', 'other']);
const VALID_GOALS = new Set(['hypertrophy', 'fat_loss', 'strength', 'conditioning']);
const VALID_LEVELS = new Set(['beginner', 'intermediate', 'advanced']);
const VALID_LOCATIONS = new Set(['gym', 'home_gym', 'bodyweight']);
const VALID_SPLITS = new Set(['ppl', 'upper_lower', 'arnold', 'full_body', 'auto']);
const VALID_MINUTES = new Set([45, 60, 75]);
const VALID_INTENSITIES = new Set(['recreational', 'moderate', 'competitive']);
const VALID_SESSION_ORDERS = new Set(['gym_first', 'sport_first', 'split_hours']);

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function footballColumns(p) {
  if (!(p.sports || []).includes('futebol_futsal')) return {};
  const out = {};
  if (Number.isInteger(p.footballMatchDay) && p.footballMatchDay >= 0 && p.footballMatchDay <= 6) out.football_match_day = p.footballMatchDay;
  if (['gk', 'def', 'mid', 'fwd'].includes(p.footballPosition)) out.football_position = p.footballPosition;
  return out;
}

/** Converte para uma linha da tabela user_fitness_profiles (snake_case), respeitando todos os CHECKs do Postgres. */
export function toRow(userId, p = {}) {
  const gender = VALID_GENDERS.has(p.gender) ? p.gender : 'other';
  const age = Math.round(clampNumber(p.age, 14, 90, 25));
  const weightKg = Math.round(clampNumber(p.weightKg, 30, 250, 70) * 10) / 10;
  const heightCm = Math.round(clampNumber(p.heightCm, 120, 230, 175));
  const primaryGoal = VALID_GOALS.has(p.primaryGoal) ? p.primaryGoal : 'hypertrophy';
  const experienceLevel = VALID_LEVELS.has(p.experienceLevel) ? p.experienceLevel : 'beginner';
  const trainingLocation = VALID_LOCATIONS.has(p.trainingLocation) ? p.trainingLocation : 'gym';
  const daysPerWeek = Math.round(clampNumber(p.daysPerWeek, 2, 6, 4));
  const rawMinutes = Number(p.sessionMinutes);
  const sessionMinutes = VALID_MINUTES.has(rawMinutes) ? rawMinutes : 60;
  const splitPreference = VALID_SPLITS.has(p.splitPreference) ? p.splitPreference : 'auto';
  const sportIntensity = VALID_INTENSITIES.has(p.sportIntensity) ? p.sportIntensity : null;
  const sessionOrder = VALID_SESSION_ORDERS.has(p.sessionOrder) ? p.sessionOrder : null;

  return {
    user_id: userId,
    gender,
    age,
    weight_kg: weightKg,
    height_cm: heightCm,
    primary_goal: primaryGoal,
    experience_level: experienceLevel,
    training_location: trainingLocation,
    equipment: trainingLocation === 'gym' ? [] : Array.isArray(p.equipment) ? p.equipment : [],
    days_per_week: daysPerWeek,
    session_minutes: sessionMinutes,
    split_preference: splitPreference,
    injuries: Array.isArray(p.injuries) ? p.injuries : [],
    priority_muscles: Array.isArray(p.priorityMuscles) ? p.priorityMuscles : [],
    has_sport: Boolean(p.hasSport),
    sports: Array.isArray(p.sports) ? p.sports : [],
    other_sport: p.otherSport || null,
    sport_days: Array.isArray(p.sportDays) ? p.sportDays : [],
    sport_intensity: sportIntensity,
    session_order: sessionOrder,
    // Modo Futebol (migration 20261151): só vai quando há valor, para não partir a sincronização de quem não joga
    ...footballColumns(p),
    onboarding_completed_at: new Date().toISOString()
  };
}

export const labelOf = (list, id) => list.find((o) => o.id === id)?.label || '—';

/**
 * Modo simples: esconde jargão de treino avançado (tipo de série, 1RM estimado, etc.) da
 * interface para quem respondeu "Iniciante" no onboarding. Sem perfil guardado (convidado
 * que ainda não passou pelo onboarding), assume-se o modo simples por omissão — mais seguro
 * para quem nunca treinou do que mostrar jargão logo de início.
 */
export const isBeginnerProfile = (profile) => !profile || profile.experienceLevel === 'beginner';

const LEGACY_GOAL_MAP = { hypertrophy: 'hypertrophy', fat_loss: 'fat_loss', strength: 'strength', conditioning: 'fat_loss' };
const LEGACY_FOCUS_BY_PRIORITY = {
  upper_chest: 'arms_chest', arms: 'arms_chest', shoulders: 'arms_chest',
  back_vtaper: 'back_posture', glutes_hams: 'legs_glutes', quads: 'legs_glutes'
};

/** Formato antigo do perfil (ab_fitness_user_profile_v1), lido pelo AB Coach e pelo dashboard. */
export function toLegacyProfile(profile) {
  return {
    goal: LEGACY_GOAL_MAP[profile.primaryGoal] || 'hypertrophy',
    experience: profile.experienceLevel,
    frequencyDays: profile.daysPerWeek,
    trainingDays: profile.trainingDays,
    focusMuscle: LEGACY_FOCUS_BY_PRIORITY[profile.priorityMuscles?.[0]] || 'balanced',
    createdAt: new Date().toISOString(),
    fitnessProfile: profile
  };
}
