import React, { Suspense, lazy, useMemo, useState } from 'react';
import { Trans } from 'react-i18next';
import { AnimatePresence } from 'motion/react';
import { ShieldPlus, Plus, Trash2, Minus } from 'lucide-react';
import { useAuth } from '../../context';
import { triggerHaptic } from '../../utils/audio';
import { localDateKey } from '../../utils/dateKey';
import {
  SESSION_KINDS,
  addFootballSession,
  getFootballSessions,
  mdLabel,
  removeFootballSession
} from '../../utils/football';
import { pushFootballSession, deleteFootballSessionRemote } from '../../services/athleteSyncService';
import { WEEKDAY_NAMES } from '../../utils/weekReschedule';
import { cancelStreakReminders } from '../../platform/nativeNotifications.js';
import { endStreakLiveActivity } from '../../platform/nativeLiveActivity.js';
import { tr } from '../../i18n/tr.js';

const Sheet = lazy(() => import('../social/ui').then((m) => ({ default: m.Sheet })));

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // segunda a domingo
const letterOf = (dayId) => tr(`common:weekdaysShort.${dayId}`).charAt(0);

/** Treino de prevenção para futebolistas (15 min, peso corporal): posteriores, adutores, gémeos e glúteos. */
const PREVENTION = [
  { slug: 'flexao-nordica-nordic-hamstring', sets: 3, reps: 5 },
  { slug: 'prancha-copenhagen-adutores', sets: 3, reps: 25 },
  { slug: 'elevacao-unilateral-panturrilha', sets: 3, reps: 12 },
  { slug: 'ponte-gluteos-unilateral', sets: 3, reps: 10 },
  { slug: 'afundo-lateral-cossack-squat', sets: 2, reps: 8 }
];

async function buildPreventionWorkout() {
  const { findExerciseIn100 } = await import('../../data/exercises100');
  const exercises = PREVENTION.map(({ slug, sets, reps }) => {
    const ex = findExerciseIn100(slug);
    if (!ex) return null;
    return {
      id: ex.slug,
      name: ex.nome,
      target: ex.grupo,
      equipment: 'Peso corporal',
      suggestedReps: reps,
      defaultSets: sets,
      restTime: 60
    };
  }).filter(Boolean);
  return {
    id: 'football_prevention',
    dayId: 'football_prevention',
    name: tr('football:card.prevencao'),
    title: tr('football:card.prevencaoFutebol'),
    focus: tr('football:card.posterioresAdutoresGemeosE'),
    badge: tr('football:card.futebol'),
    duration: '15 min',
    isRestDay: false,
    exercises
  };
}

/**
 * Modo Futebol no painel: semana à volta do jogo (MD), registo rápido de treinos de equipa e jogos (minutos x RPE)
 * e o treino de prevenção. `matchDayId` = dia do jogo como dia da semana JavaScript (0 = domingo).
 */
