import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { REGION_BY_ID } from '../../data/muscleRegions.js';
import { triggerHaptic } from '../../utils/audio';
import SectionError from './SectionError';
import { formatVolumes } from './trainerAnalytics';
import { currentLocale, tr } from '../../i18n/tr.js';
import { exerciseName } from '../../i18n/exerciseNames.js';

const muscleLabel = (id) => REGION_BY_ID[id]?.label || id;

function Section({ title, note, children, detail = null }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="py-5 border-b border-white/[0.06]">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-heading text-section font-semibold text-white">{title}</h3>
        {note && <span className="text-[13px] text-zinc-400 tabular-nums text-right">{note}</span>}
      </div>
      {children}
      {detail && (
        <>
          {open && <div className="pt-2">{detail}</div>}
          <button
            type="button"
            aria-expanded={open}
            onClick={() => {
              triggerHaptic(6);
              setOpen((v) => !v);
            }}
            className="-mb-3 min-h-[44px] inline-flex items-center gap-1 text-[13px] font-semibold text-zinc-300 hover:text-white cursor-pointer"
          >
            {open ? tr('trainer:workspace.esconderDetalhe') : tr('trainer:workspace.verDetalhe')}
            <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </>
      )}
    </section>
  );
}

const Row = ({ label, value }) => (
  <div className="min-h-[44px] py-1.5 flex items-center justify-between gap-3 border-b border-white/[0.06] last:border-0">
    <span className="min-w-0 text-body text-zinc-300">{label}</span>
    <span className="text-body font-semibold text-white tabular-nums text-right shrink-0">{value}</span>
  </div>
);

/** Segmento "Progresso": semana, volume, melhores marcas e recuperação. Os valores técnicos ficam em "Ver detalhe". */
export default function AthleteProgressTab({ athlete, trend, topPrs, recovery, readiness, failed, onRetry }) {
  const maxVolume = Math.max(1, ...trend.buckets.map((b) => b.volumeKg));
  const volumes = formatVolumes(trend.buckets.map((b) => b.volumeKg));
  const bio = recovery?.biometrics;
  const score = bio?.recovery_score ?? bio?.sleep_score ?? null;
  const tired = (Array.isArray(recovery?.fatigue) ? recovery.fatigue : []).filter((m) => Number(m.fatigue) >= 35);
  const lastCheckin = readiness[0];
  const week = [
    [tr('trainer:workspace.treinos'), athlete?.workouts_7d ?? 0],
    [tr('trainer:workspace.volume'), formatVolumes([Number(athlete?.volume_7d_kg) || 0])[0]],
    [tr('trainer:workspace.diasSeguidos'), athlete?.streak ?? 0]
  ];

  return (
    <div>
      <Section title={tr('trainer:workspace.ultimos7Dias')}>
        <dl className="mt-3 grid grid-cols-3 gap-3">
          {week.map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="text-[13px] text-zinc-400">{label}</dt>
              <dd className="font-display text-title-xl font-bold text-white tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      {failed && <SectionError message={tr('trainer:workspace.falhaProgresso')} onRetry={onRetry} className="py-4 border-b border-white/[0.06]" />}

      {trend.totalSessions28d > 0 && (
        <Section
          title={tr('trainer:workspace.volumePorSemana')}
          note={trend.deltaPct === null ? null : tr('trainer:workspace.faceASemanaAnterior', { value: `${trend.deltaPct >= 0 ? '+' : ''}${trend.deltaPct}%` })}
        >
          <ol className="mt-4 grid grid-cols-4 gap-2">
            {trend.buckets.map((b, i) => (
              <li key={b.label} className="text-center">
                <span className="sr-only">{tr('trainer:workspace.volumeDaSemana', { count: b.sessionsCount, label: b.label, volume: volumes[i] })}</span>
                <span aria-hidden="true" className="block">
                  <span className="h-20 flex items-end">
                    <span
                      className={`w-full rounded-md ${b.volumeKg > 0 ? (i === 3 ? 'bg-pro' : 'bg-white/70') : 'bg-white/[0.08]'}`}
                      style={{ height: b.volumeKg > 0 ? `${Math.max(6, (b.volumeKg / maxVolume) * 100)}%` : 3 }}
                    />
                  </span>
                  <span className="mt-2 block text-[13px] font-semibold text-white tabular-nums">{volumes[i]}</span>
                  <span className="block text-[12px] text-zinc-400 tabular-nums">{b.label}</span>
                </span>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {topPrs.length > 0 && (
        <Section
          title={tr('trainer:workspace.melhoresMarcas')}
          note={tr('trainer:workspace.ultimos28Dias')}
          detail={topPrs.map((pr) => <Row key={pr.exerciseCode} label={exerciseName(pr.name)} value={tr('trainer:workspace.e1rm', { value: Number(pr.e1rm).toLocaleString(currentLocale()) })} />)}
        >
          <div className="mt-1">
            {topPrs.map((pr) => <Row key={pr.exerciseCode} label={exerciseName(pr.name)} value={`${pr.weightKg} kg × ${pr.reps}`} />)}
          </div>
        </Section>
      )}

      <Section
        title={tr('trainer:workspace.recuperacao')}
        note={score == null ? null : `${score}%`}
        detail={
          (bio || tired.length > 0 || lastCheckin) && (
            <>
              {bio?.provider && <Row label={tr('trainer:workspace.fonte')} value={String(bio.provider).toUpperCase()} />}
              {bio?.hrv_ms && <Row label={tr('trainer:workspace.hrv')} value={`${bio.hrv_ms} ms`} />}
              {tired.map((m) => <Row key={m.muscle_id} label={muscleLabel(m.muscle_id)} value={tr('trainer:workspace.recuperado', { value: m.recovery })} />)}
              {lastCheckin && (
                <Row
                  label={tr('trainer:workspace.ultimoCheckIn', { value: lastCheckin.score })}
                  value={tr('trainer:workspace.sono5Energia5', { sleep: lastCheckin.sleep, energy: lastCheckin.energy, soreness: lastCheckin.soreness })}
                />
              )}
            </>
          )
        }
      >
        <p className="mt-1.5 text-body text-zinc-300 text-pretty">
          {tired.length > 0
            ? tr('trainer:workspace.aindaCansados', { value: tired.map((m) => muscleLabel(m.muscle_id)).join(', ') })
            : tr('trainer:workspace.semMusculosCansados')}
          {!bio && ` ${tr('trainer:workspace.semRelogio')}`}
        </p>
        {readiness.length > 1 && (
          <div className="mt-4">
            <div
              role="img"
              aria-label={tr('trainer:workspace.prontidaoDosUltimos7', { value: [...readiness].reverse().map((r) => `${r.score}%`).join(', ') })}
              className="flex items-end gap-1.5 h-10"
            >
              {[...readiness].reverse().map((r) => (
                <span key={r.checkin_date} className="flex-1 max-w-10 rounded-sm bg-white/70" style={{ height: `${Math.max(12, r.score)}%` }} />
              ))}
            </div>
            <p className="mt-1.5 text-[13px] text-zinc-400" aria-hidden="true">{tr('trainer:workspace.checkInsDaSemana')}</p>
          </div>
        )}
      </Section>
    </div>
  );
}
