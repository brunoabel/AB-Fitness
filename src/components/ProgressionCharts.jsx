import React, { useState, useMemo, useRef } from 'react';
import { Trans } from 'react-i18next';
import { AnimatePresence } from 'motion/react';
import {
  Dumbbell,
  ArrowUpRight,
  Activity,
  Check,
  ChevronDown,
  Trophy
} from 'lucide-react';
import { ModalBackdrop, ModalPanel } from './ui/Modal';
import { triggerHaptic } from '../utils/audio';
import { getLocalFitnessProfile } from '../services/fitnessProfileService';
import { isBeginnerProfile } from './onboarding/profileSchema';
import { e1RM } from '../utils/strengthMetrics';
import { getWorkoutHistory, getRunsHistory } from '../utils/storage';
import { getCatalogEntry } from '../data/exerciseMedia';
import { regionsForExercise, MUSCLE_REGIONS } from '../data/muscleRegions';
import { parseSessionTime } from '../utils/muscleFatigue';
import { computeWorkloadACWR, acwrTrend } from '../utils/workloadAcwr';

import { getFootballSessions } from '../utils/football';
import { useAuth } from '../context';
import { useProPaywall } from '../hooks/useProPaywall';
import { FREE_LIMITS } from '../utils/proFeatures';
import { project1RM } from '../utils/forecasts';
import { tr, decimalMark } from '../i18n/tr.js';
import { exerciseName } from '../i18n/exerciseNames.js';

const HISTORY_WINDOW_MS = FREE_LIMITS.historyDays * 86400000;
/**
 * Constrói histórico real de progressão por exercício a partir das sessões gravadas.
 * Formato: { [exerciseId]: { name, splitGroup, unit: 'kg', sessions: [{ date, weight, reps, estimated1RM }], initialWeight, currentWeight, gainPercent } }
 */