export default function FootballWeekCard({ matchDayId, onStartWorkout, now: nowProp }) {
  const { user } = useAuth();
  const [sessions, setSessions] = useState(() => getFootballSessions());
  const [logKind, setLogKind] = useState(null);
  const [minutes, setMinutes] = useState(75);
  const [rpe, setRpe] = useState(6);
  const [when, setWhen] = useState('today');
  const [startingPrevention, setStartingPrevention] = useState(false);
  const [defaultNow] = useState(() => new Date());

  const today = nowProp || defaultNow;
  const todayId = today.getDay();
  const daysToMatch = (matchDayId - todayId + 7) % 7;

  // Datas desta semana (segunda a domingo) para marcar os dias com sessão registada
  const weekDates = useMemo(() => {
    const monday = new Date(today.getTime());
    monday.setHours(12, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    return Object.fromEntries(ORDER.map((dayId, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return [dayId, localDateKey(d)];
    }));
  }, [today]);
  const loggedDates = new Set(sessions.map((s) => s.date));

  const openLog = (kind) => {
    const meta = SESSION_KINDS.find((k) => k.id === kind);
    triggerHaptic(10);
    setMinutes(meta.defaultMinutes);
    setRpe(meta.defaultRpe);
    setWhen('today');
    setLogKind(kind);
  };

  const saveLog = () => {
    triggerHaptic(14);
    const todayKey = localDateKey(new Date());
    const date = when === 'today' ? todayKey : localDateKey(new Date(Date.now() - 86400000));
    const saved = addFootballSession({ kind: logKind, minutes, rpe, date });
    setSessions(getFootballSessions());
    pushFootballSession(user?.id, saved).catch(() => {});
    if (date === todayKey) {
      cancelStreakReminders();
      endStreakLiveActivity({ immediate: true });
    }
    setLogKind(null);
  };

  const remove = (id) => {
    triggerHaptic(8);
    removeFootballSession(id);
    setSessions(getFootballSessions());
    deleteFootballSessionRemote(user?.id, id).catch(() => {});
  };

  const startPrevention = async () => {
    if (startingPrevention) return;
    triggerHaptic(12);
    setStartingPrevention(true);
    try {
      onStartWorkout?.(await buildPreventionWorkout());
    } finally {
      setStartingPrevention(false);
    }
  };

  const recent = sessions.slice(0, 4);
  const kindLabel = (k) => SESSION_KINDS.find((x) => x.id === k)?.label || tr('football:card.sessao');

  return (
    <section aria-label={tr('football:card.semanaDeJogo')} className="rounded-2xl bg-surface-2/70 border border-white/[0.08] p-4 space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold text-white">{tr('football:card.semanaDeJogo')}</h3>
        <span className="text-xs text-zinc-400">
          {daysToMatch === 0 ? tr('football:card.jogoHoje') : daysToMatch === 1 ? tr('football:card.jogoAmanha') : tr('football:card.jogoEmDias', { value: WEEKDAY_NAMES[matchDayId], daysToMatch: daysToMatch })}
        </span>
      </div>

      <div className="grid grid-cols-7 gap-1" role="list" aria-label={tr('football:card.diasRelativosAoJogo')}>
        {ORDER.map((dayId) => {
          const label = mdLabel(dayId, matchDayId);
          const isMatch = label === 'MD';
          const isToday = dayId === todayId;
          const logged = loggedDates.has(weekDates[dayId]);
          return (
            <div
              key={dayId}
              role="listitem"
              aria-label={`${WEEKDAY_NAMES[dayId]}: ${label}${logged ? tr('football:card.sessaoRegistada') : ''}`}
              className={`relative rounded-xl py-2 flex flex-col items-center gap-0.5 border ${
                isMatch ? 'bg-primary text-app border-white' : isToday ? 'bg-accent/50 border-accent-hover text-white' : 'border-white/[0.06] text-zinc-400'
              }`}
            >
              <span className="text-[11px] font-semibold">{letterOf(dayId)}</span>
              <span className={`text-[10px] font-bold tabular-nums ${isMatch ? 'text-app' : ''}`}>{label}</span>
              {logged && <span className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${isMatch ? 'bg-app' : 'bg-white'}`} aria-hidden />}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {SESSION_KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => openLog(k.id)}
            className="min-h-[44px] rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            {k.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={startPrevention}
        disabled={startingPrevention}
        className="w-full min-h-[52px] rounded-2xl border border-white/[0.08] px-3.5 flex items-center gap-3 text-left cursor-pointer hover:border-white/[0.16] disabled:opacity-60"
      >
        <ShieldPlus className="w-5 h-5 text-white shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="flex-1 min-w-0">
          <span className="block text-[13px] font-semibold text-white">{tr('football:card.prevencao15Min')}</span>
          <span className="block text-[12px] text-zinc-400">{tr('football:card.nordicCopenhagenEGemeos')}</span>
        </span>
      </button>

      {recent.length > 0 && (
        <ul className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {recent.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-2">
              <span className="text-[12px] text-zinc-300 tabular-nums">
                <Trans i18nKey="football:card.minRpeC0C0" values={{ kindLabel: kindLabel(s.kind), minutes: s.minutes, rpe: s.rpe, value: new Date(`${s.date}T12:00:00`).toLocaleDateString(tr('common:localeTag'), { day: 'numeric', month: 'short' }).replace('.', '') }} components={{ c0: <span className="text-zinc-400" /> }} />
              </span>
              <button
                type="button"
                onClick={() => remove(s.id)}
                aria-label={tr('football:card.apagarDe', { kindLabel: kindLabel(s.kind), date: s.date })}
                className="w-11 h-11 -mr-2 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <AnimatePresence>
        {logKind && (
          <Suspense key="football-log" fallback={null}>
            <Sheet
              title={kindLabel(logKind)}
              onClose={() => setLogKind(null)}
              footer={
                <button
                  type="button"
                  onClick={saveLog}
                  className="w-full min-h-[50px] rounded-full bg-primary text-app font-semibold text-sm cursor-pointer active:scale-[0.98] transition-transform"
                >
                  {tr('football:card.guardar')}
                </button>
              }
            >
              <div className="space-y-6 pt-2">
                <div role="radiogroup" aria-label={tr('football:card.quando')} className="grid grid-cols-2 gap-2">
                  {[{ id: 'today', label: tr('football:card.hoje') }, { id: 'yesterday', label: tr('football:card.ontem') }].map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={when === o.id}
                      onClick={() => setWhen(o.id)}
                      className={`min-h-[44px] rounded-full border text-sm font-semibold cursor-pointer ${
                        when === o.id ? 'bg-accent/70 border-accent-hover text-white' : 'border-white/[0.1] text-zinc-400'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">{tr('football:card.minutos')}</p>
                  <div className="flex items-center justify-between gap-3">
                    <button type="button" aria-label={tr('football:card.menos5Minutos')} onClick={() => setMinutes((m) => Math.max(5, m - 5))} className="w-12 h-12 rounded-full bg-white/[0.06] text-white flex items-center justify-center cursor-pointer">
                      <Minus className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <span className="font-display text-4xl font-bold text-white tabular-nums">{minutes}</span>
                    <button type="button" aria-label={tr('football:card.mais5Minutos')} onClick={() => setMinutes((m) => Math.min(180, m + 5))} className="w-12 h-12 rounded-full bg-white/[0.06] text-white flex items-center justify-center cursor-pointer">
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">{tr('football:card.esforcoRpe')}</p>
                    <span className="text-[12px] text-zinc-400">{tr('football:card.t1MuitoLeve10')}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label={tr('football:card.esforcoDe1A')}>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={rpe === n}
                        onClick={() => {
                          triggerHaptic(6);
                          setRpe(n);
                        }}
                        className={`h-11 rounded-xl border text-sm font-bold tabular-nums cursor-pointer ${
                          rpe === n ? 'bg-primary text-app border-white' : 'border-white/[0.08] text-zinc-300'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-[12px] text-zinc-400 leading-relaxed">
                  <Trans i18nKey="football:card.cargaDestaSessaoC0" values={{ value: minutes * rpe }} components={{ c0: <strong className="text-white tabular-nums" /> }} />
                </p>
              </div>
            </Sheet>
          </Suspense>
        )}
      </AnimatePresence>
    </section>
  );
}
