import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { OptionCard, Segmented, Chip, MicroLabel } from './controls';
import {
  INJURIES, PRIORITY_MUSCLES,
  TRAINING_DAYS, WEEK_DAYS, SPLIT_SUMMARY, SPLIT_SUMMARY_SIMPLE, labelOf,
  SPORTS, SPORT_INTENSITIES, SESSION_ORDERS, overlapSportDays, sportVerdict, isBeginnerProfile,
  HOME_EQUIPMENT, DEFAULT_HOME_EQUIPMENT
} from './profileSchema';
import { FOOTBALL_SPORT_ID, FOOTBALL_POSITIONS } from '../../utils/football';
import { buildPlanFromProfile } from '../../data/planFromProfile';
import { sessionStats } from './stageMath';
import GoalStage from './stages/GoalStage';
import LevelStage from './stages/LevelStage';
import BodyStatsStage from './stages/BodyStatsStage';
import WeekPainter from './stages/WeekPainter';
import SportWeekMap from './stages/SportWeekMap';
import SessionTrimmer, { useSessionPreview } from './stages/SessionTrimmer';
import CatalogMatrix from './stages/CatalogMatrix';
import BodyFocusMap from './stages/BodyFocusMap';
import { triggerHaptic } from '../../utils/audio';
import { localized, localizedMap, tr } from '../../i18n/tr.js';

const SPRING = { type: 'spring', stiffness: 300, damping: 28 };
const ARNOLD_SUMMARY = () => tr('onboarding:arnoldSummary');

/** Para quem é iniciante, troca a nomenclatura inglesa (Push/Pull/Legs, Upper/Lower) por português simples. */
export const splitSummaryOf = (p) => {
  if (p.daysPerWeek === 6 && p.splitPreference === 'arnold') return ARNOLD_SUMMARY();
  const table = isBeginnerProfile(p) ? SPLIT_SUMMARY_SIMPLE : SPLIT_SUMMARY;
  return table[p.daysPerWeek];
};

/**
 * O que o AB Coach diz a cada escolha. Só frases cobertas pelo motor (src/engine/prescription.js REP_TABLE,
 * RIR_TABLE e START_SETS; bodyPortfolio; lesões e prioridades passadas ao gerador).
 */
const GOAL_COACH_SIMPLE = localizedMap('onboarding:coach.goalSimple', {
  hypertrophy: 'Séries de 8 a 12 repetições nos exercícios principais, com pausas de 1 a 2 minutos.',
  strength: 'Séries curtas e pesadas, de 5 a 8 repetições, com pausas até 3 minutos.',
  fat_loss: 'Séries mais longas, até 20 repetições, com pausas curtas.',
  conditioning: 'Treino rápido: séries de 10 a 15 repetições e pausas curtas.'
});
const LEVEL_COACH_SIMPLE = localizedMap('onboarding:coach.levelSimple', {
  beginner: 'Paras sempre 2 a 3 repetições antes de não conseguires mais, e começas com 2 a 3 séries por exercício.'
});
const GOAL_COACH = localizedMap('onboarding:coach.goal', {
  hypertrophy: 'Compostos de 8 a 12 repetições, isolamento de 10 a 15 e descansos de 75 a 150 s.',
  strength: 'Básicos pesados de 5 a 8 repetições com descanso até 3 minutos.',
  fat_loss: 'Isolamento de 12 a 20 repetições e descansos curtos, de 60 a 120 s.',
  conditioning: 'Compostos de 10 a 15 repetições e descansos de 45 a 90 s: treino denso.'
});
const LEVEL_COACH = localizedMap('onboarding:coach.level', {
  beginner: 'Paras sempre 2 a 3 repetições antes da falha e começas com 2 a 3 séries por exercício.',
  intermediate: 'Trabalhas a 1 ou 2 repetições da falha, com 3 séries por exercício.',
  advanced: 'Vais até 1 repetição da falha e fazes 4 séries nos básicos pesados.'
});
const coachFor = {
  goal: (p) => (isBeginnerProfile(p) ? GOAL_COACH_SIMPLE : GOAL_COACH)[p.primaryGoal] || null,
  level: (p) => LEVEL_COACH_SIMPLE[p.experienceLevel] || LEVEL_COACH[p.experienceLevel] || null,
  body: (p) => (Number(p.weightKg) > 0 ? tr('onboarding:coach.body') : null),
  restrictions: (p) => {
    const inj = Array.isArray(p.injuries) ? p.injuries : [];
    const pri = Array.isArray(p.priorityMuscles) ? p.priorityMuscles : [];
    const list = (ids, src) => new Intl.ListFormat(tr('common:localeTag'), { type: 'conjunction' }).format(ids.map((id) => labelOf(src, id).toLowerCase()));
    if (inj.length) return tr('onboarding:coach.protect', { zones: list(inj, INJURIES) });
    if (pri.length) return tr('onboarding:coach.priority', { muscles: list(pri, PRIORITY_MUSCLES) });
    return null;
  }
};
// Linhas que dependem do gerador: guardadas pela chave do perfil para não gerar o plano a cada render
const planCache = { key: '', stats: null };
function statsFor(profile, overrides) {
  const p = { ...profile, ...overrides };
  const key = JSON.stringify([p.primaryGoal, p.experienceLevel, p.daysPerWeek, p.trainingDays, p.trainingLocation, p.equipment, p.sessionMinutes, p.splitPreference]);
  if (planCache.key !== key) {
    try {
      const days = p.daysPerWeek || 3;
      const { plan } = buildPlanFromProfile({ ...p, daysPerWeek: days, trainingDays: Array.isArray(p.trainingDays) && p.trainingDays.length === days ? p.trainingDays : TRAINING_DAYS[days], trainingLocation: p.trainingLocation || 'gym', sessionMinutes: p.sessionMinutes || 60 }, {});
      planCache.stats = sessionStats(plan);
    } catch {
      planCache.stats = null;
    }
    planCache.key = key;
  }
  return planCache.stats;
}
coachFor.sport = (p) => sportVerdict(p);
coachFor.minutes = (p) => {
  if (!p.sessionMinutes) return null;
  const st = statsFor(p);
  if (!st?.exercises) return null;
  const minutes = p.sessionMinutes === 75 ? tr('onboarding:minutesOver75') : p.sessionMinutes;
  return tr(p.trainingLocation ? 'onboarding:coach.minutes' : 'onboarding:coach.minutesGym', { minutes, exercises: st.exercises, sets: st.sets });
};
coachFor.location = (p) => {
  if (!p.trainingLocation) return null;
  const st = statsFor(p);
  return st?.exercises ? tr('onboarding:coach.location', { exercises: st.exercises, sets: st.sets }) : null;
};

