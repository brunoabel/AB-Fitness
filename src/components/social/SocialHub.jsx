import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Search,
  Share2,
  UserPlus,
  Check,
  Clock3,
  Users,
  Flame,
  Camera,
  X
} from 'lucide-react';
import { useAuth } from '../../context';
import HeadToHeadSheet from './HeadToHeadSheet';
import ModerationSheet from './ModerationSheet';
import DirectMessageSheet from './DirectMessageSheet';
import NewPostModal from './NewPostModal';
import ClubFeedView from './ClubFeedView';
import SquadLeaderboardView from './SquadLeaderboardView';
import RunChallengeCard from './RunChallengeCard';
import PrivateChallenges from './PrivateChallenges';
import { computeMonthKm, monthStart } from '../../utils/runChallenge';
import { getRunsHistory } from '../../utils/storage';
import { InvitePassBanner, PendingRequestsSection } from './SocialRequestsAndInvite';
import { Avatar, SPRING, TAP } from './ui';
import VerifiedBadge from '../ui/VerifiedBadge';
import { isAthleteVerified } from '../../utils/userVerification';
import { SkeletonList } from '../ui/Skeleton';
import { deriveActiveToday } from '../../utils/clubHelpers';
import {
  canUseSocial,
  clearPendingInviteUsername,
  deleteAthletePost,
  getFriendFeed,
  getFriendRuns,
  getRunChallenge,
  getFriendsWeeklySummary,
  getMyProfile,
  getPublicAthletePass,
  listFeedPosts,
  listFriendships,
  readPendingInviteUsername,
  respondFriendRequest,
  searchAthletes,
  sendFriendRequest,
  shareAthleteLink,
  togglePostRespect,
  toggleRespect,
  toggleRunRespect
} from '../../services/socialService';
import { triggerHaptic } from '../../utils/audio';

import { loadBlockedIds, withoutBlocked } from '../../services/moderationService';
import { friendlyError } from '../ui/friendlyError';
function readAddParam() {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('u') || params.get('add') || readPendingInviteUsername() || '').replace(/^@/, '').trim();
  } catch {
    return readPendingInviteUsername() || '';
  }
}

function SearchResultRow({ r, onAdd, onAccept }) {
  let action;
  if (r.friendship_status === 'accepted') {
    action = (
      <span className="inline-flex items-center gap-1 text-[13px] font-medium text-zinc-400">
        <Check className="w-4 h-4 text-emerald-400" strokeWidth={2} />
        Amigos
      </span>
    );
  } else if (r.friendship_status === 'pending' && r.i_requested) {
    action = (
      <span className="inline-flex items-center gap-1 text-[13px] text-zinc-400">
        <Clock3 className="w-4 h-4" strokeWidth={1.75} />
        Enviado
      </span>
    );
  } else if (r.friendship_status === 'pending') {
    action = (
      <motion.button
        type="button"
        whileTap={TAP}
        onClick={onAccept}
        className="min-h-[44px] px-4 rounded-full bg-primary text-app text-[13px] font-bold cursor-pointer touch-manipulation active:scale-[0.98] transition-transform duration-150"
      >
        Aceitar
      </motion.button>
    );
  } else {
    action = (
      <motion.button
        type="button"
        whileTap={TAP}
        transition={SPRING}
        onClick={onAdd}
        className="min-h-[44px] px-4 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation transition-colors"
      >
        <UserPlus className="w-4 h-4" strokeWidth={1.9} />
        Adicionar
      </motion.button>
    );
  }

  return (
    <li className="flex items-center gap-3 py-3">
      <Avatar url={r.avatar_url} name={r.full_name || r.username} size={42} />
      <div className="flex-1 min-w-0">
        <p className="text-[15px] font-semibold text-white truncate flex items-center gap-1.5">
          <span className="truncate">{r.full_name || `@${r.username}`}</span>
          {isAthleteVerified(r) && <VerifiedBadge size={14} profile={r} />}
        </p>
        <p className="text-[12px] text-zinc-400 truncate mt-0.5">
          {r.username ? `@${r.username}` : 'Sem @username'}
          {r.athlete_tag ? ` · ${r.athlete_tag}` : ''}
        </p>
      </div>
      {action}
    </li>
  );
}

/**
 * AB Athletic Club (Aba Amigos):
 * Experiência editorial em 4 camadas sobre OLED #000000 sem pilhas de caixas fechadas.
 */
