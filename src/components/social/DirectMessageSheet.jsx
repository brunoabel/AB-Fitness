import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion } from 'motion/react';
import { useSwipeBack } from '../../hooks/useGestures';
import { ArrowUp, ChevronLeft, Crown, Flag, MoreHorizontal } from 'lucide-react';
import { Avatar, SPRING } from './ui';
import VerifiedBadge from '../ui/VerifiedBadge';
import { SkeletonList } from '../ui/Skeleton';
import { isAthleteVerified, isAthleteCeo } from '../../utils/userVerification';
import { listDirectMessages, markConversationRead, sendDirectMessage } from '../../services/socialService';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { triggerHaptic } from '../../utils/audio';
import { useOverlay } from '../../hooks/useOverlay';
import { buildThread, lastSeenMineId, timeLabel } from '../../utils/chatThread';
import { friendlyError } from '../ui/friendlyError';
import { tr } from '../../i18n/tr.js';

const QUICK_REPLIES = ['social:dm.bomTreino', 'social:dm.boraTreinar', 'social:dm.novoPr', 'social:dm.focoTotal'];
const MAX_INPUT_PX = 120;

function createOptimisticDm(currentUserId, friendId, content) {
  const now = Date.now();
  return { id: `temp_${now}`, sender_id: currentUserId, receiver_id: friendId, content, created_at: new Date(now).toISOString(), read_at: null };
}

/** Assinatura do estado da conversa (ids e leituras) para a sincronização saber se algo mudou. */
const signature = (list) => list.map((m) => `${m.id}:${m.read_at ? 1 : 0}`).join('|');

/**
 * Conversa direta em ecrã inteiro (padrão iMessage): bolhas agrupadas por remetente com separadores de dia,
 * as minhas em safira, "Visto" na última lida, composer que cresce e denúncia no menu •••.
 * `onRead`: chamado depois de marcar as mensagens do amigo como lidas (atualiza a caixa de entrada).
 */
