import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Droplets, Bell, BellOff, RotateCcw, Check } from 'lucide-react';
import {
  computeDailyWaterTargetMl,
  formatLiters,
  getHydrationToday,
  HYDRATION_UPDATED_EVENT,
  addWaterToday,
  undoLastWaterToday,
  getHydrationPrefs,
  saveHydrationPrefs,
  getNotificationSupport,
  requestHydrationNotificationPermission,
  syncHydrationReminders
} from '../utils/hydration';
import { isNativeApp } from '../platform/native.js';
import { ensureNativeNotificationPermission, cancelStreakReminders } from '../platform/nativeNotifications.js';
import { endStreakLiveActivity } from '../platform/nativeLiveActivity.js';
import { syncAppStreakState } from '../platform/nativeReminders.js';
import { getStreakReminderPrefs, saveStreakReminderPrefs } from '../utils/streakNotifications.js';
import { useAuth } from '../context';
import { getLocalFitnessProfile, subscribeFitnessProfile } from '../services/fitnessProfileService';
import { sound, triggerHaptic } from '../utils/audio';
import { tr } from '../i18n/tr.js';

const QUICK_AMOUNTS = [250, 500, 750];
const INTERVAL_OPTIONS = [
  { minutes: 60, label: '1h' },
  { minutes: 90, label: '1h30' },
  { minutes: 120, label: '2h' },
  { minutes: 180, label: '3h' }
];

/**
 * Faixa editorial de Hidratação Diária (sem card pesado):
 * meta mínima calculada automaticamente pelo peso do perfil + registo em 1 toque + lembretes.
 */
