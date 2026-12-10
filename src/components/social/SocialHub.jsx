import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Trans } from 'react-i18next';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useHorizontalPager, usePullToRefresh } from '../../hooks/useGestures';
import { Users, Flame, Camera, MessageCircle, UserPlus, Loader2 } from 'lucide-react';
import { useAuth } from '../../context';
import HeadToHeadSheet from './HeadToHeadSheet';
import ModerationSheet from './ModerationSheet';
import DirectMessageSheet from './DirectMessageSheet';
import NewPostModal from './NewPostModal';
import ClubFeedView from './ClubFeedView';
import SquadLeaderboardView from './SquadLeaderboardView';
import RunChallengeCard from './RunChallengeCard';
import PrivateChallenges from './PrivateChallenges';
import InboxSheet from './InboxSheet';
import AddFriendsSheet from './AddFriendsSheet';
import { buildConversations } from '../../utils/chatThread';
import { computeMonthKm, monthStart } from '../../utils/runChallenge';
import { getRunsHistory } from '../../utils/storage';
import { InvitePassBanner, PendingRequestsSection } from './SocialRequestsAndInvite';
import { Avatar, SPRING } from './ui';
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
  listRecentMessages,
  readPendingInviteUsername,
  respondFriendRequest,
  sendFriendRequest,
  shareAthleteLink,
  togglePostRespect,
  toggleRespect,
  toggleRunRespect
} from '../../services/socialService';
import { triggerHaptic } from '../../utils/audio';

import { loadBlockedIds, withoutBlocked } from '../../services/moderationService';
import { friendlyError } from '../ui/friendlyError';
import { tr } from '../../i18n/tr.js';
function readAddParam() {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('u') || params.get('add') || readPendingInviteUsername() || '').replace(/^@/, '').trim();
  } catch {
    return readPendingInviteUsername() || '';
  }
}

const SEGMENTS = [
  { id: 'feed', label: tr('social:hub.feed') },
  { id: 'ranking', label: tr('social:hub.ranking') },
  { id: 'challenges', label: tr('social:hub.desafios') }
];

/**
 * AB Athletic Club (aba Amigos), arrumado como Strava/Instagram:
 * cabeçalho com Mensagens e Adicionar (convite, procurar e código de desafio vivem na mesma folha),
 * pedidos pendentes logo a seguir, e três separadores (Feed, Ranking, Desafios) em vez de uma pilha longa.
 */