export const coachLineFor = (stepId, profile) => coachFor[stepId]?.(profile) || null;

function FrequencyStage({ profile, set }) {
  return (
    <div className="space-y-4">
      <WeekPainter profile={profile} set={set} summary={splitSummaryOf} />
      {profile.daysPerWeek === 6 && (
        <Segmented
          label={tr('onboarding:sixDaySplit')}
          value={profile.splitPreference === 'arnold' ? 'arnold' : 'auto'}
          onChange={(v) => set('splitPreference', v)}
          options={[{ id: 'auto', label: 'Push / Pull / Legs' }, { id: 'arnold', label: 'Arnold Split' }]}
        />
      )}
    </div>
  );
}

function MinutesStage({ profile, set }) {
  const preview = useSessionPreview(profile);
  return <SessionTrimmer value={profile.sessionMinutes} onChange={(v) => set('sessionMinutes', v)} preview={preview} />;
}

const ENV_CACHE = { counts: null };
function useEnvironmentCounts() {
  const [counts, setCounts] = useState(ENV_CACHE.counts);
  useEffect(() => {
    if (counts) return undefined;
    let alive = true;
    Promise.all([import('../../data/exerciseCatalog'), import('../../data/openExercisesBatch')]).then(([{ EXERCISE_CATALOG }, { OPEN_CATALOG }]) => {
      const c = {};
      [...Object.values(EXERCISE_CATALOG), ...Object.values(OPEN_CATALOG)].forEach((e) => {
        c[e.environment] = (c[e.environment] || 0) + 1;
      });
      ENV_CACHE.counts = c;
      if (alive) setCounts(c);
    });
    return () => {
      alive = false;
    };
  }, [counts]);
  return counts;
}

