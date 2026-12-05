import React, { useMemo, useState } from 'react';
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

const PHASE_LABEL = { build: '', recovery: 'Semana de alívio', taper: 'Redução', race: 'Semana da prova' };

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
  past: 'Essa data já passou.',
  too_far: 'Escolhe uma prova nos próximos 12 meses.',
  invalid: 'Escolhe a distância e a data.'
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
      title="Preparar uma prova"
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
                    Pelo teu melhor {prediction.basis === '10k' ? '10 km' : '5 km'}, a {raceId === 'half' ? 'meia' : 'maratona'} anda perto de <span className="text-white font-semibold tabular-nums">{formatRecordTime(t)}</span>. É uma estimativa: o plano prepara-te para lá chegar.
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
          {!hasProAccess && !FREE_RACE_DISTANCES.includes(raceId) ? 'Preparar com o PRO' : 'Criar plano'}
        </button>
      }
    >
      <div className="space-y-5 pt-1">
        <div className="space-y-2">
          <span className="text-xs font-medium text-zinc-400 block">Distância</span>
          <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Distância da prova">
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
                {id === 'half' ? 'Meia' : RACES[id].label}
                {!hasProAccess && !FREE_RACE_DISTANCES.includes(id) && <span className="sr-only"> (PRO)</span>}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-2">
          <span className="text-xs font-medium text-zinc-400 block">Data da prova</span>
          <input
            type="date"
            value={raceDate}
            min={minDate}
            onChange={(e) => setRaceDate(e.target.value)}
            className="w-full min-h-[48px] px-4 rounded-2xl bg-surface-2 border border-white/[0.08] text-white text-base sm:text-sm [color-scheme:dark]"
          />
        </label>

        <div className="space-y-2">
          <span className="text-xs font-medium text-zinc-400 block">Corridas por semana</span>
          <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Corridas por semana">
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
                {n === 3 ? '3 (com ginásio)' : '4'}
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
                ? `Para ${race.label} são precisas pelo menos ${plan.minWeeks} semanas. Escolhe uma data mais à frente.`
                : ERRORS[plan.error] || ERRORS.invalid}
            </p>
          )}
          {underprepared && (
            <p className="text-xs font-medium text-zinc-200 leading-relaxed">
              O teu maior treino registado tem {longestKm.toFixed(1)} km e este plano começa com um longão de {race.startLong} km.
              Considera uma distância mais curta primeiro.
            </p>
          )}
          <p className="text-xs text-zinc-400 leading-relaxed">
            Plano genérico com base em prática comum de treinadores: cerca de 80% leve, um treino forte por semana,
            longão a subir e redução antes da prova. Não substitui um treinador nem acompanhamento médico.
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
              <span className="text-sm font-semibold text-white block">Preparar uma prova</span>
              <span className="text-xs text-zinc-400 block">5K a maratona, com sessões guiadas semana a semana.</span>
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
        O plano começa a {fmtDate(plan.startDate)}. Até lá, corridas leves de Z2.
      </p>
    );
  } else if (idx >= total) {
    body = <p className="text-xs text-zinc-400">Prova feita. Apaga o plano no menu para preparar a próxima.</p>;
  } else {
    const week = plan.weeks[idx];
    const prog = weekProgress(week, runsHistory, plan.race);
    const nextIdx = prog.sessions.findIndex((s) => !s.done);
    body = (
      <>
        <p className="text-xs text-zinc-400 tabular-nums">
          Semana {idx + 1} de {total}
          {PHASE_LABEL[week.phase] ? ` · ${PHASE_LABEL[week.phase]}` : ''} · {prog.doneCount}/{prog.total} feitas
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
                  aria-label={s.done ? 'Feita' : 'Por fazer'}
                >
                  {s.done && <Check className="w-3 h-3" strokeWidth={3} aria-hidden="true" />}
                </span>
                <div className="flex-1 min-w-0">
                  <span className={`text-sm font-semibold block truncate ${s.done ? 'text-zinc-400' : 'text-white'}`}>{s.label}</span>
                  {isNext && legsTired && ['intervals', 'tempo', 'long_run'].includes(s.kind) && (
                    <span className="text-[11px] font-medium text-zinc-300 block">Pernas cansadas hoje: faz primeiro a Z2 ou adia um dia.</span>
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
                    {active ? 'Escolhida' : 'Escolher'}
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
          aria-label="Opções do plano"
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
            {confirmDelete ? 'Confirmar: apagar plano' : 'Apagar plano'}
          </button>
        </div>
      )}
      {body}
    </div>
  );
}