export default function SocialHub({ onNavigateTab }) {
  const { user, isGuest, signOut } = useAuth();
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

  const [segment, setSegment] = useState('feed');
  const [inboxOpen, setInboxOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [recentMessages, setRecentMessages] = useState([]);
  const [challengeReload, setChallengeReload] = useState(0);
  const rootRef = useRef(null);
  const pagerRef = useRef(null);
  const pull = useMotionValue(0);
  const pullOpacity = useTransform(pull, [0, 40, 72], [0, 0.5, 1]);
  const pullRotate = useTransform(pull, [0, 72], [0, 270]);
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
          url.searchParams.delete('l');
          url.searchParams.delete('og');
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
      return rawErr ? friendlyError(rawErr, tr('social:hub.naoFoiPossivelCarregar')) : '';
    } catch (err) {
      return friendlyError(err, tr('social:hub.naoFoiPossivelCarregar'));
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
        ? friendlyError(p.error, tr('social:hub.naoFoiPossivelCarregar'))
        : socialErr;
      setLoadError(errMsg);
    } catch (err) {
      setLoadError(friendlyError(err, tr('social:hub.naoFoiPossivelCarregar')));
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
          ? friendlyError(p.error, tr('social:hub.naoFoiPossivelCarregar'))
          : socialErr;
        setLoadError(errMsg);
        setLoaded(true);
      } catch (err) {
        if (!alive) return;
        setLoadError(friendlyError(err, tr('social:hub.naoFoiPossivelCarregar')));
        setLoaded(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [enabled, userId, refreshSocial]);

  const incoming = useMemo(() => friendships.filter((f) => f.status === 'pending' && f.incoming), [friendships]);
  const outgoing = useMemo(() => friendships.filter((f) => f.status === 'pending' && !f.incoming), [friendships]);
  const friendCount = useMemo(() => friendships.filter((f) => f.status === 'accepted').length, [friendships]);
  const activeToday = useMemo(
    () => deriveActiveToday({ summary, feed, currentUserId: userId }),
    [summary, feed, userId]
  );
  const acceptedFriends = useMemo(() => friendships.filter((f) => f.status === 'accepted'), [friendships]);
  const conversations = useMemo(() => buildConversations(recentMessages, userId, acceptedFriends), [recentMessages, userId, acceptedFriends]);
  const unreadTotal = useMemo(() => conversations.reduce((n, c) => n + c.unread, 0), [conversations]);

  // Caixa de entrada: mensagens recentes (para o contador e a lista); recarrega ao fechar uma conversa
  const loadInbox = useCallback(async () => {
    const { data } = await listRecentMessages(userId);
    setRecentMessages(data || []);
  }, [userId]);
  useEffect(() => {
    if (!enabled) return undefined;
    queueMicrotask(loadInbox);
    const t = setInterval(loadInbox, 60000);
    return () => clearInterval(t);
  }, [enabled, loadInbox]);

  // Deslizar entre Feed, Ranking e Desafios; nas pontas o gesto passa para o separador vizinho da app
  useHorizontalPager(
    pagerRef,
    (dir) => {
      const order = SEGMENTS.map((x) => x.id);
      const next = order[order.indexOf(segment) + dir];
      if (next) {
        setSegment(next);
        return true;
      }
      onNavigateTab?.(dir > 0 ? 'profile' : 'running');
      return true;
    },
    { enabled }
  );

  // Puxar para atualizar o clube e as mensagens
  usePullToRefresh(rootRef, pull, () => Promise.all([refreshSocial(), loadInbox()]), { enabled });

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
    if (error) flash(friendlyError(error, tr('social:hub.naoFoiPossivelAtualizar')));
    refreshSocial();
  };

  const add = async (r) => {
    triggerHaptic(10);
    const { error } = await sendFriendRequest(userId, r.id);
    if (error) flash(friendlyError(error, tr('social:hub.naoFoiPossivelEnviar')));
    refreshSocial();
  };

  const acceptFromSearch = async (r) => {
    const f = friendships.find((x) => x.friend_id === r.id);
    if (f) await respond(f, true);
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
        flash(friendlyError(error, tr('social:hub.naoFoiPossivelRegistar')));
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
      flash(friendlyError(error, tr('social:hub.naoFoiPossivelRegistar')));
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
    if (r === 'copied') flash(tr('social:hub.linkDoTeuPerfil'));
    if (r === 'failed') flash(tr('social:hub.naoFoiPossivelPartilhar'));
  };

  if (!enabled) {
    return (
      <section className="max-w-xl mx-auto w-full px-5 pt-14 pb-28 text-center">
        <span className="mx-auto w-14 h-14 rounded-full bg-white/[0.06] flex items-center justify-center text-white">
          <Users className="w-6 h-6" strokeWidth={1.75} />
        </span>
        <h1 className="mt-5 font-heading text-title-xl font-bold tracking-tight text-white">
          {tr('social:hub.treinaComOsTeus')}
        </h1>
        <p className="mt-2.5 text-body text-zinc-400 max-w-sm mx-auto leading-relaxed">
          {tr('social:hub.criaUmaContaPara')}
        </p>
        {/* Sem saída o ecrã era um beco: o convidado vai direto ao ecrã de registo */}
        {isGuest && (
          <button
            type="button"
            onClick={() => signOut()}
            className="mt-7 w-full max-w-xs mx-auto min-h-[52px] inline-flex items-center justify-center rounded-full bg-primary text-app font-semibold text-[15px] cursor-pointer"
          >
            {tr('social:hub.criarContaGratis')}
          </button>
        )}
      </section>
    );
  }

  return (
    <section ref={rootRef} className="relative max-w-xl mx-auto w-full px-4 sm:px-6 pt-3 pb-28 space-y-6" aria-label={tr('social:hub.amigos')}>
      {/* Indicador do puxar para atualizar */}
      <motion.div aria-hidden="true" style={{ height: pull, opacity: pullOpacity }} className="mb-0 flex items-end justify-center overflow-hidden">
        <motion.span style={{ rotate: pullRotate }} className="mb-2 w-8 h-8 rounded-full bg-pro/15 flex items-center justify-center text-pro">
          <Loader2 className="w-4 h-4" strokeWidth={2.4} />
        </motion.span>
      </motion.div>
      {/* Cabeçalho: título, Mensagens (com contador) e Adicionar */}
      <header className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-white tracking-[-0.025em] leading-none">{tr('social:hub.amigos')}</h1>
            <p className="mt-1.5 text-[12px] text-zinc-400 tabular-nums">
              <Trans i18nKey="social:hub.abAthleticClubC0" values={{ friendCount, value: friendCount === 1 ? tr('social:hub.atleta') : tr('social:hub.atletas') }} components={{ c0: <span className="text-pro font-semibold" /> }} />
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileTap={reducedMotion ? undefined : { scale: 0.92 }}
              onClick={() => {
                triggerHaptic(8);
                setInboxOpen(true);
              }}
              aria-label={unreadTotal > 0 ? tr('social:hub.mensagensPorLer', { unreadTotal: unreadTotal }) : tr('social:hub.mensagens')}
              className="relative w-11 h-11 rounded-full bg-white/[0.06] border border-white/[0.10] flex items-center justify-center text-white cursor-pointer"
            >
              <MessageCircle className="w-[19px] h-[19px]" strokeWidth={1.9} aria-hidden="true" />
              {unreadTotal > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 rounded-full bg-pro text-white text-[10px] font-bold tabular-nums inline-flex items-center justify-center ring-2 ring-app">
                  {unreadTotal > 9 ? '9+' : unreadTotal}
                </span>
              )}
            </motion.button>
            <motion.button
              type="button"
              whileTap={reducedMotion ? undefined : { scale: 0.92 }}
              onClick={() => {
                triggerHaptic(8);
                setAddOpen(true);
              }}
              aria-label={tr('social:hub.adicionarAmigos')}
              className="w-11 h-11 rounded-full bg-gradient-to-b from-pro-cta to-pro-strong border border-white/15 flex items-center justify-center text-white shadow-[0_10px_24px_-10px_var(--color-pro-glow)] cursor-pointer"
            >
              <UserPlus className="w-[19px] h-[19px]" strokeWidth={2.1} aria-hidden="true" />
            </motion.button>
          </div>
        </div>

        {loadError && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 border border-white/[0.08] px-4 py-3 text-[13px] text-zinc-200">
            <span>{loadError}</span>
            <button
              type="button"
              disabled={retryingLoad}
              onClick={loadAll}
              className="min-h-[44px] px-3.5 rounded-full bg-primary text-app text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60"
            >
              {retryingLoad ? tr('social:hub.aTentar') : tr('social:hub.tentarDeNovo')}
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
            flash(tr('social:common.pedidoEnviadoA', { username: invitePass.username }));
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
            name: f.full_name || (f.username ? `@${f.username}` : tr('system:ui.thisAthlete'))
          })
        }
      />

      {/* Separadores: um assunto de cada vez em vez de uma pilha longa */}
      <div role="tablist" aria-label={tr('social:hub.seccoesDoClube')} className="grid grid-cols-3 p-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
        {SEGMENTS.map((seg) => {
          const on = segment === seg.id;
          return (
            <button
              key={seg.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => {
                if (on) return;
                triggerHaptic(8);
                setSegment(seg.id);
              }}
              className="relative min-h-[40px] rounded-full text-[13px] font-bold cursor-pointer"
            >
              {on && (
                <motion.span
                  layoutId="club-segment"
                  transition={reducedMotion ? { duration: 0 } : SPRING}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-gradient-to-b from-pro-cta to-pro-strong"
                />
              )}
              <span className={`relative transition-colors ${on ? 'text-white' : 'text-zinc-400'}`}>{seg.label}</span>
            </button>
          );
        })}
      </div>

      <div ref={pagerRef} className="min-h-[50vh]">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={segment}
          role="tabpanel"
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="space-y-6"
        >
          {segment === 'feed' && (
            <>
            {loaded && activeToday.length > 0 && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-zinc-400 mb-3">
                  {tr('social:hub.ativosNasUltimas24h')}
                </p>
                <div className="flex items-start gap-4 overflow-x-auto pb-1 -mx-4 px-4">
                  {activeToday.map((athlete) => {
                    const firstName = (athlete.full_name || `@${athlete.username}` || tr('social:common.atleta')).trim().split(/\s+/)[0];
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
                  name: item.full_name || (item.username ? `@${item.username}` : tr('system:ui.thisAthlete'))
                })
              }
              onDeletePost={async (item) => {
                const { error } = await deleteAthletePost(userId, item.id, item.image_url);
                if (error) {
                  setNotice(friendlyError(error));
                  setTimeout(() => setNotice(''), 2500);
                  return;
                }
                setFeed((prev) => prev.filter((p) => !(p._type === 'photo' && p.id === item.id)));
                setNotice(tr('social:hub.publicacaoApagada'));
                setTimeout(() => setNotice(''), 2000);
              }}
            />
            </>
          )}

          {segment === 'ranking' && (
            <SquadLeaderboardView
              loaded={loaded}
              summary={summary}
              friendships={friendships}
              onOpenH2H={(friend) => setH2h(friend)}
              onOpenChat={(friend) => setActiveChatFriend(friend)}
              onShareInvite={() => setAddOpen(true)}
            />
          )}

          {segment === 'challenges' && (
            <>
              {loaded && <RunChallengeCard challenge={challenge} myKm={computeMonthKm(getRunsHistory())} />}
              <PrivateChallenges reloadKey={challengeReload} />
            </>
          )}
        </motion.div>
      </AnimatePresence>
      </div>

      {/* Botão flutuante Liquid Glass estilo iOS 26 para publicar foto/evolução (só no Feed) */}
      {segment === 'feed' && (
      <motion.button
        type="button"
        whileTap={reducedMotion ? undefined : { scale: 0.92 }}
        transition={SPRING}
        onClick={() => {
          triggerHaptic(10);
          setNewPostOpen(true);
        }}
        aria-label={tr('social:hub.publicarFotoOuEvolucao')}
        title={tr('social:hub.novaPublicacao')}
        className="fixed right-5 sm:right-6 bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-8 z-30 w-[52px] h-[52px] rounded-full backdrop-blur-2xl backdrop-saturate-[200%] bg-zinc-900/55 hover:bg-zinc-800/65 border border-white/[0.2] shadow-[0_12px_32px_rgba(0,0,0,0.65),inset_0_1px_1px_rgba(255,255,255,0.32),inset_0_-1px_0.5px_rgba(255,255,255,0.06)] flex items-center justify-center text-white cursor-pointer touch-manipulation transition-colors"
      >
        <Camera className="w-[22px] h-[22px]" strokeWidth={1.85} aria-hidden="true" />
      </motion.button>
      )}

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
                name: fr.full_name || (fr.username ? `@${fr.username}` : tr('system:ui.thisAthlete'))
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
            onRead={loadInbox}
            onClose={() => {
              setActiveChatFriend(null);
              loadInbox();
            }}
            onModerate={(fr) => {
              setActiveChatFriend(null);
              setModerationTarget({
                type: 'profile',
                id: fr.friend_id || fr.id,
                userId: fr.friend_id || fr.id,
                friendshipId: fr.friendship_id,
                name: fr.full_name || (fr.username ? `@${fr.username}` : tr('system:ui.thisAthlete'))
              });
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {inboxOpen && (
          <InboxSheet
            conversations={conversations}
            friends={acceptedFriends}
            onClose={() => setInboxOpen(false)}
            onAddFriends={() => {
              setInboxOpen(false);
              setAddOpen(true);
            }}
            onOpenChat={(friend) => {
              setInboxOpen(false);
              setActiveChatFriend(friend);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {addOpen && (
          <AddFriendsSheet
            profile={profile}
            onShare={share}
            onAdd={add}
            onAccept={acceptFromSearch}
            onGoToProfile={() => {
              setAddOpen(false);
              onNavigateTab?.('profile');
            }}
            onJoinedChallenge={() => {
              setAddOpen(false);
              setSegment('challenges');
              setChallengeReload((n) => n + 1);
              flash(tr('social:common.entrasteNoDesafio'));
            }}
            onClose={() => setAddOpen(false)}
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
              flash(tr('social:hub.fotoPublicadaNoFeed'));
              refreshSocial();
            }}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
