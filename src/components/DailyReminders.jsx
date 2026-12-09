import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Check, Lock, Plus } from 'lucide-react';
import { useAuth } from '../context';
import { useProPaywall } from '../hooks/useProPaywall';
import { useToday } from '../hooks/useToday';
import { triggerHaptic } from '../utils/audio';
import { localDateKey } from '../utils/dateKey.js';
import { isNativeApp } from '../platform/native.js';
import { ensureNativeNotificationPermission } from '../platform/nativeNotifications.js';
import { syncAppDailyReminders } from '../platform/nativeReminders.js';
import {
  ALL_DAYS,
  DAILY_REMINDERS_EVENT,
  MAX_REMINDERS,
  MAX_REMINDER_TEXT,
  deleteReminder,
  formatReminderTime,
  getDoneToday,
  getReminders,
  remindersForDay,
  saveReminder,
  setReminderDone
} from '../utils/dailyReminders';
import { tr } from '../i18n/tr.js';

const EMPTY_DRAFT = { id: null, text: '', time: '08:00', days: [...ALL_DAYS] };
// Segunda primeiro, como no resto da app
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function draftFrom(reminder) {
  return { id: reminder.id, text: reminder.text, time: formatReminderTime(reminder), days: [...reminder.days] };
}

function daysLabel(days) {
  if (days.length === 7) return tr('reminders:everyDay');
  return DAY_ORDER.filter((d) => days.includes(d)).map((d) => tr(`common:weekdaysShort.${d}`)).join(' ');
}

/** Os widgets refletem a mudança logo, sem esperar que a app vá para segundo plano. */
function refreshWidgets(hasPro) {
  if (!isNativeApp()) return;
  import('../platform/nativeWidgets.js').then((m) => m.syncHomeWidgets({ hasPro })).catch(() => {});
}

