import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pencil } from 'lucide-react';
import { OptionCard, Segmented, Chip, MicroLabel } from './controls';
import {
  GENDERS, GOALS, LEVELS, LOCATIONS, INJURIES, PRIORITY_MUSCLES,
  TRAINING_DAYS, WEEK_DAYS, formatTrainingDays, SPLIT_SUMMARY, SPLIT_SUMMARY_SIMPLE, labelOf,
  SPORTS, SPORT_INTENSITIES, SESSION_ORDERS, overlapSportDays, sportVerdict, isBeginnerProfile,
  HOME_EQUIPMENT, DEFAULT_HOME_EQUIPMENT
} from './profileSchema';
import { FOOTBALL_SPORT_ID, FOOTBALL_POSITIONS } from '../../utils/football';
import { buildPlanFromProfile } from '../../data/planFromProfile';
import { sessionStats } from './stageMath';
import GoalStage from './stages/GoalStage';
import LevelStage from './stages/LevelStage';
import AgeDial from './stages/AgeDial';
import TapeRuler from './stages/TapeRuler';
import HeightStage from './stages/HeightStage';
import WeekPainter from './stages/WeekPainter';
import SportWeekMap from './stages/SportWeekMap';
import SessionTrimmer, { useSessionPreview } from './stages/SessionTrimmer';
import CatalogMatrix from './stages/CatalogMatrix';
import BodyFocusMap from './stages/BodyFocusMap';
import BarbellLoad from './stages/BarbellLoad';
import { triggerHaptic } from '../../utils/audio';

const SPRING = { type: 'spring', stiffness: 300, damping: 28 };
const LB = 2.20462;
const ARNOLD_SUMMARY = 'Peito+Costas / Ombros+Braços / Pernas × 2';

/** Para quem é iniciante, troca a nomenclatura inglesa (Push/Pull/Legs, Upper/Lower) por português simples. */
export const splitSummaryOf = (p) => {
  if (p.daysPerWeek === 6 && p.splitPreference === 'arnold') return ARNOLD_SUMMARY;
  const table = isBeginnerProfile(p) ? SPLIT_SUMMARY_SIMPLE : SPLIT_SUMMARY;
  return table[p.daysPerWeek];
};

const LIST = { hidden: {}, show: { transition: { staggerChildren: 0.04, delayChildren: 0.08 } } };
const ITEM = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 320, damping: 32 } } };

function CardList({ options, value, onSelect, meta }) {
  return (
    <motion.div role="radiogroup" className="space-y-2.5" variants={LIST} initial="hidden" animate="show">
      {options.map((o) => (
        <motion.div key={o.id} variants={ITEM}>
          <OptionCard option={o} selected={value === o.id} onSelect={onSelect} meta={meta?.(o)} />
        </motion.div>
      ))}
    </motion.div>
  );
}

/**
 * O que o AB Coach diz a cada escolha. Só frases cobertas pelo motor (src/engine/prescription.js REP_TABLE,
 * RIR_TABLE e START_SETS; bodyPortfolio; lesões e prioridades passadas ao gerador).
 */
