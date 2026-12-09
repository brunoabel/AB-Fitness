import React, { useMemo, useState } from 'react';
import { Trans } from 'react-i18next';
import { AnimatePresence } from 'motion/react';
import { Check, Flag, MoreHorizontal } from 'lucide-react';
import { Sheet } from '../social/ui';
import { triggerHaptic } from '../../utils/audio';
import {
  RACES,
  RACE_ORDER,
  WEEKLY_KM_CHOICES,
  buildRacePlan,
  currentWeekIndex,
  defaultRunDays,
  describePlan,
  mondayOf,
  nearestWeeklyChoice,
  runnerBaseline,
  runsOptionsFor,
  todayInPlan,
  weekProgress
} from '../../utils/runPlan';
import { WEEK_DAYS } from '../onboarding/profileSchema';
import { useAuth } from '../../context';
import { useProPaywall } from '../../hooks/useProPaywall';
import { FREE_RACE_DISTANCES } from '../../utils/proFeatures';
import { predictRaces } from '../../utils/forecasts';
import { formatRecordTime } from '../../utils/runRecords';
import { tr } from '../../i18n/tr.js';

const dayShort = (d) => (d === null || d === undefined ? '' : WEEK_DAYS[d]?.short || '');

const PHASE_LABEL = { build: '', recovery: tr('running:racePlan.semanaDeAlivio'), taper: tr('running:racePlan.reducao'), race: tr('running:racePlan.semanaDaProva') };

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const fmtDate = (d) => {
  const x = new Date(d);
  return `${x.getDate()} ${MONTHS[x.getMonth()]}`;
};