function LocationStage({ profile, set }) {
  const counts = useEnvironmentCounts();
  const equipment = profile.equipment || [];
  const selectLocation = (v) => {
    set('trainingLocation', v);
    // Casa com equipamento começa com o kit mais comum; só peso corporal começa vazio
    if (v === 'home_gym' && equipment.length === 0) set('equipment', DEFAULT_HOME_EQUIPMENT);
    if (v === 'bodyweight') set('equipment', equipment.filter((id) => id === 'pull_up_bar'));
  };
  const toggle = (id) => set('equipment', equipment.includes(id) ? equipment.filter((x) => x !== id) : [...equipment, id]);
  const atHome = profile.trainingLocation === 'home_gym' || profile.trainingLocation === 'bodyweight';
  return (
    <CatalogMatrix counts={counts} value={profile.trainingLocation} onSelect={selectLocation}>
      <AnimatePresence initial={false}>
        {atHome && (
          <motion.div key="equip" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
            <div className="space-y-2.5 pt-1">
              <MicroLabel>{tr('onboarding:homeEquipmentQuestion')}</MicroLabel>
              <div className="grid grid-cols-2 gap-2">
                {HOME_EQUIPMENT.map((o) => (
                  <Chip key={o.id} label={o.label} selected={equipment.includes(o.id)} onToggle={() => toggle(o.id)} />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </CatalogMatrix>
  );
}

function SportScreeningControl({ profile, set }) {
  const sports = Array.isArray(profile.sports) ? profile.sports : [];
  const sportDays = Array.isArray(profile.sportDays) ? profile.sportDays : [];
  const overlap = overlapSportDays(profile);

  const chooseHasSport = (value) => {
    triggerHaptic(10);
    set(value ? { hasSport: true } : { hasSport: false, sports: [], otherSport: '', sportDays: [], sportIntensity: null, sessionOrder: null, footballMatchDay: null, footballPosition: null });
  };
  const toggleSport = (id) => {
    const has = sports.includes(id);
    set('sports', has ? sports.filter((x) => x !== id) : [...sports, id]);
  };
  const toggleSportDay = (idx) => {
    triggerHaptic(10);
    const has = sportDays.includes(idx);
    set('sportDays', has ? sportDays.filter((x) => x !== idx) : [...sportDays, idx].sort((a, b) => a - b));
  };

  return (
    <div className="space-y-6">
      <SportWeekMap profile={profile} />
      <div role="radiogroup" aria-label={tr('onboarding:steps.sport.title')} className="space-y-2.5">
        <OptionCard option={{ id: true, label: tr('onboarding:sport.yes'), hint: tr('onboarding:sport.yesHint'), icon: 'Trophy' }} selected={profile.hasSport === true} onSelect={() => chooseHasSport(true)} />
        <OptionCard option={{ id: false, label: tr('onboarding:sport.no'), icon: 'Dumbbell' }} selected={profile.hasSport === false} onSelect={() => chooseHasSport(false)} />
      </div>

      <AnimatePresence initial={false}>
        {profile.hasSport === true && (
          <motion.div key="sport-layers" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
            <div className="space-y-6 pt-1">
              <div className="space-y-2.5">
                <MicroLabel>{tr('onboarding:sport.sports')}</MicroLabel>
                <div className="grid grid-cols-2 gap-2">
                  {SPORTS.map((o) => (
                    <Chip key={o.id} label={o.label} selected={sports.includes(o.id)} onToggle={() => toggleSport(o.id)} />
                  ))}
                </div>
                <AnimatePresence initial={false}>
                  {sports.includes('outro') && (
                    <motion.div key="other-sport" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
                      <input
                        type="text"
                        value={profile.otherSport || ''}
                        onChange={(e) => set('otherSport', e.target.value)}
                        placeholder={tr('onboarding:sport.otherPlaceholder')}
                        className="w-full min-h-[48px] mt-2 px-4 rounded-2xl bg-surface-2 border border-white/[0.07] text-base text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-accent-hover"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <AnimatePresence initial={false}>
                {sports.length > 0 && (
                  <motion.div key="sport-days" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
                    <div className="space-y-2">
                      <MicroLabel>{tr('onboarding:sport.days')}</MicroLabel>
                      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label={tr('onboarding:sport.daysAria')}>
                        {WEEK_DAYS.map((w) => {
                          const on = sportDays.includes(w.index);
                          return (
                            <motion.button
                              key={w.index}
                              type="button"
                              whileTap={{ scale: 0.94 }}
                              onClick={() => toggleSportDay(w.index)}
                              aria-pressed={on}
                              aria-label={`${w.name}: ${on ? tr('onboarding:sport.dayOn') : tr('onboarding:sport.dayOff')}`}
                              className={`h-11 min-w-[44px] rounded-xl flex items-center justify-center text-[12px] font-bold tracking-tight border transition-all cursor-pointer select-none ${
                                on ? 'bg-accent/80 text-white border-accent' : 'bg-surface-2 text-zinc-400 border-white/[0.07] hover:border-white/[0.15]'
                              }`}
                            >
                              {w.letter}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Modo Futebol (futebol de 11): dia de jogo e posição */}
              <AnimatePresence initial={false}>
                {sports.includes(FOOTBALL_SPORT_ID) && sportDays.length > 0 && (
                  <motion.div key="football-match" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <MicroLabel>{tr('onboarding:sport.matchDay')}</MicroLabel>
                        <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label={tr('onboarding:sport.matchDay')}>
                          {WEEK_DAYS.map((w) => {
                            const on = profile.footballMatchDay === w.index;
                            return (
                              <motion.button
                                key={w.index}
                                type="button"
                                role="radio"
                                whileTap={{ scale: 0.94 }}
                                aria-checked={on}
                                aria-label={`${w.name}${on ? `: ${tr('onboarding:sport.matchDayLower')}` : ''}`}
                                onClick={() => {
                                  triggerHaptic(10);
                                  const days = sportDays.includes(w.index) ? sportDays : [...sportDays, w.index].sort((a, b) => a - b);
                                  set({ footballMatchDay: on ? null : w.index, sportDays: days });
                                }}
                                className={`h-11 min-w-[44px] rounded-xl flex items-center justify-center text-[12px] font-bold tracking-tight border transition-all cursor-pointer select-none ${
                                  on ? 'bg-primary text-app border-white' : 'bg-surface-2 text-zinc-400 border-white/[0.07] hover:border-white/[0.15]'
                                }`}
                              >
                                {w.letter}
                              </motion.button>
                            );
                          })}
                        </div>
                        <p className="text-[12px] text-zinc-400">{tr('onboarding:sport.teamDays')}</p>
                      </div>
                      <Segmented label={tr('onboarding:sport.position')} value={profile.footballPosition} onChange={(v) => set('footballPosition', v)} options={FOOTBALL_POSITIONS} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {sportDays.length > 0 && (
                  <motion.div key="sport-intensity" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
                    <Segmented label={tr('onboarding:sport.intensity')} size="lg" value={profile.sportIntensity} onChange={(v) => set('sportIntensity', v)} options={SPORT_INTENSITIES} />
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {profile.sportIntensity && overlap.length > 0 && (
                  <motion.div key="session-order" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden space-y-2">
                    <MicroLabel>{tr('onboarding:sport.sessionOrder')}</MicroLabel>
                    <Segmented value={profile.sessionOrder} onChange={(v) => set('sessionOrder', v)} options={SESSION_ORDERS} />
                  </motion.div>
                )}
              </AnimatePresence>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Um conceito por ecrã. `fields` define quando o CTA fica ativo. */
export const CALIBRATION_STEPS = localized('onboarding:steps', [
  { id: 'level', title: 'Há quanto tempo treinas?', sub: 'Toca ou arrasta na linha.', fields: ['experienceLevel'], render: (p) => <LevelStage value={p.profile.experienceLevel} onSelect={(v) => p.set('experienceLevel', v)} /> },
  { id: 'goal', title: 'Qual é o teu objetivo principal?', sub: 'Muda as repetições e as pausas do teu treino.', fields: ['primaryGoal'], render: (p) => <GoalStage value={p.profile.primaryGoal} simple={isBeginnerProfile(p.profile)} onSelect={(v) => p.set('primaryGoal', v)} /> },
  { id: 'body', title: 'Idade, peso e altura', sub: 'Toca num valor e arrasta a fita.', fields: ['age', 'weightKg', 'heightCm'], render: (p) => <BodyStatsStage {...p} /> },
  { id: 'frequency', title: 'Em que dias treinas?', sub: 'Toca ou arrasta pelos dias.', fields: ['daysPerWeek'], render: (p) => <FrequencyStage {...p} /> },
  {
    id: 'sport',
    title: 'Praticas outro desporto?',
    sub: 'Assim a musculação não tira recuperação ao teu desporto.',
    fields: (profile) => {
      if (profile.hasSport !== true) return ['hasSport'];
      const base = ['hasSport', 'sports', 'sportDays', 'sportIntensity'];
      return overlapSportDays(profile).length > 0 ? [...base, 'sessionOrder'] : base;
    },
    render: (p) => <SportScreeningControl {...p} />
  },
  { id: 'minutes', title: 'Quanto tempo tens por sessão?', sub: 'Arrasta o fim da sessão e vê o que cabe.', fields: ['sessionMinutes'], render: (p) => <MinutesStage {...p} /> },
  { id: 'location', title: 'Onde vais treinar?', sub: 'Cada ponto é um exercício que dá para fazer lá.', fields: ['trainingLocation'], render: (p) => <LocationStage {...p} /> },
  { id: 'restrictions', title: 'Foco e zonas a proteger', sub: 'Toca no corpo: músculos a destacar ou zonas com dor. Opcional.', fields: [], render: (p) => <BodyFocusMap {...p} /> }
], ['title', 'sub']);
