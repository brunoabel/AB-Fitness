import React, { useMemo, useState } from 'react';
import { Trans } from 'react-i18next';
import { AnimatePresence } from 'motion/react';
import { Check, Flag, MoreHorizontal } from 'lucide-react';
import { Sheet } from '../social/ui';
import { triggerHaptic } from '../../utils/audio';
import {
  RACES,
  RACE_ORDER,
  buildRacePlan,
  currentWeekIndex,
  describePlan,
  mondayOf,
  weekProgress
} from '../../utils/runPlan';
import { useAuth } from '../../context';
import { useProPaywall } from '../../hooks/useProPaywall';
import { FREE_RACE_DISTANCES } from '../../utils/proFeatures';
import { predictRaces } from '../../utils/forecasts';
import { formatRecordTime } from '../../utils/runRecords';
import { tr } from '../../i18n/tr.js';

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

  const plan = useMemo(() => buildRacePlan({ raceId, raceDate, runsPerWeek }), [raceId, raceDate, runsPerWeek]);
  const longestKm = useMemo(
    () => (runsHistory || []).reduce((m, r) => (r?.isSimulation ? m : Math.max(m, Number(r?.distanceKm) || 0)), 0),
    [runsHistory]
  );
  const race = RACES[raceId];
  const underprepared = plan.ok && longestKm < race.startLong * 0.6;

  return (
    <Sheet
      onClose={onClose}
      title={tr('running:racePlan.prepararUmaProva')}
      footer={
        <button
          type="button"
          disabled={!plan.ok}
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
            onCreate({ raceId, raceDate, runsPerWeek, createdAt: Date.now() });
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
          <span className="text-xs font-medium text-zinc-400 block">{tr('running:racePlan.corridasPorSemana')}</span>
          <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label={tr('running:racePlan.corridasPorSemana')}>
            {[3, 4].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={runsPerWeek === n}
                onClick={() => {
                  triggerHaptic(6);
                  setRunsPerWeek(n);
                }}
                className={`min-h-[44px] rounded-full border text-xs font-semibold cursor-pointer ${
                  runsPerWeek === n ? 'bg-white border-white text-black' : 'border-white/[0.08] text-zinc-300'
                }`}
              >
                {n === 3 ? tr('running:racePlan.t3ComGinasio') : '4'}
              </button>
            ))}
          </div>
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
          {underprepared && (
            <p className="text-xs font-medium text-zinc-200 leading-relaxed">
              {tr('running:racePlan.oTeuMaiorTreino', { value: longestKm.toFixed(1), startLong: race.startLong })}
            </p>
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
export default function RacePlanSection({ config, setConfig, runsHistory, selectedTarget, setSelectedTarget, legsTired }) {
  const [sheetOpen, setSheetOpen] = useState(false);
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
    body = (
      <>
        <p className="text-xs text-zinc-400 tabular-nums">
          {tr('running:racePlan.semanaDeFeitas', { value: idx + 1, total, value2: PHASE_LABEL[week.phase] ? ` · ${PHASE_LABEL[week.phase]}` : '', doneCount: prog.doneCount, total2: prog.total })}
        </p>
        <ul className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
          {prog.sessions.map((s, i) => {
            const active = selectedTarget?.id === s.target.id;
            const isNext = i === nextIdx;
            return (
              <li key={`${s.kind}-${i}`} className="flex items-center gap-3 py-2.5">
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
    </div>
  );
}