export default function DailyReminders() {
  const { hasProAccess } = useAuth();
  const { openSheet } = useProPaywall();
  const now = useToday();
  const [reminders, setReminders] = useState(() => getReminders());
  // O feito guarda o dia: ao passar a meia-noite com a app aberta, o de ontem deixa de contar
  const [done, setDone] = useState(() => getDoneToday());
  const doneIds = done.dayKey === localDateKey(now) ? done.ids : [];
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    const reload = () => {
      setReminders(getReminders());
      setDone(getDoneToday());
    };
    window.addEventListener(DAILY_REMINDERS_EVENT, reload);
    return () => window.removeEventListener(DAILY_REMINDERS_EVENT, reload);
  }, []);

  const today = useMemo(() => remindersForDay(reminders, now), [reminders, now]);
  const others = useMemo(() => reminders.filter((r) => !today.includes(r)), [reminders, today]);
  const doneCount = today.filter((r) => doneIds.includes(r.id)).length;

  if (!hasProAccess) {
    return (
      <section id="daily-reminders" aria-label={tr('reminders:title')} className="pt-7 border-t border-white/[0.08] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Bell className="w-4 h-4 shrink-0 text-white" strokeWidth={1.9} aria-hidden="true" />
            <h2 className="text-[14px] font-semibold text-white">{tr('reminders:title')}</h2>
          </div>
          <span className="text-[10px] font-bold tracking-[0.08em] text-pro">PRO</span>
        </div>
        <div className="flex items-center gap-3 min-h-[44px] px-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08]" aria-hidden="true">
          <Lock className="w-3.5 h-3.5 text-zinc-500 shrink-0" strokeWidth={2} />
          <span className="flex-1 text-[13px] font-medium text-zinc-400 truncate">{tr('reminders:example')}</span>
          <span className="text-[12px] text-zinc-500 tabular-nums">08:00</span>
        </div>
        <p className="text-[12px] text-zinc-400 leading-relaxed">{tr('reminders:lockedHint')}</p>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            openSheet('daily_reminders');
          }}
          className="min-h-[44px] px-4 rounded-full border border-white/[0.12] bg-white/[0.04] text-[12px] font-semibold text-white cursor-pointer touch-manipulation active:scale-[0.98] transition-transform"
        >
          {tr('reminders:unlock')}
        </button>
      </section>
    );
  }

  const persist = (list) => {
    setReminders(list);
    syncAppDailyReminders({ hasPro: true }).catch(() => {});
    refreshWidgets(true);
  };

  const handleToggle = (id) => {
    const wasDone = doneIds.includes(id);
    triggerHaptic(wasDone ? 6 : [10, 24, 14]);
    setDone(setReminderDone(id, !wasDone));
    refreshWidgets(true);
  };

  const handleSave = async () => {
    const text = draft.text.trim();
    if (!text) return;
    const [hour, minute] = draft.time.split(':').map(Number);
    triggerHaptic(10);
    if (isNativeApp()) {
      const perm = await ensureNativeNotificationPermission();
      setMessage(perm === 'granted' ? null : tr('reminders:notificationsOff'));
    }
    persist(saveReminder({ id: draft.id || undefined, text, hour, minute, days: draft.days }));
    setDraft(null);
  };

  const handleDelete = () => {
    triggerHaptic(8);
    persist(deleteReminder(draft.id));
    setDraft(null);
  };

  const toggleDraftDay = (d) => {
    setDraft((cur) => {
      const has = cur.days.includes(d);
      const days = has ? cur.days.filter((x) => x !== d) : [...cur.days, d];
      return { ...cur, days: days.length ? days : cur.days };
    });
  };

  const row = (r, isToday) => {
    const done = isToday && doneIds.includes(r.id);
    return (
      <li key={r.id} className="flex items-center gap-1">
        {isToday ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={done}
            aria-label={r.text}
            onClick={() => handleToggle(r.id)}
            className="min-w-[44px] min-h-[44px] -ml-2.5 flex items-center justify-center cursor-pointer touch-manipulation shrink-0"
          >
            <span className={`w-[22px] h-[22px] rounded-full border flex items-center justify-center transition-colors ${done ? 'bg-pro border-pro' : 'border-white/25'}`}>
              {done && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} aria-hidden="true" />}
            </span>
          </button>
        ) : (
          <span className="min-w-[44px] -ml-2.5 shrink-0" aria-hidden="true" />
        )}
        <button
          type="button"
          onClick={() => {
            triggerHaptic(6);
            setDraft(draftFrom(r));
          }}
          aria-label={tr('reminders:editA11y', { text: r.text })}
          className="flex-1 min-w-0 min-h-[44px] flex items-center gap-3 text-left cursor-pointer touch-manipulation"
        >
          <span className={`flex-1 min-w-0 truncate text-[14px] font-medium ${done ? 'text-zinc-500 line-through' : isToday ? 'text-white' : 'text-zinc-500'}`}>
            {r.text}
          </span>
          <span className="text-[12px] text-zinc-500 tabular-nums shrink-0">
            {isToday ? formatReminderTime(r) : daysLabel(r.days)}
          </span>
        </button>
      </li>
    );
  };

  return (
    <section id="daily-reminders" aria-label={tr('reminders:title')} className="pt-7 border-t border-white/[0.08] space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Bell className="w-4 h-4 shrink-0 text-white" strokeWidth={1.9} aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-[14px] font-semibold text-white">{tr('reminders:title')}</h2>
            <p className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
              {today.length
                ? tr('reminders:doneOfToday', { done: doneCount, total: today.length })
                : tr('reminders:emptyHint')}
            </p>
          </div>
        </div>
        {reminders.length < MAX_REMINDERS && !draft && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              setDraft({ ...EMPTY_DRAFT, days: [...ALL_DAYS] });
            }}
            aria-label={tr('reminders:add')}
            className="min-w-[44px] min-h-[44px] rounded-full border border-white/[0.08] bg-white/[0.03] text-white inline-flex items-center justify-center cursor-pointer touch-manipulation shrink-0"
          >
            <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>

      {(today.length > 0 || others.length > 0) && (
        <ul>
          {today.map((r) => row(r, true))}
          {others.map((r) => row(r, false))}
        </ul>
      )}

      {message && <p className="text-[11px] text-zinc-400">{message}</p>}

      <AnimatePresence initial={false}>
        {draft && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="pt-3 mt-1 border-t border-white/[0.06] space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={draft.text}
                  maxLength={MAX_REMINDER_TEXT}
                  autoFocus
                  enterKeyHint="done"
                  placeholder={tr('reminders:placeholder')}
                  aria-label={tr('reminders:textLabel')}
                  onChange={(e) => setDraft((cur) => ({ ...cur, text: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSave();
                  }}
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-[14px] text-white placeholder:text-zinc-500 outline-none focus:border-white/25"
                />
                <input
                  type="time"
                  value={draft.time}
                  aria-label={tr('reminders:timeLabel')}
                  onChange={(e) => setDraft((cur) => ({ ...cur, time: e.target.value || cur.time }))}
                  className="min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-[14px] text-white tabular-nums outline-none focus:border-white/25 [color-scheme:dark]"
                />
              </div>

              <div className="flex items-center gap-1" role="group" aria-label={tr('reminders:daysLabel')}>
                {DAY_ORDER.map((d) => {
                  const active = draft.days.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleDraftDay(d)}
                      className={`flex-1 min-h-[44px] rounded-full text-[11px] font-semibold border transition-colors cursor-pointer touch-manipulation ${
                        active ? 'bg-accent/70 border-accent-hover text-white' : 'bg-white/[0.03] border-white/[0.08] text-zinc-500'
                      }`}
                    >
                      {tr(`common:weekdaysShort.${d}`)}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={!draft.text.trim()}
                  className="min-h-[44px] px-5 rounded-full bg-primary text-app text-[12px] font-semibold cursor-pointer touch-manipulation active:scale-[0.98] transition-transform disabled:opacity-40 disabled:cursor-default"
                >
                  {tr('reminders:save')}
                </button>
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="min-h-[44px] px-3 rounded-full text-[12px] font-semibold text-zinc-400 hover:text-white cursor-pointer touch-manipulation"
                >
                  {tr('reminders:cancel')}
                </button>
                {draft.id && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="ml-auto min-h-[44px] px-3 rounded-full text-[12px] font-semibold text-zinc-500 hover:text-white cursor-pointer touch-manipulation"
                  >
                    {tr('reminders:delete')}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