export default function HydrationStrip() {
  const { user, isPro } = useAuth();
  const fullName = user?.user_metadata?.full_name || '';
  const [profile, setProfile] = useState(() => getLocalFitnessProfile());
  const [log, setLog] = useState(() => getHydrationToday());
  const [prefs, setPrefs] = useState(() => getHydrationPrefs());
  const [streakPrefs, setStreakPrefs] = useState(() => getStreakReminderPrefs());
  const [showSettings, setShowSettings] = useState(false);
  const [permMessage, setPermMessage] = useState(null);

  useEffect(() => subscribeFitnessProfile(setProfile), []);
  useEffect(() => {
    const onUpdated = () => setLog(getHydrationToday());
    window.addEventListener(HYDRATION_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(HYDRATION_UPDATED_EVENT, onUpdated);
  }, []);

  const targetMl = useMemo(() => {
    if (Number.isFinite(prefs.customTargetMl) && prefs.customTargetMl >= 1000) {
      return prefs.customTargetMl;
    }
    return computeDailyWaterTargetMl(profile?.weightKg, profile?.primaryGoal);
  }, [profile?.weightKg, profile?.primaryGoal, prefs.customTargetMl]);

  const prevSyncMetaRef = useRef({ targetMl, fullName });
  useEffect(() => {
    const prev = prevSyncMetaRef.current;
    if (prev.targetMl === targetMl && prev.fullName === fullName) return;
    prevSyncMetaRef.current = { targetMl, fullName };
    if (!isNativeApp()) return;
    const currentPrefs = getHydrationPrefs();
    if (!currentPrefs.enabled) return;
    const currentLog = getHydrationToday();
    syncHydrationReminders(currentPrefs, {
      consumedMl: currentLog.consumedMl,
      targetMl,
      fullName
    });
  }, [targetMl, fullName]);

  const pct = Math.min(100, Math.round((log.consumedMl / targetMl) * 100));
  const goalReached = log.consumedMl >= targetMl;
  const remainingMl = Math.max(0, targetMl - log.consumedMl);

  const handleAdd = (ml) => {
    const wasReached = log.consumedMl >= targetMl;
    const next = addWaterToday(ml);
    setLog(next);
    if (prefs.enabled) {
      syncHydrationReminders(prefs, { consumedMl: next.consumedMl, targetMl, fullName });
    }
    if (!wasReached && next.consumedMl >= targetMl) {
      triggerHaptic([12, 30, 18]);
      sound.playSuccess();
    } else {
      triggerHaptic(8);
    }
  };

  const handleUndo = () => {
    triggerHaptic(6);
    const next = undoLastWaterToday();
    setLog(next);
    if (prefs.enabled) {
      syncHydrationReminders(prefs, { consumedMl: next.consumedMl, targetMl, fullName });
    }
  };

  const handleToggleReminders = async () => {
    triggerHaptic(10);
    setPermMessage(null);
    if (prefs.enabled) {
      const next = saveHydrationPrefs({ enabled: false });
      setPrefs(next);
      syncHydrationReminders(next, { consumedMl: log.consumedMl, targetMl, fullName });
      return;
    }
    const { supported } = getNotificationSupport();
    if (!supported) {
      setPrefs(saveHydrationPrefs({ enabled: true }));
      setPermMessage(
        isNativeApp()
          ? tr('home:hydration.lembretesAtivosNaApp')
          : tr('home:hydration.lembretesAtivosNaApp2')
      );
      return;
    }
    const result = await requestHydrationNotificationPermission();
    if (result === 'granted') {
      const next = saveHydrationPrefs({ enabled: true, lastNotifiedAt: new Date().toISOString() });
      setPrefs(next);
      syncHydrationReminders(next, { consumedMl: log.consumedMl, targetMl, fullName });
    } else {
      setPrefs(saveHydrationPrefs({ enabled: false }));
      setPermMessage(
        isNativeApp()
          ? tr('home:hydration.notificacoesDesativadasAtivaNas')
          : tr('home:hydration.notificacoesBloqueadasNoNavegador')
      );
    }
  };

  const handleToggleStreakReminders = async () => {
    triggerHaptic(10);
    setPermMessage(null);
    if (streakPrefs.enabled) {
      const next = saveStreakReminderPrefs({ enabled: false });
      setStreakPrefs(next);
      await cancelStreakReminders();
      endStreakLiveActivity({ immediate: true });
      return;
    }
    if (isNativeApp()) {
      const perm = await ensureNativeNotificationPermission();
      if (perm !== 'granted') {
        setStreakPrefs(saveStreakReminderPrefs({ enabled: false }));
        setPermMessage(tr('home:hydration.notificacoesDesativadasAtivaNas2'));
        return;
      }
    }
    const next = saveStreakReminderPrefs({ enabled: true });
    setStreakPrefs(next);
    syncAppStreakState({ isPro }).catch(() => {});
  };

  const handleSelectInterval = (minutes) => {
    triggerHaptic(6);
    const next = saveHydrationPrefs({ intervalMinutes: minutes });
    setPrefs(next);
    if (next.enabled) {
      syncHydrationReminders(next, { consumedMl: log.consumedMl, targetMl, fullName });
    }
  };

  return (
    <section
      aria-label={tr('home:hydration.hidratacaoDiaria')}
      className="pt-7 border-t border-white/[0.08] space-y-3.5"
    >
      {/* Cabeçalho compacto */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Droplets
            className={`w-4 h-4 shrink-0 ${goalReached ? 'text-emerald-400' : 'text-sky-400'}`}
            strokeWidth={1.9}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 flex-wrap">
              <h2 className="text-[14px] font-semibold text-white">{tr('home:hydration.hidratacao')}</h2>
              <span className="text-[13px] font-medium text-zinc-400 tabular-nums">
                {formatLiters(log.consumedMl)}{' '}
                <span className="text-zinc-600">/</span>{' '}
                {formatLiters(targetMl)}
              </span>
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
              {goalReached ? (
                <span className="text-emerald-400 inline-flex items-center gap-1 font-medium">
                  <Check className="w-3 h-3" strokeWidth={2.5} aria-hidden="true" />
                  {tr('home:hydration.metaDiariaCumprida')}
                </span>
              ) : (
                <>
                  {tr('home:hydration.faltam', { liters: formatLiters(remainingMl), value: profile?.weightKg ? tr('home:hydration.baseKg', { weightKg: profile.weightKg }) : '' })}
                </>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            setShowSettings((v) => !v);
          }}
          aria-expanded={showSettings}
          aria-label={tr('home:hydration.configurarLembretesDeAgua')}
          className={`tap-44 min-h-[36px] px-3 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation transition-colors shrink-0 ${
            prefs.enabled
              ? 'bg-sky-500/15 border-sky-400/35 text-sky-300'
              : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
          }`}
        >
          {prefs.enabled ? (
            <Bell className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
          ) : (
            <BellOff className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
          )}
          <span>{prefs.enabled ? tr('home:hydration.aCada', { value: INTERVAL_OPTIONS.find((o) => o.minutes === prefs.intervalMinutes)?.label || '2h' }) : tr('home:hydration.lembretes')}</span>
        </button>
      </div>

      {/* Barra fina de progresso */}
      <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
        <div
          className={`h-full rounded-full transition-[width,background-color] duration-300 ease-out ${
            goalReached ? 'bg-emerald-400' : 'bg-sky-400'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Botões rápidos de registo */}
      <div className="flex items-center gap-2">
        {QUICK_AMOUNTS.map((ml) => (
          <button
            key={ml}
            type="button"
            onClick={() => handleAdd(ml)}
            className="flex-1 min-h-[44px] rounded-full bg-white/[0.04] hover:bg-white/[0.09] active:scale-[0.97] border border-white/[0.08] text-[12px] font-semibold text-white tabular-nums transition-[background-color,transform] duration-150 cursor-pointer touch-manipulation"
          >
            {tr('home:hydration.ml', { ml })}
          </button>
        ))}

        {log.entries.length > 0 && (
          <button
            type="button"
            onClick={handleUndo}
            aria-label={tr('home:hydration.desfazerUltimoRegistoDe')}
            title={tr('home:hydration.desfazerUltimoRegisto')}
            className="min-h-[44px] min-w-[44px] rounded-full bg-transparent hover:bg-white/[0.06] border border-white/[0.08] text-zinc-400 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer touch-manipulation shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Painel inline subtil de configuração de lembretes */}
      <AnimatePresence initial={false}>
        {showSettings && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="pt-3 mt-1 border-t border-white/[0.06] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[12px] font-semibold text-white">{tr('home:hydration.lembretesDeAgua')}</p>
                  <p className="text-[11px] text-zinc-400">
                    {tr('home:hydration.entreAsHE', { value: String(prefs.startHour).padStart(2, '0'), value2: String(prefs.endHour).padStart(2, '0') })}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label={tr('home:hydration.lembretesDeAgua')}
                  aria-checked={prefs.enabled}
                  onClick={handleToggleReminders}
                  className="min-w-[44px] min-h-[44px] -mr-1.5 flex items-center justify-end cursor-pointer shrink-0"
                >
                  <span
                    className={`relative w-11 h-6 rounded-full transition-colors block ${
                      prefs.enabled ? 'bg-sky-500' : 'bg-white/[0.12]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                        prefs.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {INTERVAL_OPTIONS.map((opt) => {
                  const active = prefs.intervalMinutes === opt.minutes;
                  return (
                    <button
                      key={opt.minutes}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectInterval(opt.minutes)}
                      className={`flex-1 min-h-[44px] rounded-full text-[11px] font-semibold border transition-colors cursor-pointer touch-manipulation ${
                        active
                          ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                          : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {permMessage && (
                <p className="text-[11px] text-rose-300 leading-relaxed">{permMessage}</p>
              )}

              <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between gap-3">
                <div>
                  <p className="text-[12px] font-semibold text-white">{tr('home:hydration.lembretesDeSequencia')}</p>
                  <p className="text-[11px] text-zinc-400">
                    {tr('home:hydration.avisaAs19h00E')}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label={tr('home:hydration.lembretesDeSequencia')}
                  aria-checked={streakPrefs.enabled}
                  onClick={handleToggleStreakReminders}
                  className="min-w-[44px] min-h-[44px] -mr-1.5 flex items-center justify-end cursor-pointer shrink-0"
                >
                  <span
                    className={`relative w-11 h-6 rounded-full transition-colors block ${
                      streakPrefs.enabled ? 'bg-accent' : 'bg-white/[0.12]'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                        streakPrefs.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
