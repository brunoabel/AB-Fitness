import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { canUseTrainerHub, getLatestCoachReplyForAthlete, getMyTrainer, listMyAssignedPrograms, listMyProgramSessions } from '../services/trainerService';
import { getMyAnamnesisRequest } from '../services/assessmentService';
import { getMyHabitTargets, getUnreadTrainerMessagesCount } from '../services/trainerProService';
import { getMyOpenCharges } from '../services/trainerPixService';
import { replyKey, trainerPending } from '../components/trainer/athleteTrainer';

// Último estado bom: sem rede no ginásio, o treino do PT continua a aparecer
const CACHE_KEY = 'ab_my_trainer_v1';
const SEEN_REPLY_KEY = 'ab_trainer_reply_seen_v1';
const STALE_MS = 60000;
const EMPTY = { trainer: null, programs: [], sessions: [], reply: null, form: null, habits: null, charges: [], unread: 0, errors: {} };

const readCache = (userId) => {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    return raw?.userId === userId ? { trainer: raw.trainer || null, programs: raw.programs || [], sessions: raw.sessions || [] } : null;
  } catch {
    return null;
  }
};
const store = (key, value) => {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
};
const failed = (err) => ({ data: null, error: err?.message || 'erro' });

/**
 * Tudo o que liga o atleta ao PT: quem é, treinos, resposta, questionário, metas, pagamentos e mensagens por ler.
 * Cada leitura guarda o seu erro em `errors`, para a secção respetiva o mostrar com "Tentar novamente".
 * `accessToken` é o da sessão do próprio utilizador: sem ele o pedido sai como anónimo e leva 401.
 */
export function useMyTrainer({ userId, accessToken, linkKey }) {
  const enabled = Boolean(userId && accessToken && canUseTrainerHub(userId));
  const [state, setState] = useState({ userId: null, ...EMPTY });
  const [seenReply, setSeenReply] = useState(() => {
    try {
      return localStorage.getItem(SEEN_REPLY_KEY);
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const runRef = useRef(0);
  const loadedAtRef = useRef(0);

  // Cada resposta entra no ecrã quando chega: o treino do PT não espera pelos pagamentos. Uma leitura falhada mantém
  // o que já lá estava (ou o último estado guardado no aparelho).
  const reload = useCallback(async () => {
    if (!enabled) return;
    runRef.current += 1;
    const run = runRef.current;
    loadedAtRef.current = Date.now();
    setLoading(true);
    const read = async (key, request, empty = null) => {
      const { data, error } = await request.catch(failed);
      if (run === runRef.current) {
        setState((prev) => {
          const base = prev.userId === userId ? prev : { userId, ...EMPTY, ...readCache(userId) };
          const errors = { ...base.errors, [key]: Boolean(error) };
          return error ? { ...base, errors } : { ...base, [key]: data ?? empty, errors };
        });
      }
      return error ? null : data;
    };
    const trainer = read('trainer', getMyTrainer());
    await Promise.all([
      trainer,
      read('programs', listMyAssignedPrograms(userId), []),
      read('sessions', listMyProgramSessions(userId), []),
      read('reply', getLatestCoachReplyForAthlete(userId)),
      read('form', getMyAnamnesisRequest(userId)),
      read('habits', getMyHabitTargets(userId)),
      read('charges', getMyOpenCharges(userId), []),
      trainer.then((who) => {
        const trainerId = (who || readCache(userId)?.trainer)?.trainer_id;
        return trainerId ? read('unread', getUnreadTrainerMessagesCount({ trainerId, athleteId: userId, readerId: userId }), 0) : null;
      })
    ]);
    if (run === runRef.current) setLoading(false);
  }, [enabled, userId]);

  useEffect(() => {
    if (!userId || state.userId !== userId) return;
    const { trainer, programs, sessions, errors } = state;
    if (trainer) store(CACHE_KEY, JSON.stringify({ userId, trainer, programs, sessions }));
    else if (errors.trainer === false) store(CACHE_KEY, null);
  }, [userId, state]);

  useEffect(() => {
    if (!enabled) return undefined;
    queueMicrotask(reload);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - loadedAtRef.current > STALE_MS) reload();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      runRef.current += 1;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, reload, accessToken, linkKey]);

  const current = useMemo(() => {
    if (!userId) return EMPTY;
    return state.userId === userId ? state : { ...EMPTY, ...readCache(userId) };
  }, [state, userId]);

  const patch = (change) => setState((prev) => (prev.userId === userId ? { ...prev, ...change(prev) } : prev));
  return {
    ...current,
    loading,
    pending: trainerPending({ ...current, seenReply }),
    reload,
    markRead: () => patch(() => ({ unread: 0 })),
    markFormSent: () => patch(() => ({ form: null })),
    markChargeReported: (id) => patch((prev) => ({ charges: prev.charges.map((c) => (c.id === id ? { ...c, status: 'reported' } : c)) })),
    markReplySeen: () => {
      if (!current.reply) return;
      store(SEEN_REPLY_KEY, replyKey(current.reply));
      setSeenReply(replyKey(current.reply));
    }
  };
}
