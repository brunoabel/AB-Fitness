import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { getVoiceCuesPreference } from '../utils/speech';
import { getRunsHistory, deleteRunRecord } from '../utils/storage';
import { syncUserRunsFromSupabase, deleteRunFromSupabase } from '../services/runningSyncService';
import { triggerHaptic } from '../utils/audio';
import { getRunTargetById } from '../utils/runGoals';
import {
  AUTO_PAUSE_PREF_KEY,
  WEEKLY_GOAL_PREF_KEY,
  RUN_TARGET_PREF_KEY,
  SHARE_RUNS_PREF_KEY,
  RACE_PLAN_PREF_KEY
} from '../components/running/runPrefs';

/** Gere preferências locais da corrida, meta semanal e sincronização do histórico. */
export default function useRunPreferences(userId) {
  const [voiceEnabled, setVoiceEnabledState] = useState(() => getVoiceCuesPreference());
  const voiceEnabledRef = useRef(voiceEnabled);

  const setVoiceEnabled = useCallback((updater) => {
    setVoiceEnabledState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      voiceEnabledRef.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  const [autoPauseEnabled, setAutoPauseEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(AUTO_PAUSE_PREF_KEY);
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  const [weeklyGoalKm, setWeeklyGoalKm] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(WEEKLY_GOAL_PREF_KEY));
      return saved > 0 ? saved : 10;
    } catch {
      return 10;
    }
  });

  const [selectedTarget, setSelectedTarget] = useState(() => {
    try {
      return getRunTargetById(localStorage.getItem(RUN_TARGET_PREF_KEY));
    } catch {
      return getRunTargetById('free');
    }
  });

  // Partilha com o Clube ligada por defeito; a última escolha no resumo passa a ser o novo defeito
  const [shareWithClub, setShareWithClub] = useState(() => {
    try {
      return localStorage.getItem(SHARE_RUNS_PREF_KEY) !== 'false';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SHARE_RUNS_PREF_KEY, String(shareWithClub));
    } catch {}
  }, [shareWithClub]);

  // Plano de corrida: só a configuração (prova, começar a correr ou manter a forma); as semanas são recalculadas
  const [racePlanConfig, setRacePlanConfigState] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(RACE_PLAN_PREF_KEY) || 'null');
      if (raw && (raw.kind === 'start' || raw.kind === 'maintain')) return raw;
      return raw && raw.raceId && raw.raceDate ? raw : null;
    } catch {
      return null;
    }
  });

  const setRacePlanConfig = useCallback((config) => {
    setRacePlanConfigState(config);
    try {
      if (config) localStorage.setItem(RACE_PLAN_PREF_KEY, JSON.stringify(config));
      else localStorage.removeItem(RACE_PLAN_PREF_KEY);
    } catch {}
  }, []);

  const [runsHistory, setRunsHistory] = useState(() => getRunsHistory());

  useEffect(() => {
    try {
      localStorage.setItem(WEEKLY_GOAL_PREF_KEY, String(weeklyGoalKm));
    } catch {}
  }, [weeklyGoalKm]);

  useEffect(() => {
    try {
      localStorage.setItem(RUN_TARGET_PREF_KEY, selectedTarget?.id || 'free');
    } catch {}
  }, [selectedTarget]);

  useEffect(() => {
    let active = true;
    if (userId && userId !== 'guest-local-user') {
      syncUserRunsFromSupabase(userId)
        .then((merged) => {
          if (active && Array.isArray(merged) && merged.length > 0) {
            setRunsHistory(merged);
          }
        })
        .catch((err) => {
          console.warn('Sincronização de corridas da nuvem indisponível:', err);
        });
    }
    return () => {
      active = false;
    };
  }, [userId]);

  const reloadHistory = useCallback(() => {
    setRunsHistory(getRunsHistory());
  }, []);

  const handleDeleteRun = useCallback((e, runId) => {
    e?.stopPropagation?.();
    deleteRunRecord(runId);
    setRunsHistory(getRunsHistory());
    triggerHaptic(15);
    deleteRunFromSupabase(runId, userId).catch(() => {});
  }, [userId]);

  const totalKmsAccumulated = useMemo(
    () => runsHistory.reduce((acc, r) => acc + (Number(r.distanceKm) || 0), 0),
    [runsHistory]
  );

  return {
    voiceEnabled,
    setVoiceEnabled,
    voiceEnabledRef,
    autoPauseEnabled,
    setAutoPauseEnabled,
    weeklyGoalKm,
    setWeeklyGoalKm,
    selectedTarget,
    setSelectedTarget,
    shareWithClub,
    setShareWithClub,
    racePlanConfig,
    setRacePlanConfig,
    runsHistory,
    reloadHistory,
    handleDeleteRun,
    totalKmsAccumulated
  };
}