const GOAL_COACH = {
  hypertrophy: 'Compostos de 8 a 12 repetições, isolamento de 10 a 15 e descansos de 75 a 150 s.',
  strength: 'Básicos pesados de 5 a 8 repetições com descanso até 3 minutos.',
  fat_loss: 'Isolamento de 12 a 20 repetições e descansos curtos, de 60 a 120 s.',
  conditioning: 'Compostos de 10 a 15 repetições e descansos de 45 a 90 s: treino denso.'
};
const LEVEL_COACH = {
  beginner: 'Paras sempre 2 a 3 repetições antes da falha e começas com 2 a 3 séries por exercício.',
  intermediate: 'Trabalhas a 1 ou 2 repetições da falha, com 3 séries por exercício.',
  advanced: 'Vais até 1 repetição da falha e fazes 4 séries nos básicos pesados.'
};
const coachFor = {
  goal: (p) => GOAL_COACH[p.primaryGoal] || null,
  level: (p) => LEVEL_COACH[p.experienceLevel] || null,
  weight: (p) => (Number(p.weightKg) > 0 ? 'Fica como primeiro registo do teu portfólio corporal.' : null),
  restrictions: (p) => {
    const inj = Array.isArray(p.injuries) ? p.injuries : [];
    const pri = Array.isArray(p.priorityMuscles) ? p.priorityMuscles : [];
    if (inj.length) return `Protejo ${inj.map((id) => labelOf(INJURIES, id).toLowerCase()).join(' e ')}: os exercícios que carregam essa zona saem do plano.`;
    if (pri.length) return `Mais volume para ${pri.map((id) => labelOf(PRIORITY_MUSCLES, id).toLowerCase()).join(' e ')}.`;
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
  const where = p.trainingLocation ? '' : 'Num ginásio completo, c';
  return `${where || 'C'}om ${p.sessionMinutes === 75 ? 'mais de 75' : p.sessionMinutes} min cabem ${st.exercises} exercícios e ${st.sets} séries por sessão.`;
};
coachFor.location = (p) => {
  if (!p.trainingLocation) return null;
  const st = statsFor(p);
  return st?.exercises ? `Neste local, o teu plano leva ${st.exercises} exercícios e ${st.sets} séries por sessão.` : null;
};

export const coachLineFor = (stepId, profile) => coachFor[stepId]?.(profile) || null;

function WeightStage({ profile, set, units, setUnits }) {
  const lbs = units.weight === 'lbs';
  const weightKg = Number.isFinite(Number(profile.weightKg)) ? Number(profile.weightKg) : 75;
  const value = lbs ? Math.round(weightKg * LB) : Math.round(weightKg * 2) / 2;
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <p className="flex items-baseline gap-2">
          <span className="font-display text-[64px] font-bold leading-none tracking-[-0.04em] tabular-nums text-white">{lbs ? value : value.toFixed(1).replace('.', ',')}</span>
          <span className="text-[15px] font-semibold text-zinc-400">{units.weight}</span>
        </p>
        <div className="mb-1 w-[120px]">
          <Segmented label="Unidade de peso" value={units.weight} onChange={(v) => setUnits({ ...units, weight: v })} options={[{ id: 'kg', label: 'kg' }, { id: 'lbs', label: 'lbs' }]} />
        </div>
      </div>
      <TapeRuler
        key={units.weight}
        label="Peso corporal"
        value={value}
        min={lbs ? 77 : 35}
        max={lbs ? 507 : 230}
        step={lbs ? 1 : 0.5}
        px={lbs ? 9 : 10}
        majorEvery={10}
        labelEvery={lbs ? 10 : 10}
        formatLabel={(v) => String(Math.round(v))}
        valueText={`${value} ${units.weight}`}
        onChange={(v) => set('weightKg', lbs ? Math.round((v / LB) * 10) / 10 : v)}
      />
      <p className="text-center text-[12px] text-zinc-500">Arrasta ou lança a fita.</p>
      <BarbellLoad weight={value} unit={units.weight} />
    </div>
  );
}

