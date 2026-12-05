import React, { useState, useMemo } from 'react';
import { 
  Dumbbell, 
  ArrowUpRight,
  Activity
} from 'lucide-react';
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
    const dateStr = session.date || (ts > 0 ? new Date(ts).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' }) : 'Treino');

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
      const exName = catalogEntry?.name || rawExId.replace(/[-_]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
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
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`Tendência da carga em 28 dias, hoje ${valid[valid.length - 1].ratio.toFixed(2).replace('.', ',')}`}>
        <rect x="0" y={y(1.3)} width={W} height={y(0.8) - y(1.3)} fill="rgba(16,185,129,0.12)" />
        <path d={d} fill="none" stroke="#ffffff" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={valid[valid.length - 1].x} cy={y(valid[valid.length - 1].ratio)} r="3" fill="#ffffff" />
      </svg>
      <figcaption className="mt-1 flex justify-between text-[11px] text-zinc-500"><span>28 dias</span><span>Hoje</span></figcaption>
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

  const exerciseKeys = useMemo(() => Object.keys(progressionData), [progressionData]);
  const defaultExKey = useMemo(
    () => exerciseKeys.find((k) => progressionData[k].sessions.length >= 2) || exerciseKeys[0] || '',
    [exerciseKeys, progressionData]
  );
  const [selectedExKey, setSelectedExKey] = useState('');
  const [hoveredPoint, setHoveredPoint] = useState(null);

  const activeExKey = (selectedExKey && progressionData[selectedExKey]) 
    ? selectedExKey 
    : defaultExKey;

  const currentEx = activeExKey ? progressionData[activeExKey] : null;
  const sessions = currentEx?.sessions || [];
  const hasEnoughData = sessions.length >= 2;
  const forecast = useMemo(() => {
    const list = currentEx?.sessions || [];
    return isSimpleMode ? null : project1RM(list.map((x) => ({ ts: x.ts, e1rm: x.estimated1RM })));
  }, [currentEx, isSimpleMode]);

  // Parâmetros do gráfico SVG
  const chartWidth = 340;
  const chartHeight = 150;
  const paddingX = 25;
  const paddingTop = 20;
  const paddingBottom = 30;

  let points = [];
  let linePath = '';
  let areaPath = '';

  if (hasEnoughData) {
    const weights = sessions.map(s => s.weight);
    const minW = Math.max(0, Math.min(...weights) - 5);
    const maxW = Math.max(...weights) + 5;
    const range = maxW - minW || 1;

    points = sessions.map((s, idx) => {
      const x = paddingX + (idx / (sessions.length - 1)) * (chartWidth - paddingX * 2);
      const y = paddingTop + (1 - (s.weight - minW) / range) * (chartHeight - paddingTop - paddingBottom);
      return { ...s, x, y };
    });

    linePath = points.reduce((acc, pt, i, arr) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`;
      const prev = arr[i - 1];
      const cp1x = prev.x + (pt.x - prev.x) / 2;
      const cp1y = prev.y;
      const cp2x = prev.x + (pt.x - prev.x) / 2;
      const cp2y = pt.y;
      return `${acc} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${pt.x} ${pt.y}`;
    }, '');

    areaPath = `${linePath} L ${points[points.length - 1].x} ${chartHeight - paddingBottom} L ${points[0].x} ${chartHeight - paddingBottom} Z`;
  }

  const activeVolumeRegions = useMemo(() => {
    return MUSCLE_REGIONS
      .map(r => ({ ...r, sets: Math.round((weeklyVolume[r.id] || 0) * 10) / 10 }))
      .filter(r => r.sets > 0)
      .sort((a, b) => b.sets - a.sets);
  }, [weeklyVolume]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* 1. VISUALIZAÇÃO DE SOBRECARGA PROGRESSIVA POR EXERCÍCIO */}
      <div className="pt-1 space-y-4">
        
        {/* Cabeçalho e Seletor */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <div className="flex items-center gap-1.5 text-zinc-400 text-xs font-medium">
              <Dumbbell className="w-3.5 h-3.5 text-zinc-300" aria-hidden="true" />
              <span>{currentEx?.splitGroup || 'Sobrecarga Real'}</span>
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">
              {currentEx?.name || 'Progressão de Cargas'}
            </h3>
          </div>

          {exerciseKeys.length > 0 && (
            <select
              aria-label="Selecionar exercício"
              value={activeExKey}
              onChange={(e) => {
                setSelectedExKey(e.target.value);
                setHoveredPoint(null);
                triggerHaptic(10);
              }}
              className="min-h-[44px] px-4 rounded-full bg-surface text-zinc-100 text-base sm:text-xs font-semibold border border-white/[0.1] focus:border-accent-hover outline-none cursor-pointer max-w-xs truncate transition-colors"
            >
              {exerciseKeys.map((key) => (
                <option key={key} value={key} className="bg-zinc-950 text-white">
                  {progressionData[key]?.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {hasOlderHistory && (
          <p className="flex items-center justify-between gap-3 text-[12px] text-zinc-400">
            <span>A mostrar os últimos 3 meses. O teu histórico completo está guardado.</span>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                openSheet('history');
              }}
              className="shrink-0 tap-44 font-semibold text-zinc-200 hover:text-white cursor-pointer"
            >
              Ver tudo
            </button>
          </p>
        )}

        {/* Estado com Dados Suficientes (>= 2 sessões) */}
        {hasEnoughData ? (
          <>
            {/* Ledger Editorial de Métricas */}
            <div className="grid grid-cols-3 divide-x divide-white/[0.08] border-y border-white/[0.08] py-3">
              <div className="pr-3">
                <span className="text-[11px] text-zinc-400 block">Carga Inicial</span>
                <span className="text-sm font-bold font-display tabular-nums text-white mt-0.5 block">
                  {currentEx.initialWeight} kg
                </span>
              </div>

              <div className="px-3">
                <span className="text-[11px] text-zinc-400 block">Carga Atual</span>
                <span className="text-sm font-bold font-display tabular-nums text-white mt-0.5 block">
                  {currentEx.currentWeight} kg
                </span>
              </div>

              <div className="pl-3">
                <span className="text-[11px] text-emerald-400 block">Ganho Total</span>
                <span className="text-sm font-bold font-display tabular-nums text-emerald-400 flex items-center gap-0.5 mt-0.5">
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  {currentEx.gainPercent}
                </span>
              </div>
            </div>

            {/* Gráfico SVG */}
            <div className="relative pt-2">
              <svg 
                className="w-full h-44 overflow-visible" 
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              >
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2B4A7A" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#2B4A7A" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                <line x1={paddingX} y1={paddingTop} x2={chartWidth - paddingX} y2={paddingTop} stroke="currentColor" className="text-zinc-800" strokeDasharray="4 4" strokeWidth="1" />
                <line x1={paddingX} y1={chartHeight / 2} x2={chartWidth - paddingX} y2={chartHeight / 2} stroke="currentColor" className="text-zinc-800" strokeDasharray="4 4" strokeWidth="1" />
                <line x1={paddingX} y1={chartHeight - paddingBottom} x2={chartWidth - paddingX} y2={chartHeight - paddingBottom} stroke="currentColor" className="text-zinc-800" strokeWidth="1" />

                <path d={areaPath} fill="url(#areaGrad)" />

                <path 
                  d={linePath} 
                  fill="none" 
                  stroke="currentColor" 
                  className="text-white"
                  strokeWidth="2.5" 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                />

                {points.map((pt, i) => {
                  const isHovered = hoveredPoint === i;
                  return (
                    <g key={i}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 5.5 : 3.5}
                        className="fill-app stroke-white cursor-pointer transition-[r,stroke-width] duration-150"
                        strokeWidth={isHovered ? 2.5 : 2}
                        onMouseEnter={() => setHoveredPoint(i)}
                        onTouchStart={() => setHoveredPoint(i)}
                      />
                      <text
                        x={pt.x}
                        y={chartHeight - 12}
                        textAnchor="middle"
                        className="text-[11px] tabular-nums fill-zinc-400 font-medium"
                      >
                        {pt.date}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {hoveredPoint !== null && points[hoveredPoint] && (
                <div 
                  className="absolute -top-3 left-1/2 -translate-x-1/2 bg-surface-2 text-white px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 border border-accent-hover animate-fadeIn whitespace-nowrap"
                >
                  <span className="tabular-nums text-zinc-300">{points[hoveredPoint].date}:</span>
                  <span className="font-bold font-display tabular-nums">
                    {points[hoveredPoint].weight} kg
                  </span>
                  <span className="text-[11px] text-zinc-300 tabular-nums">
                    ({points[hoveredPoint].reps} reps{!isSimpleMode ? ` · 1RM ~${points[hoveredPoint].estimated1RM} kg` : ''})
                  </span>
                </div>
              )}
            </div>

            {/* Previsão a 8 semanas (PRO); o grátis vê que existe, com o número escondido */}
            {forecast && (
              <div className="flex items-center justify-between gap-3 py-2.5 border-t border-white/[0.06]">
                <div className="min-w-0">
                  <span className="block text-[11px] text-zinc-400">Previsão do 1RM em {forecast.weeks} semanas</span>
                  {hasProAccess ? (
                    <span className="block text-sm font-bold font-display tabular-nums text-white mt-0.5">
                      ~{forecast.projected.toLocaleString('pt-PT')} kg
                      <span className="ml-1.5 text-[11px] font-medium text-zinc-400">{forecast.gainPct >= 0 ? '+' : ''}{forecast.gainPct.toLocaleString('pt-PT')}% · estimativa</span>
                    </span>
                  ) : (
                    <span aria-hidden="true" className="block text-sm font-bold font-display tabular-nums text-white mt-0.5 blur-[5px] select-none">~000 kg</span>
                  )}
                </div>
                {!hasProAccess && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      openSheet('forecast', { preview: <p className="text-[13px] text-zinc-300 leading-relaxed">Com {sessions.length} sessões de {currentEx.name}, já há dados para prever o teu 1RM daqui a 8 semanas.</p> });
                    }}
                    className="shrink-0 min-h-[44px] px-4 rounded-full bg-white/[0.06] border border-white/[0.1] text-[12px] font-semibold text-white cursor-pointer"
                  >
                    Ver a tua previsão
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-2 border-t border-white/[0.06]">
              <span className="flex items-center gap-1 font-medium">
                {isSimpleMode ? (
                  <>
                    Maior Carga Registada:{' '}
                    <strong className="font-display tabular-nums text-white font-bold">
                      {Math.max(...sessions.map((s) => s.weight))} kg
                    </strong>
                  </>
                ) : (
                  <>
                    1RM Máximo Estimado:{' '}
                    <strong className="font-display tabular-nums text-white font-bold">
                      {Math.max(...sessions.map((s) => s.estimated1RM))} kg
                    </strong>
                  </>
                )}
              </span>
              <span className="text-[11px]">Toque nos pontos para detalhes</span>
            </div>
          </>
        ) : (
          /* Estado Vazio Elegante (<2 sessões) */
          <div className="py-10 text-center space-y-3 border-t border-white/[0.06]">
            <div className="w-10 h-10 rounded-full bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto text-zinc-400">
              <Dumbbell className="w-5 h-5 stroke-[1.75]" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-white">
                {exerciseKeys.length === 0 ? 'Sem treinos registados' : 'Sessões insuficientes'}
              </h4>
              <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                {exerciseKeys.length === 0
                  ? 'Completa os teus treinos no AB Fitness para gerar a progressão de cargas real.'
                  : sessions.length === 1
                    ? 'Tens 1 sessão registada deste exercício. Regista mais uma para traçar a curva de sobrecarga.'
                    : 'Conclui pelo menos 2 sessões para gerar a curva de progressão e 1RM.'}
              </p>
            </div>
          </div>
        )}

      </div>

      {/* 2. VOLUME SEMANAL REAL POR GRUPO MUSCULAR */}
      <div className="pt-6 border-t border-white/[0.06] space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-zinc-400" aria-hidden="true" />
            <h4 className="text-sm font-semibold text-white">Volume Semanal Real</h4>
          </div>
          <span className="text-[11px] text-zinc-400">Últimos 7 dias</span>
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
                      {reg.sets} <span className="text-[11px] text-zinc-400 font-normal">séries</span>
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
            Nenhuma série efetiva registada nos últimos 7 dias.
          </div>
        )}
      </div>

      {/* 3. GUARDRAIL DE CARGA AGUDA VS. CRÓNICA (ACWR) */}
      <div className="pt-6 border-t border-white/[0.06] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-white">Carga semanal</h4>
            <p className="text-[11px] text-zinc-400">Esta semana vs. a tua média (força e corrida)</p>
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
              title="Rácio de carga agudo:crónico (ACWR)"
            >
              {acwr.ratio.toFixed(2).replace('.', ',')}× · {acwr.label}
            </span>
          ) : (
            <span className="text-[11px] text-zinc-400">A calibrar</span>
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
              <span>Últimos 7 dias: <strong className="text-white">{acwr.acuteLoad}</strong></span>
              <span>Média semanal: <strong className="text-white">{acwr.chronicLoad}</strong></span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">{acwr.detail}</p>
            {trend ? (
              <AcwrTrend points={trend} />
            ) : (
              !hasProAccess && (
                <button type="button" onClick={() => { triggerHaptic(8); openSheet('recovery'); }} className="min-h-[44px] text-[12px] font-semibold text-zinc-300 hover:text-white cursor-pointer">
                  Ver a tendência de 28 dias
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