export default function DirectMessageSheet({ friend, currentUserId, currentUserProfile, onClose, onModerate, onRead }) {
  const reduce = useReducedMotion();
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const scrollRef = useRef(null);
  const screenRef = useRef(null);
  const screenX = useMotionValue(0);
  // Deslizar para a direita volta à lista (como no iOS), em qualquer ponto da conversa
  useSwipeBack(screenRef, screenX, onClose, { enabled: !reduce });
  const inputRef = useRef(null);
  const initialIds = useRef(null);
  const onReadRef = useRef(onRead);
  useEffect(() => {
    onReadRef.current = onRead;
  }, [onRead]);

  const friendId = friend?.friend_id || friend?.id;
  const friendName = friend?.full_name || (friend?.username ? `@${friend.username}` : tr('social:common.amigo'));
  const firstName = (friend?.full_name || '').trim().split(/\s+/)[0] || friendName;
  const isCeo = isAthleteCeo(friend);
  const isVerified = isAthleteVerified(friend);

  const thread = useMemo(() => buildThread(messages, currentUserId), [messages, currentUserId]);
  const seenId = useMemo(() => lastSeenMineId(messages, currentUserId), [messages, currentUserId]);

  useOverlay(onClose);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (menuOpen) setMenuOpen(false);
        else onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, menuOpen]);

  const scrollToBottom = (smooth = true) => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth && !reduce ? 'smooth' : 'auto' });
  };

  const markRead = () => {
    markConversationRead(currentUserId, friendId).then(() => onReadRef.current?.(friendId));
  };

  useEffect(() => {
    if (!friendId || !currentUserId) return undefined;
    let alive = true;
    queueMicrotask(() => {
      if (alive) {
        setLoading(true);
        setLoadError('');
      }
    });
    listDirectMessages(currentUserId, friendId)
      .then(({ data, error }) => {
        if (!alive) return;
        if (error && !(data || []).length) {
          setLoadError(friendlyError(error, tr('social:dm.naoFoiPossivelCarregar')));
        } else {
          const list = data || [];
          initialIds.current = new Set(list.map((m) => String(m.id)));
          setMessages(list);
          if (list.some((m) => m.sender_id === friendId && !m.read_at)) markRead();
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!alive) return;
        setLoadError(friendlyError(err, tr('social:dm.naoFoiPossivelCarregar')));
        setLoading(false);
      });

    // Sincronização leve de 20 s: mensagens perdidas e o "Visto" das minhas (o Realtime só ouve inserções para mim)
    const sync = () => {
      listDirectMessages(currentUserId, friendId).then(({ data }) => {
        if (!alive || !Array.isArray(data)) return;
        setMessages((prev) => {
          const pending = prev.filter((m) => String(m.id || '').startsWith('temp_'));
          const next = pending.length ? [...data, ...pending] : data;
          return signature(next) === signature(prev) ? prev : next;
        });
      });
    };

    let channel = null;
    if (isSupabaseConfigured() && supabase) {
      const pairKey = [currentUserId, friendId].sort().join(':');
      channel = supabase
        .channel(`dm:${pairKey}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friend_messages', filter: `receiver_id=eq.${currentUserId}` }, (payload) => {
          const msg = payload?.new;
          if (!alive || !msg || msg.sender_id !== friendId) return;
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          triggerHaptic(6);
          markRead();
        })
        .subscribe();
    }
    const interval = setInterval(sync, 20000);
    return () => {
      alive = false;
      clearInterval(interval);
      if (channel && supabase) {
        try {
          supabase.removeChannel(channel);
        } catch {
          /* canal já fechado */
        }
      }
    };
    // markRead usa refs e ids estáveis; incluir a função recriaria o canal a cada render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friendId, currentUserId, reloadTick]);

  // Desce ao fundo quando chega ou sai uma mensagem
  useLayoutEffect(() => {
    if (!loading) scrollToBottom(initialIds.current && messages.length > initialIds.current.size);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length, loading]);

  // Composer que cresce até ~5 linhas
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_INPUT_PX)}px`;
  }, [inputText]);

  const handleSend = async (textToSend) => {
    const text = (textToSend || inputText).trim();
    if (!text || !currentUserId || !friendId || sending) return;
    triggerHaptic(10);
    setSending(true);
    setSendError('');
    if (!textToSend) setInputText('');
    const optimistic = createOptimisticDm(currentUserId, friendId, text);
    setMessages((prev) => [...prev, optimistic]);
    try {
      const { data, error } = await sendDirectMessage(currentUserId, friendId, text, currentUserProfile);
      if (error || !data) {
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
        if (!textToSend) setInputText(text);
        setSendError(friendlyError(error, tr('social:dm.naoFoiPossivelEnviar')));
        return;
      }
      setMessages((prev) => prev.map((m) => (m.id === optimistic.id ? data : m)));
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      if (!textToSend) setInputText(text);
      setSendError(friendlyError(err, tr('social:dm.naoFoiPossivelEnviar')));
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const bubbleShape = (mine, first) =>
    mine ? `rounded-[20px] rounded-br-[6px] ${first ? '' : 'rounded-tr-[6px]'}` : `rounded-[20px] rounded-bl-[6px] ${first ? '' : 'rounded-tl-[6px]'}`;
  const canSend = Boolean(inputText.trim()) && !sending;

  return (
    <motion.div
      ref={screenRef}
      style={reduce ? undefined : { x: screenX }}
      className="fixed inset-0 z-[85] bg-app flex flex-col sm:items-center shadow-[-24px_0_48px_rgba(0,0,0,0.6)]"
      role="dialog"
      aria-modal="true"
      aria-label={tr('social:dm.conversaCom', { friendName: friendName })}
      initial={reduce ? { opacity: 0 } : { x: '100%' }}
      animate={reduce ? { opacity: 1 } : { x: 0 }}
      exit={reduce ? { opacity: 0 } : { x: '100%' }}
      transition={{ type: 'spring', stiffness: 380, damping: 38 }}
    >
      <div className="relative w-full sm:max-w-lg flex-1 min-h-0 flex flex-col">
        {/* Cabeçalho: voltar, quem é, ••• */}
        <header className="shrink-0 flex items-center gap-2 px-2 pt-[calc(env(safe-area-inset-top,0px)+6px)] pb-2.5 border-b border-white/[0.06] bg-app/90 backdrop-blur-xl">
          <button type="button" onClick={onClose} aria-label={tr('social:dm.voltar')} className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-pro hover:bg-white/[0.06] cursor-pointer">
            <ChevronLeft className="w-6 h-6" strokeWidth={2.2} aria-hidden="true" />
          </button>
          <Avatar url={friend.avatar_url} name={friendName} size={38} />
          <div className="flex-1 min-w-0 ml-1">
            <p className="flex items-center gap-1.5 min-w-0">
              <span className="font-heading text-[16px] font-bold text-white truncate">{friendName}</span>
              {isVerified && <VerifiedBadge size={14} profile={friend} />}
              {isCeo && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-accent/60 text-white border border-accent-hover text-[9px] font-bold uppercase shrink-0">
                  <Crown className="w-2.5 h-2.5" aria-hidden="true" />
                  {tr('social:dm.ceo')}
                </span>
              )}
            </p>
            <p className="text-[12px] text-zinc-400 truncate">{friend.username ? `@${friend.username}` : tr('social:dm.amigoNoAbFitness')}</p>
          </div>
          {onModerate && (
            <div className="relative shrink-0">
              <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-label={tr('social:dm.maisOpcoes')} aria-expanded={menuOpen} className="w-11 h-11 rounded-full flex items-center justify-center text-zinc-300 hover:bg-white/[0.06] cursor-pointer">
                <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
              </button>
              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-1 top-12 z-10 w-56 origin-top-right rounded-2xl bg-surface-3 border border-white/[0.10] p-1.5 shadow-[0_20px_40px_rgba(0,0,0,0.6)]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onModerate(friend);
                      }}
                      className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-[14px] font-medium text-rose-300 hover:bg-white/[0.06] cursor-pointer"
                    >
                      <Flag className="w-4 h-4" aria-hidden="true" />
                      {tr('social:dm.denunciarOuBloquear')}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </header>

        {/* Conversa */}
        <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pt-3 pb-2" onClick={() => menuOpen && setMenuOpen(false)}>
          {loading ? (
            <div className="p-2">
              <SkeletonList rows={4} label={tr('social:dm.aCarregarMensagens')} />
            </div>
          ) : loadError && messages.length === 0 ? (
            <div role="alert" className="h-full flex flex-col items-center justify-center text-center p-6 gap-3">
              <p className="text-sm text-zinc-300">{loadError}</p>
              <button type="button" onClick={() => setReloadTick((n) => n + 1)} className="min-h-[44px] px-5 rounded-full bg-primary text-app text-xs font-semibold cursor-pointer">
                {tr('social:dm.tentarDeNovo')}
              </button>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 pb-6">
              <Avatar url={friend.avatar_url} name={friendName} size={76} />
              <p className="mt-4 font-heading text-[20px] font-bold text-white">{tr('social:dm.dizOlaA', { firstName })}</p>
              <p className="mt-1 text-[13px] text-zinc-400 max-w-xs">{tr('social:dm.combinaOProximoTreino')}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {QUICK_REPLIES.map((k) => tr(k)).map((phrase) => (
                  <motion.button
                    key={phrase}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    disabled={sending}
                    onClick={() => handleSend(phrase)}
                    className="min-h-[44px] px-4 rounded-full border border-pro/40 bg-pro/10 text-[13px] font-semibold text-white cursor-pointer disabled:opacity-40"
                  >
                    {phrase}
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            <ol aria-label={tr('social:dm.mensagens')} className="flex flex-col">
              {thread.map((item) => {
                if (item.type === 'day') {
                  return (
                    <li key={item.key} className="self-center my-3 px-3 py-1 rounded-full bg-white/[0.05] text-[11px] font-semibold text-zinc-400 first-letter:uppercase">
                      {item.label}
                    </li>
                  );
                }
                const { msg, mine, first, last } = item;
                const pending = String(msg.id).startsWith('temp_');
                const isNew = initialIds.current && !initialIds.current.has(String(msg.id));
                return (
                  <motion.li
                    key={item.key}
                    initial={isNew && !reduce ? { opacity: 0, y: 10, scale: 0.97 } : false}
                    animate={{ opacity: pending ? 0.65 : 1, y: 0, scale: 1 }}
                    transition={SPRING}
                    className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'} ${first ? 'mt-3' : 'mt-0.5'}`}
                  >
                    {!mine && (
                      <span className="w-7 shrink-0">{last && <Avatar url={friend.avatar_url} name={friendName} size={28} />}</span>
                    )}
                    <div className={`max-w-[76%] flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <p
                        className={`px-3.5 py-2 text-[15px] leading-snug whitespace-pre-wrap break-words ${bubbleShape(mine, first)} ${
                          mine ? 'bg-gradient-to-b from-pro-cta to-pro-strong text-white' : 'bg-surface-3 border border-white/[0.06] text-zinc-100'
                        }`}
                      >
                        {msg.content}
                      </p>
                      {last && (
                        <span className="mt-1 px-1 text-[10.5px] text-zinc-500 tabular-nums">
                          {pending ? tr('social:dm.aEnviar') : timeLabel(msg.created_at)}
                          {mine && msg.id === seenId && <span className="text-pro font-semibold"> {tr('social:dm.visto')}</span>}
                        </span>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </ol>
          )}
        </div>

        {sendError && (
          <p role="alert" className="mx-3 mb-1 px-3 py-2 rounded-xl text-[12px] text-rose-300 bg-rose-500/10">
            {sendError}
          </p>
        )}

        {/* Composer */}
        <div className="shrink-0 px-3 pt-2 pb-[calc(env(safe-area-inset-bottom,0px)+10px)] border-t border-white/[0.06] bg-app">
          <div className="flex items-end gap-2 rounded-[24px] bg-white/[0.06] border border-white/[0.08] focus-within:border-pro/50 pl-4 pr-1.5 py-1.5 transition-colors">
            <label htmlFor="dm-input" className="sr-only">{tr('social:dm.mensagemPara', { friendName })}</label>
            <textarea
              id="dm-input"
              ref={inputRef}
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={tr('social:dm.mensagem')}
              maxLength={1000}
              className="flex-1 min-h-[34px] py-1.5 bg-transparent resize-none text-base sm:text-[15px] leading-snug text-white placeholder:text-zinc-500 focus:outline-none"
            />
            <motion.button
              type="button"
              whileTap={canSend ? { scale: 0.9 } : undefined}
              onClick={() => handleSend()}
              disabled={!canSend}
              aria-label={tr('social:dm.enviarMensagem')}
              className={`w-[34px] h-[34px] shrink-0 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed ${
                canSend ? 'bg-gradient-to-b from-pro-cta to-pro-strong text-white' : 'bg-white/[0.08] text-zinc-500'
              }`}
            >
              <ArrowUp className="w-[18px] h-[18px]" strokeWidth={2.5} aria-hidden="true" />
            </motion.button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