function FrequencyStage({ profile, set }) {
  return (
    <div className="space-y-4">
      <WeekPainter profile={profile} set={set} summary={splitSummaryOf} />
      {profile.daysPerWeek === 6 && (
        <Segmented
          label="Divisão de 6 dias"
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
              <MicroLabel>O que tens em casa?</MicroLabel>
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
      <div role="radiogroup" aria-label="É atleta híbrido?" className="space-y-2.5">
        <OptionCard option={{ id: true, label: 'Sim, sou atleta híbrido', hint: 'Pratico desporto além do ginásio', icon: 'Trophy' }} selected={profile.hasSport === true} onSelect={() => chooseHasSport(true)} />
        <OptionCard option={{ id: false, label: 'Não, foco exclusivo em musculação', hint: 'Avança diretamente para o treino', icon: 'Dumbbell' }} selected={profile.hasSport === false} onSelect={() => chooseHasSport(false)} />
      </div>

      <AnimatePresence initial={false}>
        {profile.hasSport === true && (
          <motion.div key="sport-layers" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
            <div className="space-y-6 pt-1">
              <div className="space-y-2.5">
                <MicroLabel>Modalidade(s)</MicroLabel>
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
                        placeholder="Qual modalidade?"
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
                      <MicroLabel>Dias de desporto</MicroLabel>
                      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Dias de desporto na semana">
                        {WEEK_DAYS.map((w) => {
                          const on = sportDays.includes(w.index);
                          return (
                            <motion.button
                              key={w.index}
                              type="button"
                              whileTap={{ scale: 0.94 }}
                              onClick={() => toggleSportDay(w.index)}
                              aria-pressed={on}
                              aria-label={`${w.name}: ${on ? 'Dia de desporto' : 'Sem desporto'}`}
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
                        <MicroLabel>Dia do jogo</MicroLabel>
                        <div className="grid grid-cols-7 gap-1.5" role="radiogroup" aria-label="Dia do jogo">
                          {WEEK_DAYS.map((w) => {
                            const on = profile.footballMatchDay === w.index;
                            return (
                              <motion.button
                                key={w.index}
                                type="button"
                                role="radio"
                                whileTap={{ scale: 0.94 }}
                                aria-checked={on}
                                aria-label={`${w.name}${on ? ': dia do jogo' : ''}`}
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
                        <p className="text-[12px] text-zinc-400">Os outros dias marcados contam como treinos de equipa.</p>
                      </div>
                      <Segmented label="Posição" value={profile.footballPosition} onChange={(v) => set('footballPosition', v)} options={FOOTBALL_POSITIONS} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {sportDays.length > 0 && (
                  <motion.div key="sport-intensity" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden">
                    <Segmented label="Nível de intensidade" size="lg" value={profile.sportIntensity} onChange={(v) => set('sportIntensity', v)} options={SPORT_INTENSITIES} />
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {profile.sportIntensity && overlap.length > 0 && (
                  <motion.div key="session-order" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={SPRING} className="overflow-hidden space-y-2">
                    <MicroLabel>Nos dias partilhados, a musculação é feita</MicroLabel>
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

const listOf = (ids, opts, empty) => (Array.isArray(ids) && ids.length ? ids.map((id) => labelOf(opts, id)).join(', ') : empty);

function ReviewControl({ profile, goTo }) {
  const formattedDays = formatTrainingDays(profile.trainingDays);
  const weightKg = Number.isFinite(Number(profile.weightKg)) ? Number(profile.weightKg) : 75;
  const age = profile.age ?? 25;
  const heightCm = profile.heightCm ?? 175;
  const sportSummary = profile.hasSport
    ? `${listOf(profile.sports, SPORTS, '-')} · ${formatTrainingDays(profile.sportDays) || '-'} · ${labelOf(SPORT_INTENSITIES, profile.sportIntensity)}`
    : 'Foco exclusivo em musculação';
  const rows = [
    ['Objetivo', labelOf(GOALS, profile.primaryGoal), 'goal'],
    ['Experiência', labelOf(LEVELS, profile.experienceLevel), 'level'],
    ['Biometria', `${age} anos · ${weightKg.toLocaleString('pt-PT')} kg · ${heightCm} cm`, 'weight'],
    ['Frequência', `${profile.daysPerWeek} dias · ${splitSummaryOf(profile)}`, 'frequency'],
    ['Dias de treino', formattedDays || `${profile.daysPerWeek} dias`, 'frequency'],
    ['Atleta híbrido', sportSummary, 'sport'],
    ['Sessão', `${profile.sessionMinutes === 75 ? '75+' : profile.sessionMinutes} min`, 'minutes'],
    ['Local', labelOf(LOCATIONS, profile.trainingLocation), 'location'],
    ...(profile.trainingLocation && profile.trainingLocation !== 'gym' ? [['Equipamento', listOf(profile.equipment || [], HOME_EQUIPMENT, 'Nenhum'), 'location']] : []),
    ['Restrições', listOf(profile.injuries, INJURIES, 'Nenhuma'), 'restrictions'],
    ['Prioridade', listOf(profile.priorityMuscles, PRIORITY_MUSCLES, 'Equilibrado'), 'restrictions']
  ];
  return (
    <ul className="rounded-2xl bg-surface-2 border border-white/[0.07] divide-y divide-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
      {rows.map(([label, value, id]) => (
        <li key={label} className="flex items-center gap-3 pl-4 pr-1.5 py-1">
          <div className="flex-1 min-w-0 py-2">
            <MicroLabel>{label}</MicroLabel>
            <span className="block text-body text-zinc-100 mt-0.5 tabular-nums">{value}</span>
          </div>
          <button type="button" onClick={() => goTo(id)} aria-label={`Editar ${label}`} className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-zinc-400 hover:text-zinc-100 cursor-pointer">
            <Pencil className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Um conceito por ecrã. `fields` define quando o CTA fica ativo. */
export const CALIBRATION_STEPS = [
  { id: 'goal', title: 'Qual é o teu objetivo principal?', sub: 'Vê o teu treino mudar a cada escolha.', fields: ['primaryGoal'], render: (p) => <GoalStage value={p.profile.primaryGoal} onSelect={(v) => p.set('primaryGoal', v)} /> },
  { id: 'level', title: 'Há quanto tempo treinas?', sub: 'Arrasta pela linha do tempo.', fields: ['experienceLevel'], render: (p) => <LevelStage value={p.profile.experienceLevel} onSelect={(v) => p.set('experienceLevel', v)} /> },
  { id: 'gender', autoAdvance: 380, title: 'Como te identificas?', sub: 'Usado só para calibrar referências de carga.', fields: ['gender'], render: (p) => <CardList options={GENDERS} value={p.profile.gender} onSelect={(v) => p.set('gender', v)} /> },
  { id: 'age', title: 'Qual é a tua idade?', sub: 'Roda o mostrador com o dedo.', fields: ['age'], render: (p) => <AgeDial value={p.profile.age} min={14} max={90} onChange={(v) => p.set('age', v)} /> },
  { id: 'weight', title: 'Qual é o teu peso?', sub: 'Ponto de partida do teu portfólio corporal.', fields: ['weightKg'], render: (p) => <WeightStage {...p} /> },
  { id: 'height', title: 'Qual é a tua altura?', sub: 'Completa a tua biometria base.', fields: ['heightCm'], render: (p) => <HeightStage {...p} /> },
  { id: 'frequency', title: 'Em que dias treinas?', sub: 'Arrasta o dedo pelos dias. O plano monta-se ao vivo.', fields: ['daysPerWeek'], render: (p) => <FrequencyStage {...p} /> },
  {
    id: 'sport',
    title: 'Praticas outro desporto?',
    sub: 'Protegemos a recuperação entre a musculação e a tua modalidade.',
    fields: (profile) => {
      if (profile.hasSport !== true) return ['hasSport'];
      const base = ['hasSport', 'sports', 'sportDays', 'sportIntensity'];
      return overlapSportDays(profile).length > 0 ? [...base, 'sessionOrder'] : base;
    },
    render: (p) => <SportScreeningControl {...p} />
  },
  { id: 'minutes', title: 'Quanto tempo tens por sessão?', sub: 'Arrasta o fim da sessão e vê o que cabe.', fields: ['sessionMinutes'], render: (p) => <MinutesStage {...p} /> },
  { id: 'location', title: 'Onde vais treinar?', sub: 'Um ponto por exercício da base. Acende o que o teu local permite.', fields: ['trainingLocation'], render: (p) => <LocationStage {...p} /> },
  { id: 'restrictions', title: 'Foco e zonas a proteger', sub: 'Toca no corpo: músculos a destacar ou zonas com dor.', fields: [], render: (p) => <BodyFocusMap {...p} /> },
  { id: 'review', title: 'Confirma a calibração', sub: 'Toca no lápis para corrigir qualquer ponto.', fields: [], render: (p) => <ReviewControl {...p} /> }
];
