/**
 * Dados da apresentação do PRO (puros): sessão de exemplo tirada do plano real do atleta e os cenários
 * da demonstração "Hoje, ajustado". Rotulados "Exemplo" no ecrã: nunca se fazem passar por dados do dia.
 */
import { getExerciseMeta } from '../../../engine/exerciseMeta.js';
import { tr } from '../../../i18n/tr.js';

export const DEMO_PROFILE = { primaryGoal: 'hypertrophy', experienceLevel: 'intermediate', daysPerWeek: 4, sessionMinutes: 60, trainingLocation: 'gym' };

export const DEMO_SCENARIOS = [
  { id: 'sleep', label: tr('pro:demo.dormiMal'), signals: { readiness: 52 } },
  { id: 'run', label: tr('pro:demo.longaoOntem'), signals: { runYesterday: { kind: 'long', distanceKm: 16 } } },
  { id: 'shoulder', label: tr('pro:demo.dorNoOmbro'), signals: { painAreas: ['shoulder'] } }
];

const LEGS = new Set(['quads', 'hamstrings', 'glutes']);

/** Junta os sinais dos cenários ativos. */
export function scenarioSignals(activeIds) {
  const set = new Set(activeIds || []);
  return DEMO_SCENARIOS.filter((s) => set.has(s.id)).reduce((acc, s) => {
    const next = { ...acc, ...s.signals };
    if (acc.painAreas && s.signals.painAreas) next.painAreas = [...acc.painAreas, ...s.signals.painAreas];
    return next;
  }, {});
}

/**
 * 4 exercícios da semana 1 do plano: um composto de pernas, um empurrar com ombro sensível e dois acessórios,
 * para que cada cenário mostre o seu efeito.
 */
export function pickDemoSession(mesoPlan) {
  const days = mesoPlan?.weeks?.[0]?.plan || mesoPlan?.plan || [];
  const all = days.flatMap((d) => (Array.isArray(d.exercises) ? d.exercises : []));
  const seen = new Set();
  const uniq = all.filter((e) => e?.id && !seen.has(e.id) && seen.add(e.id));
  const metaOf = (e) => getExerciseMeta(e) || {};
  const compound = (m) => m.repClass === 'heavy' || m.repClass === 'compound';
  const leg = uniq.find((e) => compound(metaOf(e)) && Object.entries(metaOf(e).muscles || {}).some(([k, v]) => v === 1 && LEGS.has(k)));
  const push = uniq.find((e) => compound(metaOf(e)) && metaOf(e).contra?.shoulder);
  const picked = [push, leg].filter(Boolean);
  for (const e of uniq) {
    if (picked.length >= 4) break;
    if (!picked.includes(e) && !compound(metaOf(e))) picked.push(e);
  }
  return {
    exercises: picked.slice(0, 4).map((e) => ({ id: e.id, name: e.name, defaultSets: Number(e.defaultSets) || 3 }))
  };
}