function toIsoDate(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** Domingo da última semana do plano recomendado para a distância. */
function defaultRaceDate(raceId) {
  const monday = mondayOf(new Date());
  const d = new Date(monday);
  d.setDate(d.getDate() + (RACES[raceId].weeks - 1) * 7 + 6);
  return toIsoDate(d);
}

const ERRORS = {
  past: tr('running:racePlan.essaDataJaPassou'),
  too_far: tr('running:racePlan.escolheUmaProvaNos'),
  invalid: tr('running:racePlan.escolheADistanciaE')
};

function CreatePlanSheet({ onClose, onCreate, runsHistory }) {
  const { hasProAccess } = useAuth();
  const { openSheet } = useProPaywall();
  const prediction = useMemo(() => predictRaces(runsHistory), [runsHistory]);
  const [raceId, setRaceId] = useState('10k');
  const [raceDate, setRaceDate] = useState(() => defaultRaceDate('10k'));
  const [runsPerWeek, setRunsPerWeek] = useState(3);
  const [minDate] = useState(() => toIsoDate(new Date()));
  // Ponto de partida: o que o atleta já corre (pré-preenchido pelas corridas das últimas 4 semanas)
  const baseline = useMemo(() => runnerBaseline(runsHistory), [runsHistory]);
  const [weeklyKm, setWeeklyKm] = useState(() => nearestWeeklyChoice(baseline.weeklyKm));
  const runsOptions = runsOptionsFor(raceId);
  const runs = Math.max(runsOptions[0], runsPerWeek);
  const [runDays, setRunDays] = useState(() => defaultRunDays(3));
  const daysReady = runDays.length === runs;
  const toggleDay = (d) => {
    if (runDays.includes(d)) {
      triggerHaptic(6);
      setRunDays(runDays.filter((x) => x !== d));
    } else if (runDays.length < runs) {
      triggerHaptic(6);
      setRunDays([...runDays, d].sort((a, b) => a - b));
    } else {
      triggerHaptic([8, 40, 8]);
    }
  };

  const plan = useMemo(
    () => buildRacePlan({ raceId, raceDate, runsPerWeek: runs, weeklyKm, longestKm: baseline.longestKm, easyPaceSec: baseline.easyPaceSec, runDays: daysReady ? runDays : null }),
    [raceId, raceDate, runs, weeklyKm, baseline, runDays, daysReady]
  );
  const race = RACES[raceId];
  const limitedNote = plan.ok && weeklyKm && plan.meta.limitedLong
    ? plan.meta.limitedBy === 'runs'
      ? tr('running:racePlan.longaoLimitadoCorridas', { runs, long: plan.meta.peakLongKm, raceLong: race.peakLong })
      : tr('running:racePlan.baseCurta', { weekly: weeklyKm, long: plan.meta.peakLongKm, raceLong: race.peakLong })
    : '';

  return (
    <Sheet
      onClose={onClose}
      title={tr('running:racePlan.prepararUmaProva')}
      footer={
        <button
          type="button"
          disabled={!plan.ok || !weeklyKm || !daysReady}
          onClick={() => {
            // Meia e maratona são PRO (5K e 10K grátis; planos já criados continuam até ao fim)
            if (!hasProAccess && !FREE_RACE_DISTANCES.includes(raceId)) {
              triggerHaptic(10);
              const t = prediction ? (raceId === 'half' ? prediction.half : prediction.marathon) : null;
              openSheet('race_plan', {
                preview: t ? (
                  <p className="text-[13px] text-zinc-300 leading-relaxed">
                    <Trans i18nKey="running:racePlan.peloTeuMelhorA" values={{ value: prediction.basis === '10k' ? tr('running:racePlan.t10Km') : tr('running:racePlan.t5Km'), value2: raceId === 'half' ? tr('running:racePlan.meia') : tr('running:racePlan.maratona'), recordTime: formatRecordTime(t) }} components={{ c0: <span className="text-white font-semibold tabular-nums" /> }} />
                  </p>
                ) : null
              });
              return;
            }
            triggerHaptic([10, 30, 10]);
            onCreate({ raceId, raceDate, runsPerWeek: runs, runDays, weeklyKm, longestKm: baseline.longestKm, easyPaceSec: baseline.easyPaceSec, createdAt: Date.now() });
          }}
          className="w-full min-h-[52px] rounded-full bg-primary text-app font-semibold text-base cursor-pointer disabled:opacity-40"
        >
          {!hasProAccess && !FREE_RACE_DISTANCES.includes(raceId) ? tr('running:racePlan.prepararComOPro') : tr('running:racePlan.criarPlano')}
        </button>
      }
    >
      <div className="space-y-5 pt-1">
        <div className="space-y-2">
          <span className="text-xs font-medium text-zinc-400 block">{tr('running:racePlan.distancia')}</span>
          <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={tr('running:racePlan.distanciaDaProva')}>
            {RACE_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={raceId === id}
                onClick={() => {
                  triggerHaptic(6);
                  setRaceId(id);
                  setRaceDate(defaultRaceDate(id));
                  const nextRuns = Math.max(RACES[id].minRuns, runsPerWeek);
                  if (nextRuns !== runsPerWeek) {
                    setRunsPerWeek(nextRuns);
                    setRunDays(defaultRunDays(nextRuns));
                  }
                }}
                className={`min-h-[44px] rounded-full border text-xs font-semibold cursor-pointer ${
                  raceId === id ? 'bg-white border-white text-black' : 'border-white/[0.08] text-zinc-300'
                }`}
              >
                {id === 'half' ? tr('running:racePlan.meia2') : RACES[id].label}
                {!hasProAccess && !FREE_RACE_DISTANCES.includes(id) && <span className="sr-only"> {tr('running:racePlan.pro')}</span>}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-2">
          <span className="text-xs font-medium text-zinc-400 block">{tr('running:racePlan.dataDaProva')}</span>
          <input
            type="date"
            value={raceDate}
            min={minDate}
            onChange={(e) => setRaceDate(e.target.value)}
            className="w-full min-h-[48px] px-4 rounded-2xl bg-surface-2 border border-white/[0.08] text-white text-base sm:text-sm [color-scheme:dark]"
          />
        </label>

        <div className="space-y-2">
          <span className="text-xs font-medium text-zinc-400 block">{tr('running:racePlan.kmPorSemanaAgora')}</span>
          <div className="grid grid-cols-6 gap-1.5" role="radiogroup" aria-label={tr('running:racePlan.kmPorSemanaAgora')}>
            {WEEKLY_KM_CHOICES.map((km, idx) => (
              <button
                key={km}
                type="button"
                role="radio"
                aria-checked={weeklyKm === km}
                onClick={() => {
                  triggerHaptic(6);
                  setWeeklyKm(km);
                }}
                className={`min-h-[44px] rounded-full border text-xs font-semibold tabular-nums cursor-pointer ${
                  weeklyKm === km ? 'bg-white border-white text-black' : 'border-white/[0.08] text-zinc-300'
                }`}
              >
                {idx === WEEKLY_KM_CHOICES.length - 1 ? tr('running:racePlan.maisDeKm', { km }) : km}
              </button>
            ))}
          </div>
          <p className="text-xs text-zinc-400">
            {baseline.weeklyKm ? tr('running:racePlan.kmPorSemanaHistorico', { km: Math.round(baseline.weeklyKm) }) : tr('running:racePlan.escolheOVolume')}
          </p>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-zinc-400 block">{tr('running:racePlan.corridasPorSemana')}</span>
          <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={tr('running:racePlan.corridasPorSemana')}>
            {runsOptions.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={runs === n}
                onClick={() => {
                  triggerHaptic(6);
                  setRunsPerWeek(n);
                  setRunDays(defaultRunDays(n));
                }}
                className={`min-h-[44px] rounded-full border text-xs font-semibold tabular-nums cursor-pointer ${
                  runs === n ? 'bg-white border-white text-black' : 'border-white/[0.08] text-zinc-300'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="text-xs text-zinc-400">
            {race.minRuns > 2 ? tr('running:racePlan.minimoCorridas', { label: race.label, n: race.minRuns }) : tr('running:racePlan.comGinasioDica')}
          </p>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-zinc-400 block">{tr('running:racePlan.diasDeCorrida')}</span>
          <div className="grid grid-cols-7 gap-1.5" role="group" aria-label={tr('running:racePlan.diasDeCorrida')}>
            {WEEK_DAYS.map((d) => {
              const on = runDays.includes(d.index);
              return (
                <button
                  key={d.index}
                  type="button"
                  aria-pressed={on}
                  aria-label={d.name}
                  onClick={() => toggleDay(d.index)}
                  className={`min-h-[44px] rounded-full border text-xs font-semibold cursor-pointer ${
                    on ? 'bg-accent/70 border-accent-hover text-white' : 'border-white/[0.08] text-zinc-300'
                  }`}
                >
                  {d.letter}
                </button>
              );
            })}
          </div>
          <p className={`text-xs ${daysReady ? 'text-zinc-400' : 'text-zinc-200 font-medium'}`}>
            {daysReady ? tr('running:racePlan.longaoNoFimDeSemana') : tr('running:racePlan.escolheDias', { n: runs, count: runDays.length })}
          </p>
        </div>

        <div className="space-y-1.5 border-t border-white/[0.06] pt-4">
          {plan.ok ? (
            <p className="text-sm font-semibold text-white">{describePlan(plan)}</p>
          ) : (
            <p className="text-sm text-rose-300">
              {plan.error === 'too_soon'
                ? tr('running:racePlan.paraSaoPrecisasPelo', { label: race.label, minWeeks: plan.minWeeks })
                : ERRORS[plan.error] || ERRORS.invalid}
            </p>
          )}
          {limitedNote && (
            <p className="text-xs font-medium text-zinc-200 leading-relaxed">{limitedNote}</p>
          )}
          <p className="text-xs text-zinc-400 leading-relaxed">
            {tr('running:racePlan.planoGenericoComBase')}
          </p>
        </div>
      </div>
    </Sheet>
  );
}

/**
 * Plano de prova no ecrã da Corrida: semana atual com as sessões (feitas a partir das corridas registadas)
 * e "Começar" que escolhe a sessão guiada. Sem plano, só uma linha discreta para o criar.
 */
/** Plano inteiro, semana a semana, com o dia de cada sessão e o que já foi feito. */
function FullPlanSheet({ plan, runsHistory, currentIdx, onClose }) {
  return (
    <Sheet onClose={onClose} title={tr('running:racePlan.planoCompleto')}>
      <div className="space-y-5 pb-4">
        {plan.weeks.map((week) => {
          const prog = week.index <= currentIdx ? weekProgress(week, runsHistory, plan.race) : null;
          const isCurrent = week.index === currentIdx;
          return (
            <section key={week.index} className="space-y-1.5" aria-current={isCurrent ? 'true' : undefined}>
              <h3 className={`text-xs font-semibold tabular-nums ${isCurrent ? 'text-white' : 'text-zinc-400'}`}>
                {tr('running:racePlan.semanaKm', {
                  n: week.index + 1,
                  date: fmtDate(week.start),
                  phase: PHASE_LABEL[week.phase] ? ` · ${PHASE_LABEL[week.phase]}` : '',
                  km: week.km
                })}
                {isCurrent && <span className="text-zinc-400 font-medium"> · {tr('running:racePlan.estaSemana')}</span>}
              </h3>
              <ul className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                {week.sessions.map((s, i) => {
                  const done = prog?.sessions[i]?.done;
                  return (
                    <li key={`${s.kind}-${i}`} className="flex items-center gap-3 py-2">
                      <span className="w-8 shrink-0 text-[11px] font-semibold text-zinc-400">{dayShort(s.day)}</span>
                      <span className={`flex-1 min-w-0 text-sm truncate ${done ? 'text-zinc-500 line-through' : 'text-zinc-100'}`}>{s.label}</span>
                      {done && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" strokeWidth={3} aria-label={tr('running:racePlan.feita')} />}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </Sheet>
  );
}

export default function RacePlanSection({ config, setConfig, runsHistory, selectedTarget, setSelectedTarget, legsTired }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [fullOpen, setFullOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const plan = useMemo(
    // O plano fica fixo à data de criação: o número de semanas não encolhe com o passar do tempo
    () => (config ? buildRacePlan(config.createdAt ? { ...config, today: new Date(config.createdAt) } : config) : null),
    [config]
  );

  if (!config || !plan?.ok) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            setSheetOpen(true);
          }}
          className="w-full min-h-[52px] flex items-center justify-between gap-3 py-2 border-y border-white/[0.06] text-left cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Flag className="w-4 h-4 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <span className="text-sm font-semibold text-white block">{tr('running:racePlan.prepararUmaProva')}</span>
              <span className="text-xs text-zinc-400 block">{tr('running:racePlan.t5kAMaratonaCom')}</span>
            </span>
          </span>
        </button>
        <AnimatePresence>
          {sheetOpen && (
            <CreatePlanSheet
              runsHistory={runsHistory}
              onClose={() => setSheetOpen(false)}
              onCreate={(c) => {
                setConfig(c);
                setSheetOpen(false);
              }}
            />
          )}
        </AnimatePresence>
      </>
    );
  }

  const idx = currentWeekIndex(plan);
  const total = plan.weeks.length;
  const header = `${plan.race.label} · ${fmtDate(plan.raceDate)}`;

  let body;
  if (idx < 0) {
    body = (
      <p className="text-xs text-zinc-400">
        {tr('running:racePlan.oPlanoComecaA', { date: fmtDate(plan.startDate) })}
      </p>
    );
  } else if (idx >= total) {
    body = <p className="text-xs text-zinc-400">{tr('running:racePlan.provaFeitaApagaO')}</p>;
  } else {
    const week = plan.weeks[idx];
    const prog = weekProgress(week, runsHistory, plan.race);
    const nextIdx = prog.sessions.findIndex((s) => !s.done);
    const today = todayInPlan(plan, runsHistory);
    const todayLine = today?.todaySession
      ? tr(today.todaySession.done ? 'running:racePlan.hojeFeito' : 'running:racePlan.hojeSessao', { label: today.todaySession.label })
      : today?.next
        ? tr(today.nextInNextWeek ? 'running:racePlan.hojeSemCorridaProximaSemana' : 'running:racePlan.hojeSemCorrida', { day: WEEK_DAYS[today.next.day]?.name || '', label: today.next.label })
        : '';
    body = (
      <>
        {todayLine && <p className="text-sm font-semibold text-white">{todayLine}</p>}
        <p className="text-xs text-zinc-400 tabular-nums">
          {tr('running:racePlan.semanaDeFeitas', { value: idx + 1, total, value2: PHASE_LABEL[week.phase] ? ` · ${PHASE_LABEL[week.phase]}` : '', doneCount: prog.doneCount, total2: prog.total })}
        </p>
        <ul className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
          {prog.sessions.map((s, i) => {
            const active = selectedTarget?.id === s.target.id;
            const isNext = i === nextIdx;
            const isToday = today?.todaySession && s.day === today.today;
            return (
              <li key={`${s.kind}-${i}`} className="flex items-center gap-3 py-2.5" aria-current={isToday ? 'date' : undefined}>
                <span className={`w-8 shrink-0 text-[11px] font-semibold ${isToday ? 'text-white' : 'text-zinc-500'}`}>{dayShort(s.day)}</span>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                    s.done ? 'bg-emerald-400 text-black' : 'border border-white/[0.2]'
                  }`}
                  aria-label={s.done ? tr('running:racePlan.feita') : tr('running:racePlan.porFazer')}
                >
                  {s.done && <Check className="w-3 h-3" strokeWidth={3} aria-hidden="true" />}
                </span>
                <div className="flex-1 min-w-0">
                  <span className={`text-sm font-semibold block truncate ${s.done ? 'text-zinc-400' : 'text-white'}`}>{s.label}</span>
                  {isNext && legsTired && ['intervals', 'tempo', 'long_run'].includes(s.kind) && (
                    <span className="text-[11px] font-medium text-zinc-300 block">{tr('running:racePlan.pernasCansadasHojeFaz')}</span>
                  )}
                </div>
                {!s.done && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      setSelectedTarget(s.target);
                    }}
                    className={`min-h-[44px] px-3.5 rounded-full text-xs font-semibold cursor-pointer shrink-0 ${
                      active ? 'bg-accent/70 border border-accent-hover text-white' : 'glass-btn text-zinc-100'
                    }`}
                  >
                    {active ? tr('running:racePlan.escolhida') : tr('running:racePlan.escolher')}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setFullOpen(true);
          }}
          className="min-h-[44px] text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
        >
          {tr('running:racePlan.verPlanoCompleto')}
        </button>
      </>
    );
  }

  return (
    <div className="space-y-2 relative">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-heading text-base font-bold text-white tracking-tight flex items-center gap-2">
          <Flag className="w-4 h-4 text-zinc-300" strokeWidth={1.75} aria-hidden="true" />
          {header}
        </h2>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setConfirmDelete(false);
            setMenuOpen((v) => !v);
          }}
          aria-label={tr('running:racePlan.opcoesDoPlano')}
          aria-expanded={menuOpen}
          className="min-h-[44px] min-w-[44px] rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06] flex items-center justify-center cursor-pointer"
        >
          <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      {menuOpen && (
        <div className="absolute right-0 top-11 z-20 min-w-[176px] rounded-2xl bg-surface-2 border border-white/[0.12] p-1.5">
          <button
            type="button"
            onClick={() => {
              if (!confirmDelete) {
                triggerHaptic(8);
                setConfirmDelete(true);
                return;
              }
              triggerHaptic(12);
              setMenuOpen(false);
              setConfirmDelete(false);
              setConfig(null);
            }}
            className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-semibold text-rose-400 hover:bg-rose-500/10 cursor-pointer"
          >
            {confirmDelete ? tr('running:racePlan.confirmarApagarPlano') : tr('running:racePlan.apagarPlano')}
          </button>
        </div>
      )}
      {body}
      <AnimatePresence>
        {fullOpen && <FullPlanSheet plan={plan} runsHistory={runsHistory} currentIdx={idx} onClose={() => setFullOpen(false)} />}
      </AnimatePresence>
    </div>
  );
}
