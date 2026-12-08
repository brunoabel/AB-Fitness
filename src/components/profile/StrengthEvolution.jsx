import React, { useMemo, useState } from 'react';
import { Trans } from 'react-i18next';
import { BODY } from '../recovery/bodyPaths';
import { REGION_BY_ID, regionsForExercise } from '../../data/muscleRegions';
import { getCatalogEntry } from '../../data/exerciseMedia';
import { computeStrengthEvolution, formatGain, growthFill } from '../../utils/strengthEvolution';
import { triggerHaptic } from '../../utils/audio';

import { useAuth } from '../../context';
import { useProPaywall } from '../../hooks/useProPaywall';
import { FREE_LIMITS } from '../../utils/proFeatures';
import { tr } from '../../i18n/tr.js';

const PERIODS = [
  { days: 90, label: tr('profile:strength.t3Meses') },
  { days: 180, label: tr('profile:strength.t6Meses') },
  { days: 365, label: tr('profile:strength.t1Ano') }
];

const regionsFor = (exId) => regionsForExercise(getCatalogEntry(exId));

const fmtDay = (t) => new Date(t).toLocaleDateString(tr('common:localeTag'), { day: 'numeric', month: 'short' }).replace('.', '');

/** Silhueta (frente ou costas) pintada pelo crescimento de cada músculo: marinho = pouco, branco = muito. */
function GrowthFigure({ view, gains }) {
  const body = BODY[view];
  return (
    <svg viewBox={body.viewBox} className="w-full h-auto" role="img" aria-label={view === 'front' ? tr('profile:strength.corpoDeFrente') : tr('profile:strength.corpoDeCostas')}>
      <g fill="var(--color-surface-3)" stroke="var(--color-app)" strokeWidth="3" strokeLinejoin="round">
        {body.neutral.map((d, i) => <path key={i} d={d} />)}
      </g>
      <g fill="var(--color-surface-2)">
        {body.hair.map((d, i) => <path key={i} d={d} />)}
      </g>
      {Object.entries(body.regions).map(([region, paths]) => (
        <g key={region} fill={growthFill(gains[region])} stroke="var(--color-app)" strokeWidth="3" strokeLinejoin="round">
          {paths.map((d, i) => <path key={i} d={d} />)}
        </g>
      ))}
    </svg>
  );
}

/** Linha da força total (índice 100 = início do período). */
function StrengthLine({ series }) {
  if (!series || series.length < 2) return null;
  const W = 320;
  const H = 96;
  const values = series.map((p) => p.value);
  const min = Math.min(100, ...values);
  const max = Math.max(...values, min + 1);
  const x = (i) => (i / (series.length - 1)) * W;
  const y = (v) => 6 + (H - 12) * (1 - (v - min) / (max - min));
  const line = series.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ');
  const area = `${line} L${W} ${H} L0 ${H} Z`;
  const last = series[series.length - 1];

  return (
    <div className="space-y-1.5">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-24" aria-hidden="true">
        <line x1="0" x2={W} y1={y(100)} y2={y(100)} stroke="rgba(255,255,255,0.12)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
        <path d={area} fill="rgba(255,255,255,0.06)" />
        <path d={line} fill="none" stroke="#ffffff" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <circle cx={x(series.length - 1)} cy={y(last.value)} r="3.5" fill="#ffffff" />
      </svg>
      <div className="flex justify-between text-[11px] text-zinc-500 tabular-nums">
        <span>{fmtDay(series[0].t)}</span>
        <span>{tr('profile:strength.hoje')}</span>
      </div>
    </div>
  );
}

/**
 * Evolução do corpo inteiro: quanto ficaste mais forte, onde, e a linha da força total.
 * Usa o melhor 1RM estimado de cada exercício (ver utils/strengthEvolution.js).
 */
export default function StrengthEvolution({ history }) {
  const [days, setDays] = useState(90);
  const { hasProAccess } = useAuth();
  const { openSheet } = useProPaywall();
  const evolution = useMemo(
    () => computeStrengthEvolution(history, { regionsFor, windowDays: days }),
    [history, days]
  );
  const gains = useMemo(
    () => Object.fromEntries(evolution.regions.map((r) => [r.id, r.gainPct])),
    [evolution]
  );
  const top = evolution.regions.slice(0, 4);
  const maxGain = Math.max(1, ...top.map((r) => r.gainPct));

  return (
    <section aria-label={tr('profile:strength.evolucaoDeForca')} className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-heading text-section font-semibold text-white">{tr('profile:strength.evolucao')}</h3>
        {/* Sem dados não há período para escolher (nem paywall a abrir) */}
        {(evolution.ready || days !== 90) && (
        <div role="tablist" aria-label={tr('profile:strength.periodo')} className="flex items-center gap-1">
          {PERIODS.map((p) => (
            <button
              key={p.days}
              type="button"
              role="tab"
              aria-selected={days === p.days}
              onClick={() => {
                triggerHaptic(8);
                // Grátis: 3 meses; 6 meses e 1 ano fazem parte da evolução completa (PRO)
                if (!hasProAccess && p.days > FREE_LIMITS.historyDays) {
                  openSheet('history');
                  return;
                }
                setDays(p.days);
              }}
              className={`tap-44 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                days === p.days ? 'bg-accent text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {p.label}
              {!hasProAccess && p.days > FREE_LIMITS.historyDays && <span className="sr-only"> {tr('profile:strength.pro')}</span>}
            </button>
          ))}
        </div>
        )}
      </div>

      {!evolution.ready ? (
        <p className="text-sm text-zinc-400 py-6 border-y border-white/[0.06]">
          {tr('profile:strength.repeteUmExercicioEm')}
        </p>
      ) : (
        <>
          {/* O número grande vive no cartão; aqui a linha conta como chegaste lá */}
          <div className="space-y-3">
            <p className="text-[15px] text-zinc-400">
              <Trans i18nKey="profile:strength.c0C0DeForca" values={{ gain: formatGain(evolution.totalGainPct), day: fmtDay(evolution.startedAt), exercisesCount: evolution.exercisesCount, value: evolution.exercisesCount === 1 ? tr('profile:strength.exercicio') : tr('profile:strength.exercicios') }} components={{ c0: <span className="font-display font-semibold text-white tabular-nums" /> }} />
            </p>
            <StrengthLine series={evolution.series} />
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 max-w-[260px] mx-auto">
              <GrowthFigure view="front" gains={gains} />
              <GrowthFigure view="back" gains={gains} />
            </div>
            <ul className="space-y-3">
              {top.map((r) => (
                <li key={r.id} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-zinc-200">{REGION_BY_ID[r.id]?.label || r.id}</span>
                    <span className="font-display font-semibold text-white tabular-nums">{formatGain(r.gainPct)}</span>
                  </div>
                  <div className="h-1 rounded-full bg-white/[0.06] overflow-hidden">
                    <div className="h-full rounded-full bg-white" style={{ width: `${Math.max(2, (Math.max(0, r.gainPct) / maxGain) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