export function buildRealProgression(history = []) {
  if (!Array.isArray(history) || history.length === 0) return {};

  const sortedHistory = [...history].sort((a, b) => parseSessionTime(a) - parseSessionTime(b));

  const map = {};

  for (const session of sortedHistory) {
    const exercisesData = session.exercisesData || {};
    const ts = parseSessionTime(session);
    const dateStr = session.date || (ts > 0 ? new Date(ts).toLocaleDateString(tr('common:localeTag'), { day: '2-digit', month: 'short' }) : tr('profile:charts.treino'));

    for (const [rawExId, sets] of Object.entries(exercisesData)) {
      if (!Array.isArray(sets) || sets.length === 0) continue;

      const workingSets = sets.filter(s => (s.done || s.completed) && s.type !== 'W' && Number(s.weight) > 0);
      if (workingSets.length === 0) continue;

      let bestSet = workingSets[0];
      for (const s of workingSets) {
        const sw = Number(s.weight) || 0;
        const sr = Number(s.reps) || 0;
        const bw = Number(bestSet.weight) || 0;
        const br = Number(bestSet.reps) || 0;
        if (sw > bw || (sw === bw && sr > br)) {
          bestSet = s;
        }
      }

      const weight = Number(bestSet.weight) || 0;
      const reps = Number(bestSet.reps) || 0;
      if (weight <= 0) continue;

      const calc1RM = e1RM(weight, reps) || (reps > 0 ? Math.round(weight * (1 + reps / 30) * 10) / 10 : weight);
      const catalogEntry = getCatalogEntry(rawExId);
      const exKey = catalogEntry?.id || rawExId;
      const exName = catalogEntry?.name ? exerciseName(catalogEntry.name) : rawExId.replace(/[-_]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      const splitGroup = catalogEntry?.primary_muscle || session.targetGroup || 'Geral';

      if (!map[exKey]) {
        map[exKey] = {
          name: exName,
          splitGroup,
          unit: 'kg',
          sessions: []
        };
      }

      map[exKey].sessions.push({
        date: dateStr,
        ts,
        weight,
        reps,
        estimated1RM: calc1RM
      });
    }
  }

  for (const exKey of Object.keys(map)) {
    const ex = map[exKey];
    if (ex.sessions.length > 0) {
      ex.initialWeight = ex.sessions[0].weight;
      ex.currentWeight = ex.sessions[ex.sessions.length - 1].weight;
      const diff = ex.currentWeight - ex.initialWeight;
      const pct = ex.initialWeight > 0 ? ((diff / ex.initialWeight) * 100).toFixed(1) : '0.0';
      ex.gainPercent = diff >= 0 ? `+${pct}%` : `${pct}%`;
    }
  }

  return map;
}

/**
 * Agrega o volume de séries efetivas dos últimos 7 dias por região muscular.
 */
export function computeWeeklyVolumeByMuscle(history = []) {
  const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recent = (history || []).filter(s => parseSessionTime(s) >= oneWeekAgo);

  const volumeMap = {};
  for (const reg of MUSCLE_REGIONS) {
    volumeMap[reg.id] = 0;
  }

  for (const s of recent) {
    const exercisesData = s.exercisesData || {};
    for (const [exId, sets] of Object.entries(exercisesData)) {
      if (!Array.isArray(sets)) continue;
      const hardSetsCount = sets.filter(st => (st.completed || st.done) && st.type !== 'W' && Number(st.reps) > 0).length;
      if (hardSetsCount === 0) continue;

      const entry = getCatalogEntry(exId);
      const regions = regionsForExercise(entry);
      for (const { region, weight } of regions) {
        volumeMap[region] = (volumeMap[region] || 0) + hardSetsCount * weight;
      }
    }
  }

  return volumeMap;
}

/** Tendência do ACWR (28 dias) com a zona ótima 0,8 a 1,3. */
function AcwrTrend({ points }) {
  const W = 320;
  const H = 70;
  const y = (r) => H - 6 - (Math.min(2, Math.max(0, r)) / 2) * (H - 12);
  const valid = points.map((p, i) => ({ ...p, x: (i / (points.length - 1)) * W })).filter((p) => p.ratio !== null);
  if (valid.length < 2) return null;
  const d = valid.map((p, i) => `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${y(p.ratio).toFixed(1)}`).join(' ');
  return (
    <figure className="pt-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={tr('profile:charts.tendenciaDaCargaEm', { value: valid[valid.length - 1].ratio.toFixed(2).replace('.', decimalMark()) })}>
        <rect x="0" y={y(1.3)} width={W} height={y(0.8) - y(1.3)} fill="rgba(16,185,129,0.12)" />
        <path d={d} fill="none" stroke="#ffffff" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={valid[valid.length - 1].x} cy={y(valid[valid.length - 1].ratio)} r="3" fill="#ffffff" />
      </svg>
      <figcaption className="mt-1 flex justify-between text-[11px] text-zinc-500"><span>{tr('profile:charts.t28Dias')}</span><span>{tr('profile:charts.hoje')}</span></figcaption>
    </figure>
  );
}

export default function ProgressionCharts() {
  const isSimpleMode = isBeginnerProfile(getLocalFitnessProfile());
  const { hasProAccess } = useAuth();
  const { openSheet } = useProPaywall();
  const history = useMemo(() => getWorkoutHistory(), []);
  const runsHistory = useMemo(() => getRunsHistory(), []);
  // Grátis: 3 meses de evolução (nada se apaga; a vista completa é PRO)
  const [windowStart] = useState(() => Date.now() - HISTORY_WINDOW_MS);
  const visibleHistory = useMemo(
    () => (hasProAccess ? history : history.filter((h) => parseSessionTime(h) >= windowStart)),
    [history, hasProAccess, windowStart]
  );
  const hasOlderHistory = !hasProAccess && visibleHistory.length < history.length;
  const progressionData = useMemo(() => buildRealProgression(visibleHistory), [visibleHistory]);
  const weeklyVolume = useMemo(() => computeWeeklyVolumeByMuscle(history), [history]);
  const acwr = useMemo(() => computeWorkloadACWR({ workouts: history, runs: runsHistory, football: getFootballSessions() }), [history, runsHistory]);
  // Carga em detalhe (PRO): tendência do ACWR nos últimos 28 dias
  const trend = useMemo(
    () => (hasProAccess && acwr.ready ? acwrTrend({ workouts: history, runs: runsHistory, football: getFootballSessions() }) : null),
    [hasProAccess, acwr.ready, history, runsHistory]
  );

  // Exercícios do mais recente para o mais antigo (o que treinaste esta semana aparece primeiro)
  const exerciseKeys = useMemo(
    () =>
      Object.keys(progressionData).sort((a, b) => {
        const la = progressionData[a].sessions.at(-1)?.ts || 0;
        const lb = progressionData[b].sessions.at(-1)?.ts || 0;
        return lb - la;
      }),
    [progressionData]
  );
  const defaultExKey = useMemo(
    () => exerciseKeys.find((k) => progressionData[k].sessions.length >= 2) || exerciseKeys[0] || '',
    [exerciseKeys, progressionData]
  );
  const [selectedExKey, setSelectedExKey] = useState('');
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showAllRecords, setShowAllRecords] = useState(false);
  const chartRef = useRef(null);

  const activeExKey = (selectedExKey && progressionData[selectedExKey])
    ? selectedExKey
    : defaultExKey;

  const currentEx = activeExKey ? progressionData[activeExKey] : null;
  const sessions = useMemo(() => currentEx?.sessions || [], [currentEx]);
  const hasEnoughData = sessions.length >= 2;
  const forecast = useMemo(() => {
    const list = currentEx?.sessions || [];
    // Também no modo simples (com o nome "força máxima"): é a previsão que o fim do treino promete ao iniciante
    return project1RM(list.map((x) => ({ ts: x.ts, e1rm: x.estimated1RM })));
  }, [currentEx]);

  // Recorde de cada exercício: a melhor sessão (1RM estimado; no modo simples, a maior carga)
  const records = useMemo(
    () =>
      Object.entries(progressionData)
        .map(([key, ex]) => {
          const best = ex.sessions.reduce((acc, s) => {
            if (!acc) return s;
            return isSimpleMode
              ? (s.weight > acc.weight || (s.weight === acc.weight && s.reps > acc.reps) ? s : acc)
              : (s.estimated1RM > acc.estimated1RM ? s : acc);
          }, null);
          return best ? { key, name: exerciseName(ex.name), best } : null;
        })
        .filter(Boolean)
        .sort((a, b) => (b.best.ts || 0) - (a.best.ts || 0)),
    [progressionData, isSimpleMode]
  );
  const currentRecord = records.find((r) => r.key === activeExKey)?.best || null;
  const visibleRecords = showAllRecords ? records : records.slice(0, 5);

  const selectExercise = (key) => {
    setSelectedExKey(key);
    setSelectedPoint(null);
    setPickerOpen(false);
    triggerHaptic(10);
  };

  // Parâmetros do gráfico SVG
  const chartWidth = 340;
  const chartHeight = 150;
  const paddingX = 8;
  const paddingTop = 14;
  const paddingBottom = 26;

  let points = [];
  let linePath = '';
  let areaPath = '';
  let minW = 0;
  let maxW = 0;

  // Muitas sessões viram ruído (dias pesados e leves alternados): com mais de 12, um ponto por semana, a melhor
  const chartSessions = useMemo(() => {
    if (sessions.length <= 12 || sessions.some((x) => !(x.ts > 0))) return sessions;
    const byWeek = new Map();
    for (const x of sessions) {
      const d = new Date(x.ts);
      const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
      const prev = byWeek.get(monday);
      if (!prev || x.weight > prev.weight || (x.weight === prev.weight && x.reps >= prev.reps)) byWeek.set(monday, x);
    }
    return [...byWeek.entries()].sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  }, [sessions]);
  const isWeekly = chartSessions !== sessions;

  if (hasEnoughData) {
    const weights = chartSessions.map(s => s.weight);
    minW = Math.max(0, Math.min(...weights) - 2.5);
    maxW = Math.max(...weights) + 2.5;
    const range = maxW - minW || 1;

    points = chartSessions.map((s, idx) => {
      const x = paddingX + (idx / Math.max(1, chartSessions.length - 1)) * (chartWidth - paddingX * 2);
      const y = paddingTop + (1 - (s.weight - minW) / range) * (chartHeight - paddingTop - paddingBottom);
      return { ...s, x, y };
    });

    // Segmentos retos: a curva suavizada exagerava subidas e descidas entre sessões
    linePath = points.map((pt, i) => `${i ? 'L' : 'M'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');

    areaPath = `${linePath} L ${points[points.length - 1].x} ${chartHeight - paddingBottom} L ${points[0].x} ${chartHeight - paddingBottom} Z`;
  }

  const shortDate = (s) =>
    s?.ts > 0 ? new Date(s.ts).toLocaleDateString(tr('common:localeTag'), { day: 'numeric', month: 'short' }).replace('.', '') : s?.date || '';
  const kg = (n) => `${String(n).replace('.', decimalMark())} kg`;
  const detailIdx = selectedPoint !== null && points[selectedPoint] ? selectedPoint : points.length - 1;
  const detail = points[detailIdx];

  // Toque ou arrasto no gráfico escolhe a sessão mais próxima (alvo do tamanho do gráfico, não de um ponto de 7 px)
  const pickPointAt = (clientX) => {
    const el = chartRef.current;
    if (!el || !points.length) return;
    const rect = el.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * chartWidth;
    let nearest = 0;
    points.forEach((p, i) => {
      if (Math.abs(p.x - x) < Math.abs(points[nearest].x - x)) nearest = i;
    });
    if (nearest !== selectedPoint) {
      setSelectedPoint(nearest);
      triggerHaptic(6);
    }
  };

  const activeVolumeRegions = useMemo(() => {
    return MUSCLE_REGIONS
      .map(r => ({ ...r, sets: Math.round((weeklyVolume[r.id] || 0) * 10) / 10 }))
      .filter(r => r.sets > 0)
      .sort((a, b) => b.sets - a.sets);
  }, [weeklyVolume]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* 1. EVOLUÇÃO POR EXERCÍCIO */}
      <div className="pt-1 space-y-5">

        {/* Título que é o seletor (folha de baixo com a lista; sem select do browser nem nome repetido) */}
        {exerciseKeys.length > 0 && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setPickerOpen(true);
            }}
            aria-haspopup="dialog"
            className="group w-full min-h-[44px] text-left cursor-pointer"
          >
            <span className="block text-xs font-medium text-zinc-400 truncate">{currentEx?.splitGroup || tr('profile:charts.geral')}</span>
            <span className="mt-0.5 flex items-center gap-1.5 min-w-0">
              <span className="font-heading text-[22px] font-bold text-white tracking-tight leading-tight truncate">
                {exerciseName(currentEx?.name)}
              </span>
              <ChevronDown className="w-5 h-5 shrink-0 text-zinc-400 group-hover:text-white transition-colors" strokeWidth={2} aria-hidden="true" />
            </span>
          </button>
        )}

        {hasOlderHistory && (
          <p className="flex items-center justify-between gap-3 text-[12px] text-zinc-400">
            <span>{tr('profile:charts.aMostrarOsUltimos')}</span>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                openSheet('history');
              }}
              className="shrink-0 tap-44 font-semibold text-zinc-200 hover:text-white cursor-pointer"
            >
              {tr('profile:charts.verTudo')}
            </button>
          </p>
        )}

        {hasEnoughData ? (
          <>
            {/* Número principal: a sessão escolhida no gráfico (por omissão, a última) */}
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400 tabular-nums">
                  {isWeekly ? tr('profile:charts.melhorDaSemana', { shortDate: shortDate(detail) }) : detailIdx === points.length - 1 ? tr('profile:charts.ultimaSessao') : shortDate(detail)}
                </p>
                <p className="mt-1 font-display font-bold text-white tabular-nums tracking-tight leading-none">
                  <span className="text-[48px]">{String(detail.weight).replace('.', decimalMark())}</span>
                  <span className="ml-1 text-lg text-zinc-400 font-semibold">{tr('profile:charts.kg')}</span>
                  <span className="ml-2 text-lg text-zinc-300 font-semibold">× {detail.reps}</span>
                </p>
              </div>
              <div className="text-right shrink-0 pb-1">
                <p className="inline-flex items-center gap-0.5 text-sm font-bold font-display tabular-nums text-emerald-400">
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  {currentEx.gainPercent.replace('.', decimalMark())}
                </p>
                <p className="text-[11px] text-zinc-400 tabular-nums">{tr('profile:charts.desde', { shortDate: shortDate(sessions[0]) })}</p>
              </div>
            </div>

            {/* Gráfico: rótulos só no início e no fim, escala à direita, toque em qualquer ponto da largura */}
            <div className="relative">
              <svg
                ref={chartRef}
                className="w-full h-44 overflow-visible touch-pan-y select-none"
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                role="img"
                aria-label={tr('profile:charts.evolucaoDeDePara', { name: exerciseName(currentEx.name), kg: kg(currentEx.initialWeight), kg2: kg(currentEx.currentWeight), length: sessions.length })}
                onPointerDown={(e) => pickPointAt(e.clientX)}
                onPointerMove={(e) => {
                  if (e.buttons || e.pointerType === 'touch') pickPointAt(e.clientX);
                }}
              >
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" style={{ stopColor: 'var(--color-accent-hover)', stopOpacity: 0.45 }} />
                    <stop offset="100%" style={{ stopColor: 'var(--color-accent-hover)', stopOpacity: 0 }} />
                  </linearGradient>
                </defs>

                <line x1={paddingX} y1={paddingTop} x2={chartWidth - paddingX} y2={paddingTop} stroke="currentColor" className="text-zinc-800" strokeDasharray="3 5" strokeWidth="1" />
                <line x1={paddingX} y1={chartHeight - paddingBottom} x2={chartWidth - paddingX} y2={chartHeight - paddingBottom} stroke="currentColor" className="text-zinc-800" strokeWidth="1" />

                <path d={areaPath} fill="url(#areaGrad)" />
                <path d={linePath} fill="none" stroke="currentColor" className="text-white" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />

                {/* Guia vertical e ponto da sessão escolhida */}
                <line x1={detail.x} y1={paddingTop - 4} x2={detail.x} y2={chartHeight - paddingBottom} stroke="currentColor" className="text-white/25" strokeWidth="1" />
                {points.length <= 16 &&
                  points.map((pt, i) => (i === detailIdx ? null : <circle key={i} cx={pt.x} cy={pt.y} r="2.5" className="fill-zinc-500" />))}
                <circle cx={detail.x} cy={detail.y} r="5" className="fill-app stroke-white" strokeWidth="2.5" />

                <text x={chartWidth - paddingX} y={paddingTop - 4} textAnchor="end" className="text-[10px] tabular-nums fill-zinc-500">{kg(Math.round(maxW))}</text>
                <text x={paddingX} y={chartHeight - 8} textAnchor="start" className="text-[11px] tabular-nums fill-zinc-400 font-medium">{shortDate(sessions[0])}</text>
                <text x={chartWidth - paddingX} y={chartHeight - 8} textAnchor="end" className="text-[11px] tabular-nums fill-zinc-400 font-medium">{shortDate(sessions[sessions.length - 1])}</text>
              </svg>
            </div>

            {/* Três números, uma linha cada, sem repetir o número principal */}
            <dl className="grid grid-cols-3 divide-x divide-white/[0.08] border-y border-white/[0.08] py-3">
              <div className="pr-3">
                <dt className="text-[11px] text-zinc-400">{tr('profile:charts.inicio')}</dt>
                <dd className="mt-0.5 text-sm font-bold font-display tabular-nums text-white">{kg(currentEx.initialWeight)}</dd>
              </div>
              <div className="px-3">
                <dt className="text-[11px] text-zinc-400">{tr('profile:charts.recorde')}</dt>
                <dd className="mt-0.5 text-sm font-bold font-display tabular-nums text-white">
                  {currentRecord ? tr('profile:charts.text', { value: String(currentRecord.weight).replace('.', decimalMark()), reps: currentRecord.reps }) : '–'}
                </dd>
              </div>
              <div className="pl-3">
                <dt className="text-[11px] text-zinc-400">{isSimpleMode ? tr('profile:charts.sessoes') : tr('profile:charts.t1rmEstimado')}</dt>
                <dd className="mt-0.5 text-sm font-bold font-display tabular-nums text-white">
                  {isSimpleMode ? sessions.length : kg(Math.max(...sessions.map((s) => s.estimated1RM)))}
                </dd>
              </div>
            </dl>

            {/* Previsão a 8 semanas (PRO); o grátis vê que existe, com o número escondido */}
            {forecast && (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="block text-[11px] text-zinc-400">{tr(isSimpleMode ? 'profile:charts.previsaoForcaEm' : 'profile:charts.previsaoDo1rmEm', { weeks: forecast.weeks })}</span>
                  {hasProAccess ? (
                    <span className="block text-sm font-bold font-display tabular-nums text-white mt-0.5">
                      <Trans i18nKey="profile:charts.kgC0EstimativaC0" values={{ value: forecast.projected.toLocaleString(tr('common:localeTag')), value2: forecast.gainPct >= 0 ? '+' : '', value3: forecast.gainPct.toLocaleString(tr('common:localeTag')) }} components={{ c0: <span className="ml-1.5 text-[11px] font-medium text-zinc-400" /> }} />
                    </span>
                  ) : (
                    <span aria-hidden="true" className="block text-sm font-bold font-display tabular-nums text-white mt-0.5 blur-[5px] select-none">{tr('profile:charts.t000Kg')}</span>
                  )}
                </div>
                {!hasProAccess && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      openSheet('forecast', { preview: <p className="text-[13px] text-zinc-300 leading-relaxed">{tr('profile:charts.comSessoesDeJa', { length: sessions.length, name: currentEx.name })}</p> });
                    }}
                    className="shrink-0 min-h-[44px] px-4 rounded-full bg-white/[0.06] border border-white/[0.1] text-[12px] font-semibold text-white cursor-pointer"
                  >
                    {tr('profile:charts.verATuaPrevisao')}
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          /* Estado vazio (< 2 sessões) */
          <div className="py-10 text-center space-y-3 border-t border-white/[0.06]">
            <div className="w-10 h-10 rounded-full bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto text-zinc-400">
              <Dumbbell className="w-5 h-5 stroke-[1.75]" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-white">
                {exerciseKeys.length === 0 ? tr('profile:charts.semTreinosRegistados') : tr('profile:charts.faltaUmaSessao')}
              </h4>
              <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                {exerciseKeys.length === 0
                  ? tr('profile:charts.concluiOTeuPrimeiro')
                  : tr('profile:charts.tens1SessaoRegistada')}
              </p>
            </div>
          </div>
        )}

      </div>

      {/* RECORDES PESSOAIS: o melhor de cada exercício, do mais recente para o mais antigo */}
      {records.length > 0 && (
        <section aria-label={tr('profile:charts.recordesPessoais')} className="pt-6 border-t border-white/[0.06] space-y-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
            <h4 className="text-sm font-semibold text-white">{tr('profile:charts.recordesPessoais')}</h4>
          </div>
          <ul className="divide-y divide-white/[0.06]">
            {visibleRecords.map((r) => (
              <li key={r.key}>
                <button
                  type="button"
                  onClick={() => {
                    selectExercise(r.key);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="w-full min-h-[52px] py-2 flex items-center justify-between gap-3 text-left cursor-pointer active:bg-white/[0.03]"
                >
                  <span className="min-w-0">
                    <span className={`block text-[14px] truncate ${r.key === activeExKey ? 'text-white font-semibold' : 'text-zinc-200'}`}>{r.name}</span>
                    <span className="block text-[11px] text-zinc-500 tabular-nums">{shortDate(r.best)}</span>
                  </span>
                  <span className="shrink-0 text-[14px] font-display font-semibold tabular-nums text-white">
                    {tr('profile:charts.kg2', { value: String(r.best.weight).replace('.', decimalMark()), reps: r.best.reps })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {records.length > 5 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setShowAllRecords((v) => !v);
              }}
              className="min-h-[44px] text-[12px] font-semibold text-zinc-300 hover:text-white cursor-pointer"
            >
              {showAllRecords ? tr('profile:charts.mostrarMenos') : tr('profile:charts.verTodos', { length: records.length })}
            </button>
          )}
        </section>
      )}

      <AnimatePresence>
        {pickerOpen && (
          <ModalBackdrop key="exercise-picker" className="fixed inset-0 z-[120] bg-black/70 flex items-end sm:items-center justify-center sm:p-4" onClick={() => setPickerOpen(false)}>
            <ModalPanel
              onClose={() => setPickerOpen(false)}
              ariaLabel={tr('profile:charts.escolherExercicio')}
              className="w-full sm:max-w-md bg-surface border border-white/[0.08] rounded-t-3xl sm:rounded-3xl pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] max-h-[80dvh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="px-5 mt-3 mb-2 font-heading text-[18px] font-bold text-white tracking-tight">{tr('profile:charts.exercicios')}</h2>
              <ul className="overflow-y-auto overscroll-contain px-5 divide-y divide-white/[0.06]">
                {exerciseKeys.map((key) => {
                  const ex = progressionData[key];
                  const isActive = key === activeExKey;
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => selectExercise(key)}
                        aria-current={isActive ? 'true' : undefined}
                        className="w-full min-h-[52px] py-2 flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <span className="min-w-0">
                          <span className={`block text-[15px] truncate ${isActive ? 'text-white font-semibold' : 'text-zinc-200'}`}>{exerciseName(ex.name)}</span>
                          <span className="block text-[11px] text-zinc-500 tabular-nums">
                            {ex.sessions.length} {ex.sessions.length === 1 ? tr('profile:charts.sessao') : tr('profile:charts.sessoes2')} · {kg(ex.currentWeight)}
                          </span>
                        </span>
                        {isActive && <Check className="w-4 h-4 shrink-0 text-pro" strokeWidth={2.5} aria-hidden="true" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </ModalPanel>
          </ModalBackdrop>
        )}
      </AnimatePresence>

      {/* 2. VOLUME SEMANAL REAL POR GRUPO MUSCULAR */}
      <div className="pt-6 border-t border-white/[0.06] space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-zinc-400" aria-hidden="true" />
            <h4 className="text-sm font-semibold text-white">{tr('profile:charts.volumeSemanalReal')}</h4>
          </div>
          <span className="text-[11px] text-zinc-400">{tr('profile:charts.ultimos7Dias')}</span>
        </div>

        {activeVolumeRegions.length > 0 ? (
          <div className="space-y-3 pt-1">
            {activeVolumeRegions.map((reg, index) => {
              const maxDisplay = 20; // Alvo ótimo de 10-20 séries/semana
              const pct = Math.min(100, Math.round((reg.sets / maxDisplay) * 100));
              return (
                <div key={reg.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300 font-medium">{reg.label}</span>
                    <span className="tabular-nums font-semibold text-white">
                      {String(reg.sets).replace('.', decimalMark())} <span className="text-[11px] text-zinc-400 font-normal">{tr('profile:charts.series')}</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-white/[0.06] rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-[width] duration-300 ${
                        index === 0 ? 'bg-white' : 'bg-accent-hover'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-4 text-center text-xs text-zinc-400">
            {tr('profile:charts.nenhumaSerieEfetivaRegistada')}
          </div>
        )}
      </div>

      {/* 3. GUARDRAIL DE CARGA AGUDA VS. CRÓNICA (ACWR) */}
      <div className="pt-6 border-t border-white/[0.06] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-white">{tr('profile:charts.cargaSemanal')}</h4>
            <p className="text-[11px] text-zinc-400">{tr('profile:charts.estaSemanaVsA')}</p>
          </div>
          {acwr.ready ? (
            <span
              className={`text-[11px] font-semibold tabular-nums ${
                acwr.status === 'high_risk'
                  ? 'text-rose-300'
                  : acwr.status === 'caution'
                    ? 'text-amber-300'
                    : acwr.status === 'sweet_spot'
                      ? 'text-emerald-300'
                      : 'text-zinc-300'
              }`}
              title={tr('profile:charts.racioDeCargaAgudo')}
            >
              {acwr.ratio.toFixed(2).replace('.', decimalMark())}× · {acwr.label}
            </span>
          ) : (
            <span className="text-[11px] text-zinc-400">{tr('profile:charts.aCalibrar')}</span>
          )}
        </div>

        {acwr.ready ? (
          <div className="space-y-2.5">
            <div className="relative h-2 rounded-full bg-white/[0.06] overflow-hidden">
              {/* Zona ótima 0.80–1.30 numa escala 0..2.0 */}
              <div
                aria-hidden
                className="absolute top-0 bottom-0 bg-emerald-500/25"
                style={{ left: '40%', width: '25%' }}
              />
              <div
                className={`absolute top-0 bottom-0 w-1.5 rounded-full -translate-x-1/2 ${
                  acwr.status === 'high_risk'
                    ? 'bg-rose-400'
                    : acwr.status === 'caution'
                      ? 'bg-amber-400'
                      : 'bg-white'
                }`}
                style={{ left: `${Math.min(98, Math.max(2, (acwr.ratio / 2) * 100))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-zinc-400 tabular-nums">
              <span><Trans i18nKey="profile:charts.ultimos7DiasC0" values={{ acuteLoad: acwr.acuteLoad }} components={{ c0: <strong className="text-white" /> }} /></span>
              <span><Trans i18nKey="profile:charts.mediaSemanalC0C0" values={{ chronicLoad: acwr.chronicLoad }} components={{ c0: <strong className="text-white" /> }} /></span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">{acwr.detail}</p>
            {trend ? (
              <AcwrTrend points={trend} />
            ) : (
              !hasProAccess && (
                <button type="button" onClick={() => { triggerHaptic(8); openSheet('recovery'); }} className="min-h-[44px] text-[12px] font-semibold text-zinc-300 hover:text-white cursor-pointer">
                  {tr('profile:charts.verATendenciaDe')}
                </button>
              )
            )}
          </div>
        ) : (
          <p className="text-xs text-zinc-400">{acwr.detail}</p>
        )}
      </div>
    </div>
  );
}