export default function SocialHub({ onNavigateTab }) {
  const { user } = useAuth();
  const reducedMotion = useReducedMotion();
  const userId = user?.id;
  const enabled = canUseSocial(userId);

  const [profile, setProfile] = useState(null);
  const [friendships, setFriendships] = useState([]);
  const [summary, setSummary] = useState([]);
  const [feed, setFeed] = useState([]);
  const [challenge, setChallenge] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [requestsOpen, setRequestsOpen] = useState(true);

  const [inviteUsername, setInviteUsername] = useState(readAddParam);
  const [invitePass, setInvitePass] = useState(null);
  const [inviteRequested, setInviteRequested] = useState(false);

  const [query, setQuery] = useState(readAddParam);
  const [results, setResults] = useState({ q: '', items: [], error: '' });
  const [retryingLoad, setRetryingLoad] = useState(false);
  const [h2h, setH2h] = useState(null);
  const [notice, setNotice] = useState('');
  const [activeChatFriend, setActiveChatFriend] = useState(null);
  const [moderationTarget, setModerationTarget] = useState(null);
  const [newPostOpen, setNewPostOpen] = useState(false);

  useEffect(() => {
    if (!enabled || !inviteUsername) return undefined;
    let alive = true;
    (async () => {
      const { data } = await getPublicAthletePass(inviteUsername);
      if (!alive) return;
      clearPendingInviteUsername();
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has('u') || url.searchParams.has('add')) {
          url.searchParams.delete('u');
          url.searchParams.delete('add');
          window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
        }
      } catch {
        // Ambiente sem history API
      }
      if (data && data.id !== userId) {
        setInvitePass(data);
      }
    })();
    return () => {
      alive = false;
    };
  }, [enabled, inviteUsername, userId]);

  const refreshSocial = useCallback(async () => {
    try {
      const [f, s, fd, fp, , fr, ch] = await Promise.all([
        listFriendships(),
        getFriendsWeeklySummary(),
        getFriendFeed(30),
        listFeedPosts(),
        loadBlockedIds().catch(() => null),
        getFriendRuns(30),
        getRunChallenge(monthStart(new Date()).toISOString())
      ]);
      setChallenge(ch?.data || null);
      setFriendships(f.data || []);
      setSummary(s.data || []);

      // Pessoas bloqueadas não aparecem no feed (moderationService)
      const workouts = withoutBlocked(fd.data || [], (w) => w.friend_id).map((w) => ({ ...w, _type: 'workout' }));
      const photos = withoutBlocked(fp.data || [], (p) => p.user_id).map((p) => ({ ...p, _type: 'photo' }));
      const runs = withoutBlocked(fr.data || [], (r) => r.friend_id).map((r) => ({ ...r, _type: 'run' }));
      const merged = [...workouts, ...photos, ...runs].sort((a, b) => {
        const timeA = new Date(a.completed_at || a.created_at || 0).getTime();
        const timeB = new Date(b.completed_at || b.created_at || 0).getTime();
        return timeB - timeA;
      });
      setFeed(merged);
      const rawErr = f.error || s.error || fd.error || '';
      return rawErr ? friendlyError(rawErr, 'Não foi possível carregar o clube agora.') : '';
    } catch (err) {
      return friendlyError(err, 'Não foi possível carregar o clube agora.');
    }
  }, []);

  const loadAll = useCallback(async () => {
    setRetryingLoad(true);
    try {
      const [p, socialErr] = await Promise.all([
        getMyProfile(userId).catch((err) => ({ data: null, error: err })),
        refreshSocial()
      ]);
      setProfile(p?.data || null);
      const errMsg = p?.error
        ? friendlyError(p.error, 'Não foi possível carregar o clube agora.')
        : socialErr;
      setLoadError(errMsg);
    } catch (err) {
      setLoadError(friendlyError(err, 'Não foi possível carregar o clube agora.'));
    } finally {
      setLoaded(true);
      setRetryingLoad(false);
    }
  }, [userId, refreshSocial]);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    (async () => {
      try {
        const [p, socialErr] = await Promise.all([
          getMyProfile(userId).catch((err) => ({ data: null, error: err })),
          refreshSocial()
        ]);
        if (!alive) return;
        setProfile(p?.data || null);
        const errMsg = p?.error
          ? friendlyError(p.error, 'Não foi possível carregar o clube agora.')
          : socialErr;
        setLoadError(errMsg);
        setLoaded(true);
      } catch (err) {
        if (!alive) return;
        setLoadError(friendlyError(err, 'Não foi possível carregar o clube agora.'));
        setLoaded(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [enabled, userId, refreshSocial]);

  // Pesquisa com debounce: não bloqueia a digitação
  useEffect(() => {
    const q = query.trim();
    if (!enabled || q.length < 2) return undefined;
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const { data, error } = await searchAthletes(q);
        if (!alive) return;
        if (error) {
          setResults({ q, items: [], error: friendlyError(error, 'Não foi possível pesquisar atletas agora.') });
        } else {
          setResults({ q, items: withoutBlocked(data || [], (a) => a.id), error: '' });
        }
      } catch (err) {
        if (alive) setResults({ q, items: [], error: friendlyError(err, 'Não foi possível pesquisar atletas agora.') });
      }
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query, enabled]);

  const incoming = useMemo(() => friendships.filter((f) => f.status === 'pending' && f.incoming), [friendships]);
  const outgoing = useMemo(() => friendships.filter((f) => f.status === 'pending' && !f.incoming), [friendships]);
  const friendCount = useMemo(() => friendships.filter((f) => f.status === 'accepted').length, [friendships]);
  const activeToday = useMemo(
    () => deriveActiveToday({ summary, feed, currentUserId: userId }),
    [summary, feed, userId]
  );
  const showResults = query.trim().length >= 2;

  const flashTimerRef = useRef(null);
  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const flash = (msg) => {
    setNotice(msg);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setNotice(''), 2200);
  };

  const respond = async (f, accept) => {
    triggerHaptic(accept ? [10, 30, 10] : 8);
    setFriendships((list) =>
      accept
        ? list.map((x) => (x.friendship_id === f.friendship_id ? { ...x, status: 'accepted' } : x))
        : list.filter((x) => x.friendship_id !== f.friendship_id)
    );
    const { error } = await respondFriendRequest(f.friendship_id, accept);
    if (error) flash(friendlyError(error, 'Não foi possível atualizar o pedido.'));
    refreshSocial();
  };

  const add = async (r) => {
    triggerHaptic(10);
    setResults((s) => ({
      ...s,
      items: s.items.map((x) => (x.id === r.id ? { ...x, friendship_status: 'pending', i_requested: true } : x))
    }));
    const { error } = await sendFriendRequest(userId, r.id);
    if (error) flash(friendlyError(error, 'Não foi possível enviar o pedido.'));
    refreshSocial();
  };

  const acceptFromSearch = async (r) => {
    const f = friendships.find((x) => x.friend_id === r.id);
    if (f) await respond(f, true);
    setResults((s) => ({
      ...s,
      items: s.items.map((x) => (x.id === r.id ? { ...x, friendship_status: 'accepted' } : x))
    }));
  };

  const respect = async (item) => {
    if (item._type === 'photo') {
      triggerHaptic([8, 24, 8]);
      const flip = (x) =>
        x.id === item.id
          ? { ...x, respected_by_me: !x.respected_by_me, respect_count: (x.respect_count || 0) + (x.respected_by_me ? -1 : 1) }
          : x;
      setFeed((list) => list.map(flip));
      await togglePostRespect(item.id, userId);
      return;
    }

    if (item._type === 'run') {
      triggerHaptic(item.respected_by_me ? 6 : [8, 24, 8]);
      const flipRun = (x) =>
        x._type === 'run' && x.run_id === item.run_id
          ? { ...x, respected_by_me: !x.respected_by_me, respect_count: (x.respect_count || 0) + (x.respected_by_me ? -1 : 1) }
          : x;
      setFeed((list) => list.map(flipRun));
      const { data, error } = await toggleRunRespect(item.run_id);
      if (error) {
        setFeed((list) => list.map(flipRun));
        flash(friendlyError(error, 'Não foi possível registar o respect.'));
      } else {
        setFeed((list) => list.map((x) => (x._type === 'run' && x.run_id === item.run_id ? { ...x, respect_count: data } : x)));
      }
      return;
    }

    triggerHaptic(item.respected_by_me ? 6 : [8, 24, 8]);
    const flip = (x) =>
      x.session_id === item.session_id
        ? { ...x, respected_by_me: !x.respected_by_me, respect_count: x.respect_count + (x.respected_by_me ? -1 : 1) }
        : x;
    setFeed((list) => list.map(flip));
    const { data, error } = await toggleRespect(item.session_id);
    if (error) {
      setFeed((list) => list.map(flip));
      flash(friendlyError(error, 'Não foi possível registar o respect.'));
    } else {
      setFeed((list) => list.map((x) => (x.session_id === item.session_id ? { ...x, respect_count: data } : x)));
    }
  };

  const share = async () => {
    triggerHaptic(10);
    if (!profile?.username) {
      onNavigateTab?.('profile');
      return;
    }
    const r = await shareAthleteLink(profile.username);
    if (r === 'copied') flash('Link do teu perfil copiado');
    if (r === 'failed') flash('Não foi possível partilhar o link');
  };

  if (!enabled) {
    return (
      <section className="max-w-xl mx-auto w-full px-5 pt-14 pb-28 text-center">
        <span className="mx-auto w-14 h-14 rounded-full bg-white/[0.06] flex items-center justify-center text-white">
          <Users className="w-6 h-6" strokeWidth={1.75} />
        </span>
        <h1 className="mt-5 font-heading text-title-xl font-bold tracking-tight text-white">
          Treina com os teus amigos
        </h1>
        <p className="mt-2.5 text-body text-zinc-400 max-w-sm mx-auto leading-relaxed">
          Cria uma conta para teres perfil de atleta, entrar no clube semanal e comparar a evolução com o teu grupo.
        </p>
      </section>
    );
  }

  return (
    <section className="max-w-xl mx-auto w-full px-4 sm:px-6 pt-3 pb-28 space-y-6" aria-label="Amigos">
      {/* CAMADA A: Header do Clube & Pesquisa Integrada */}
      <header className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-white tracking-[-0.025em] leading-none">
              Amigos
            </h1>
            <p className="mt-1.5 text-[12px] text-zinc-400 tabular-nums">
              AB Athletic Club · {friendCount} {friendCount === 1 ? 'atleta' : 'atletas'}
            </p>
          </div>

          <motion.button
            type="button"
            whileTap={reducedMotion ? undefined : TAP}
            onClick={share}
            disabled={!loaded}
            aria-label="Convidar amigos com o meu link"
            className="min-h-[44px] px-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer touch-manipulation disabled:opacity-50 transition-colors shrink-0"
          >
            <Share2 className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            <span>Convidar</span>
          </motion.button>
        </div>

        {/* Barra de pesquisa fluida sem caixa pesada */}
        <div>
          <label htmlFor="squad-search" className="sr-only">Procurar atletas</label>
          <div className="relative flex items-center rounded-full bg-white/[0.04] focus-within:bg-surface-2/60 border border-white/[0.08] focus-within:border-accent-hover transition-colors">
            <Search className="ml-4 w-[17px] h-[17px] text-zinc-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <input
              id="squad-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Procurar atletas por @username ou nome"
              autoCapitalize="none"
              autoCorrect="off"
              className="w-full min-h-[46px] pl-3 pr-10 bg-transparent text-base sm:text-[14px] text-white placeholder:text-zinc-500 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpar pesquisa"
                className="tap-44 mr-2 w-8 h-8 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.08] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {showResults && (
            <div className="mt-2 pt-1 pb-2 border-b border-white/[0.08]">
              {results.q !== query.trim() ? (
                <SkeletonList rows={2} className="py-2" label="A procurar atletas" />
              ) : results.error ? (
                <div role="alert" className="py-3 flex items-center justify-between gap-3 text-[13px] text-rose-300">
                  <span>{results.error}</span>
                  <button
                    type="button"
                    onClick={() => setResults({ q: '', items: [], error: '' })}
                    className="min-h-[44px] px-3 rounded-full bg-white/[0.06] text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Tentar de novo
                  </button>
                </div>
              ) : results.items.length === 0 ? (
                <p className="py-3 text-[13px] text-zinc-400">
                  Nenhum atleta encontrado. Confirma o @username ou pede o link do perfil.
                </p>
              ) : (
                <ul className="divide-y divide-white/[0.05]">
                  {results.items.map((r) => (
                    <SearchResultRow
                      key={r.id}
                      r={r}
                      onAdd={() => add(r)}
                      onAccept={() => acceptFromSearch(r)}
                    />
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {loaded && profile && !profile.username && (
          <p className="text-[12px] text-zinc-400">
            Para partilhar o teu link direto, define primeiro um{' '}
            <button
              type="button"
              onClick={() => onNavigateTab?.('profile')}
              className="text-white underline underline-offset-4 cursor-pointer"
            >
              @username no Perfil
            </button>
            .
          </p>
        )}
        {loadError && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 border border-white/[0.08] px-4 py-3 text-[13px] text-zinc-200">
            <span>{loadError}</span>
            <button
              type="button"
              disabled={retryingLoad}
              onClick={loadAll}
              className="min-h-[44px] px-3.5 rounded-full bg-primary text-app text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60"
            >
              {retryingLoad ? 'A tentar...' : 'Tentar de novo'}
            </button>
          </div>
        )}
      </header>

      {/* Convite direto via link ?u=username */}
      <InvitePassBanner
        invitePass={invitePass}
        friendships={friendships}
        inviteRequested={inviteRequested}
        onClose={() => {
          setInvitePass(null);
          setInviteUsername('');
          setQuery('');
        }}
        onRespond={respond}
        onSendInvite={async () => {
          triggerHaptic([10, 30, 10]);
          setInviteRequested(true);
          const { error } = await sendFriendRequest(userId, invitePass.id);
          if (error) {
            setInviteRequested(false);
            flash(error);
          } else {
            flash(`Pedido enviado a @${invitePass.username}`);
          }
          refreshSocial();
        }}
      />

      {/* Faixa discreta e recolhível de pedidos pendentes */}
      <PendingRequestsSection
        incoming={incoming}
        outgoing={outgoing}
        requestsOpen={requestsOpen}
        onToggleOpen={() => setRequestsOpen((v) => !v)}
        onRespond={respond}
        onModerate={(f) =>
          setModerationTarget({
            type: 'profile',
            id: f.friend_id || f.id,
            userId: f.friend_id || f.id,
            friendshipId: f.friendship_id,
            name: f.full_name || (f.username ? `@${f.username}` : 'este atleta')
          })
        }
      />

      {/* CAMADA B: Faixa "Ativos nas Últimas 24h" */}
      {loaded && activeToday.length > 0 && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-zinc-400 mb-3">
            Ativos nas últimas 24h
          </p>
          <div className="flex items-start gap-4 overflow-x-auto pb-1 -mx-4 px-4">
            {activeToday.map((athlete) => {
              const firstName = (athlete.full_name || `@${athlete.username}` || 'Atleta').trim().split(/\s+/)[0];
              const existingSummary = summary.find((s) => s.friend_id === athlete.friend_id);
              const friendship = friendships.find((f) => f.friend_id === athlete.friend_id);
              const openProfileAction = () => {
                triggerHaptic(8);
                if (existingSummary || friendship) {
                  setH2h({
                    ...(existingSummary || athlete),
                    friendship_id: friendship?.friendship_id
                  });
                } else {
                  setActiveChatFriend({
                    friend_id: athlete.friend_id,
                    full_name: athlete.full_name,
                    username: athlete.username,
                    avatar_url: athlete.avatar_url
                  });
                }
              };

              return (
                <motion.button
                  key={athlete.friend_id}
                  type="button"
                  whileTap={reducedMotion ? undefined : { scale: 0.94 }}
                  onClick={openProfileAction}
                  className="flex flex-col items-center shrink-0 w-[68px] cursor-pointer touch-manipulation group"
                >
                  <div className="relative p-[2px] rounded-full bg-white/70">
                    <div className="rounded-full bg-black p-[2px]">
                      <Avatar
                        url={athlete.avatar_url}
                        name={athlete.full_name || athlete.username}
                        size={50}
                      />
                    </div>
                    {athlete.streak > 0 && (
                      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-full bg-black border border-accent-hover inline-flex items-center gap-0.5 font-display text-[10px] font-bold text-white tabular-nums">
                        <Flame className="w-2.5 h-2.5 text-zinc-300" strokeWidth={2.2} />
                        {athlete.streak}
                      </span>
                    )}
                  </div>
                  <span className="mt-2 text-[12px] font-semibold text-white truncate max-w-full group-hover:text-zinc-200">
                    {firstName}
                  </span>
                  <span className="text-[11px] text-zinc-400 truncate max-w-full">
                    {athlete.activityLabel}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* Desafio mensal de km (aparece quando há km meus, de amigos ou da comunidade) */}
      {loaded && <RunChallengeCard challenge={challenge} myKm={computeMonthKm(getRunsHistory())} />}

      {/* Desafios privados entre amigos (criar é PRO, entrar é grátis) */}
      {loaded && <PrivateChallenges />}

      {/* CAMADA C: Ranking da Semana + Feed Unificado (sem abas redundantes) */}
      {loaded && summary.length > 0 && (
        <SquadLeaderboardView
          loaded={loaded}
          summary={summary}
          friendships={friendships}
          onOpenH2H={(friend) => setH2h(friend)}
          onOpenChat={(friend) => setActiveChatFriend(friend)}
          onShareInvite={share}
        />
      )}

      <ClubFeedView
        loaded={loaded}
        feed={feed}
        currentUserId={userId}
        onNewPost={() => setNewPostOpen(true)}
        onRespect={respect}
        onOpenChat={(friend) => setActiveChatFriend(friend)}
        onModerate={({ item, friendId }) =>
          setModerationTarget({
            type: item._type === 'photo' ? 'post' : 'profile',
            id: item._type === 'photo' ? item.id : friendId,
            userId: friendId,
            name: item.full_name || (item.username ? `@${item.username}` : 'este atleta')
          })
        }
        onDeletePost={async (item) => {
          const { error } = await deleteAthletePost(userId, item.id, item.image_url);
          if (error) {
            setNotice(error);
            setTimeout(() => setNotice(''), 2500);
            return;
          }
          setFeed((prev) => prev.filter((p) => !(p._type === 'photo' && p.id === item.id)));
          setNotice('Publicação apagada.');
          setTimeout(() => setNotice(''), 2000);
        }}
      />

      {/* Botão flutuante Liquid Glass estilo iOS 26 para publicar foto/evolução */}
      <motion.button
        type="button"
        whileTap={reducedMotion ? undefined : { scale: 0.92 }}
        transition={SPRING}
        onClick={() => {
          triggerHaptic(10);
          setNewPostOpen(true);
        }}
        aria-label="Publicar foto ou evolução no clube"
        title="Nova publicação"
        className="fixed right-5 sm:right-6 bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-8 z-30 w-[52px] h-[52px] rounded-full backdrop-blur-2xl backdrop-saturate-[200%] bg-zinc-900/55 hover:bg-zinc-800/65 border border-white/[0.2] shadow-[0_12px_32px_rgba(0,0,0,0.65),inset_0_1px_1px_rgba(255,255,255,0.32),inset_0_-1px_0.5px_rgba(255,255,255,0.06)] flex items-center justify-center text-white cursor-pointer touch-manipulation transition-colors"
      >
        <Camera className="w-[22px] h-[22px]" strokeWidth={1.85} aria-hidden="true" />
      </motion.button>

      <AnimatePresence>
        {notice && (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={reducedMotion ? { duration: 0 } : SPRING}
            className="fixed left-1/2 -translate-x-1/2 bottom-[calc(env(safe-area-inset-bottom,0px)+92px)] z-40 px-4 py-2.5 rounded-full bg-surface-2 border border-accent-hover text-white text-[13px] font-semibold"
          >
            {notice}
          </motion.p>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {h2h && (
          <HeadToHeadSheet
            friend={h2h}
            onClose={() => setH2h(null)}
            onRemoved={() => {
              setH2h(null);
              refreshSocial();
            }}
            onOpenChat={(fr) => {
              setH2h(null);
              setActiveChatFriend(fr);
            }}
            onModerate={() => {
              const fr = h2h;
              setH2h(null);
              setModerationTarget({
                type: 'profile',
                id: fr.friend_id || fr.id,
                userId: fr.friend_id || fr.id,
                friendshipId: fr.friendship_id,
                name: fr.full_name || (fr.username ? `@${fr.username}` : 'este atleta')
              });
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {moderationTarget && (
          <ModerationSheet
            currentUserId={userId}
            target={moderationTarget}
            onClose={() => setModerationTarget(null)}
            onBlocked={() => {
              setActiveChatFriend(null);
              refreshSocial();
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activeChatFriend && (
          <DirectMessageSheet
            friend={activeChatFriend}
            currentUserId={userId}
            currentUserProfile={profile}
            onClose={() => setActiveChatFriend(null)}
            onModerate={(fr) => {
              setActiveChatFriend(null);
              setModerationTarget({
                type: 'profile',
                id: fr.friend_id || fr.id,
                userId: fr.friend_id || fr.id,
                friendshipId: fr.friendship_id,
                name: fr.full_name || (fr.username ? `@${fr.username}` : 'este atleta')
              });
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {newPostOpen && (
          <NewPostModal
            isOpen={newPostOpen}
            onClose={() => setNewPostOpen(false)}
            userId={userId}
            profile={profile}
            onPostCreated={() => {
              flash('Foto publicada no feed e perfil com sucesso!');
              refreshSocial();
            }}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
