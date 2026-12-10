import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useOverlay } from '../../hooks/useOverlay';
import { useScreenDialog } from '../../hooks/useScreenDialog';
import { ArrowUp, ChevronLeft, ExternalLink, Video, X } from 'lucide-react';
import { listTrainerMessages, sendTrainerMessage, markTrainerMessagesRead } from '../../services/trainerProService';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { Avatar } from '../social/ui';
import { SkeletonList } from '../ui/Skeleton';
import { buildThread, lastSeenMineId, timeLabel } from '../../utils/chatThread';
import { triggerHaptic } from '../../utils/audio';
import { sanitizeVideoUrl } from './trainerPeriodization';
import {
  firstUnreadId,
  isPending,
  mergeServerMessages,
  optimisticMessage,
  prepareOutgoing,
  quickReplyKeys,
  upsertMessage,
  videoHost,
} from './trainerChat';
import { tr } from '../../i18n/tr.js';
import { friendlyError } from '../ui/friendlyError';

const SYNC_MS = 12000;
const MAX_INPUT_PX = 120;
const NEAR_BOTTOM_PX = 120;

const bubbleShape = (mine, first) =>
  mine ? `rounded-[20px] rounded-br-[6px] ${first ? '' : 'rounded-tr-[6px]'}` : `rounded-[20px] rounded-bl-[6px] ${first ? '' : 'rounded-tl-[6px]'}`;

/**
 * Conversa entre PT e atleta em ecrã inteiro, com os textos do papel de quem a abre: mensagens agrupadas por dia
 * e por remetente, "Mensagens novas" no ponto onde se parou, "Visto" na última lida, envio imediato com
 * "A enviar..." e link de vídeo opcional. Chega em tempo real quando a tabela está no Realtime e sincroniza
 * a cada 12 s enquanto a app está à vista.
 */
export default function TrainerChatSheet({ trainerId, athleteId, currentUserId, peerName, peerAvatarUrl, onClose, onRead }) {
  useOverlay(onClose);
  const dialogRef = useScreenDialog(onClose);
  const isTrainer = currentUserId === trainerId;
  const name = peerName || tr('trainer:chat.canalDireto');
  const firstName = (peerName || '').trim().split(/\s+/)[0] || name;

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [text, setText] = useState('');
  const [videoOpen, setVideoOpen] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [videoError, setVideoError] = useState('');
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);
  const [unreadAnchor, setUnreadAnchor] = useState(null);
  const [announce, setAnnounce] = useState('');

  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const sendingRef = useRef(false);
  const nearBottomRef = useRef(true);
  const loadedRef = useRef(false);
  const markedRef = useRef('');
  const onReadRef = useRef(onRead);
  useEffect(() => {
    onReadRef.current = onRead;
  }, [onRead]);

  const thread = useMemo(() => buildThread(messages, currentUserId), [messages, currentUserId]);
  const seenId = useMemo(() => lastSeenMineId(messages, currentUserId), [messages, currentUserId]);

  // Carregar, sincronizar enquanto a app está à vista e ouvir o Realtime
  useEffect(() => {
    if (!trainerId || !athleteId) return undefined;
    let alive = true;
    loadedRef.current = false;
    queueMicrotask(() => {
      if (alive) {
        setLoading(true);
        setLoadError('');
      }
    });

    const sync = async () => {
      const { data, error } = await listTrainerMessages(trainerId, athleteId, 80);
      if (!alive) return;
      if (error) {
        if (!loadedRef.current) {
          setLoadError(friendlyError(error, tr('trainer:chat.naoFoiPossivelCarregar')));
          setLoading(false);
        }
        return;
      }
      if (!loadedRef.current) {
        loadedRef.current = true;
        setUnreadAnchor(firstUnreadId(data, currentUserId));
        setMessages(data || []);
        setLoading(false);
        return;
      }
      setMessages((prev) => mergeServerMessages(prev, data));
    };

    sync();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') sync();
    }, SYNC_MS);
    const onVisible = () => document.visibilityState === 'visible' && loadedRef.current && sync();
    document.addEventListener('visibilitychange', onVisible);

    let channel = null;
    if (isSupabaseConfigured() && supabase) {
      try {
        channel = supabase
          .channel(`trainer-chat:${trainerId}:${athleteId}`)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'trainer_messages', filter: `athlete_id=eq.${athleteId}` }, (payload) => {
            const msg = payload?.new;
            if (!alive || !loadedRef.current || !msg?.id || msg.trainer_id !== trainerId) return;
            setMessages((prev) => upsertMessage(prev, msg));
          })
          .subscribe();
      } catch {
        channel = null; // sem Realtime fica a sincronização periódica
      }
    }

    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      if (channel && supabase) {
        try {
          supabase.removeChannel(channel);
        } catch {
          /* canal já fechado */
        }
      }
    };
  }, [trainerId, athleteId, currentUserId, reloadTick]);

  // Marca como lidas as mensagens do outro que estão no ecrã, uma vez por conjunto
  useEffect(() => {
    if (!currentUserId || loading) return;
    const unread = messages.filter((m) => m.sender_id !== currentUserId && !m.read_at && !isPending(m)).map((m) => m.id);
    const key = unread.join(',');
    if (!key || key === markedRef.current) return;
    markedRef.current = key;
    markTrainerMessagesRead({ trainerId, athleteId, readerId: currentUserId }).then(({ error }) => {
      if (error) {
        markedRef.current = '';
        return;
      }
      onReadRef.current?.();
    });
  }, [messages, loading, currentUserId, trainerId, athleteId]);

  // Avisa o VoiceOver e dá um toque quando chega uma mensagem nova do outro
  const lastId = messages.length ? messages[messages.length - 1].id : null;
  const prevLastRef = useRef(null);
  useEffect(() => {
    const last = messages[messages.length - 1];
    const prev = prevLastRef.current;
    prevLastRef.current = lastId;
    if (!loadedRef.current || !prev || !last || last.id === prev || last.sender_id === currentUserId) return;
    triggerHaptic(6);
    setAnnounce(tr('trainer:chat.novaMensagemDe', { name: firstName, body: last.body }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId]);

  // Desce ao fundo ao abrir, ao enviar e quando chega uma mensagem e se está perto do fim
  const prevCountRef = useRef(0);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const count = messages.length;
    const grew = count > prevCountRef.current;
    const opening = prevCountRef.current === 0;
    prevCountRef.current = count;
    if (!el || loading || !grew) return;
    const mine = messages[count - 1]?.sender_id === currentUserId;
    if (!opening && !mine && !nearBottomRef.current) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: el.scrollHeight, behavior: opening || reduce ? 'auto' : 'smooth' });
  }, [messages, loading, currentUserId]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  };

  // Caixa de texto que cresce até ~5 linhas
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_INPUT_PX)}px`;
  }, [text]);

  // Quando a zona de escrita cresce (texto, link de vídeo ou erro), a última mensagem continua à vista
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && nearBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [text, videoOpen, videoError, sendError]);

  const handleSend = async () => {
    if (sendingRef.current) return;
    const out = prepareOutgoing(text, videoUrl, tr('trainer:chat.videoDaTecnica'));
    if (out.error === 'video') {
      setVideoOpen(true);
      setVideoError(tr('trainer:chat.usaUmLinkDe'));
      videoRef.current?.focus();
      return;
    }
    if (out.error) return;

    sendingRef.current = true;
    setSending(true);
    setSendError('');
    setVideoError('');
    triggerHaptic(10);
    const draft = { text, videoUrl, videoOpen };
    const temp = optimisticMessage({ trainerId, athleteId, senderId: currentUserId, body: out.body, videoUrl: out.videoUrl });
    setMessages((prev) => [...prev, temp]);
    setText('');
    setVideoUrl('');
    setVideoOpen(false);

    const { data, error } = await sendTrainerMessage({ trainerId, athleteId, senderId: currentUserId, body: out.body, videoUrl: out.videoUrl });
    sendingRef.current = false;
    setSending(false);
    if (error || !data) {
      setMessages((prev) => prev.filter((m) => m.id !== temp.id));
      setText(draft.text);
      setVideoUrl(draft.videoUrl);
      setVideoOpen(draft.videoOpen || Boolean(draft.videoUrl));
      setSendError(error ? friendlyError(error, tr('trainer:chat.naoFoiPossivelEnviar')) : tr('trainer:chat.naoFoiPossivelEnviar'));
      return;
    }
    setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev.filter((m) => m.id !== temp.id) : prev.map((m) => (m.id === temp.id ? data : m))));
    inputRef.current?.focus();
  };

  const fillQuickReply = (phrase) => {
    setText(phrase);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(phrase.length, phrase.length);
    });
  };

  const canSend = Boolean(text.trim() || videoUrl.trim()) && !sending;
  const videoAttached = Boolean(videoUrl.trim() && prepareOutgoing('-', videoUrl, '').videoUrl);

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[105] bg-app flex flex-col items-center outline-none"
      role="dialog"
      aria-modal="true"
      aria-label={tr('trainer:chat.conversaDiretaCom', { value: name })}
    >
      <div className="w-full sm:max-w-2xl flex-1 min-h-0 flex flex-col">
        <header className="shrink-0 flex items-center gap-2 px-2 pt-[calc(env(safe-area-inset-top,0px)+6px)] pb-2.5 border-b border-white/[0.06] bg-app/90 backdrop-blur-xl">
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('trainer:chat.voltar')}
            className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" strokeWidth={2.2} aria-hidden="true" />
          </button>
          <Avatar url={peerAvatarUrl} name={name} size={38} />
          <div className="flex-1 min-w-0 ml-1">
            <h2 className="font-heading text-[16px] font-bold text-white truncate">{name}</h2>
            <p className="text-[12px] text-zinc-400 truncate">{isTrainer ? tr('trainer:chat.papelAtleta') : tr('trainer:chat.papelTreinador')}</p>
          </div>
        </header>

        <div ref={scrollRef} onScroll={onScroll} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pt-3 pb-2">
          {loading ? (
            <div className="p-2">
              <SkeletonList rows={4} label={tr('trainer:chat.canalDireto')} />
            </div>
          ) : loadError ? (
            <div role="alert" className="h-full flex flex-col items-center justify-center text-center p-6 gap-3">
              <p className="text-[14px] text-zinc-300">{loadError}</p>
              <button
                type="button"
                onClick={() => setReloadTick((n) => n + 1)}
                className="min-h-[44px] px-5 rounded-full bg-primary text-app text-[14px] font-semibold cursor-pointer"
              >
                {tr('trainer:chat.tentarDeNovo')}
              </button>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 pb-6">
              <Avatar url={peerAvatarUrl} name={name} size={64} />
              <p className="mt-4 font-heading text-[19px] font-bold text-white text-balance">{tr('trainer:chat.comecaAConversa', { name: firstName })}</p>
              <p className="mt-1 text-[14px] text-zinc-400 max-w-xs text-pretty">{isTrainer ? tr('trainer:chat.vazioTreinador') : tr('trainer:chat.vazioAtleta')}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {quickReplyKeys(isTrainer).map((key) => {
                  const phrase = tr(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => fillQuickReply(phrase)}
                      className="min-h-[44px] px-4 rounded-full border border-white/[0.12] bg-white/[0.04] text-[14px] font-medium text-white hover:bg-white/[0.08] cursor-pointer"
                    >
                      {phrase}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <ol aria-label={tr('trainer:chat.canalDireto')} className="flex flex-col">
              {thread.map((item) => {
                if (item.type === 'day') {
                  return (
                    <li key={item.key} className="self-center my-3 px-3 py-1 rounded-full bg-white/[0.05] text-[12px] font-semibold text-zinc-400 first-letter:uppercase">
                      {item.label}
                    </li>
                  );
                }
                const { msg, mine, first, last } = item;
                const pending = isPending(msg);
                const safeVideo = sanitizeVideoUrl(msg.video_url);
                return (
                  <React.Fragment key={item.key}>
                    {msg.id === unreadAnchor && (
                      <li className="flex items-center gap-3 my-3 text-[12px] font-semibold text-zinc-300">
                        <span className="h-px flex-1 bg-white/[0.10]" aria-hidden="true" />
                        {tr('trainer:chat.novasMensagens')}
                        <span className="h-px flex-1 bg-white/[0.10]" aria-hidden="true" />
                      </li>
                    )}
                    <li className={`flex ${mine ? 'justify-end' : 'justify-start'} ${first ? 'mt-3' : 'mt-0.5'}`}>
                      <div className={`max-w-[80%] sm:max-w-[30rem] flex flex-col ${mine ? 'items-end' : 'items-start'} ${pending ? 'opacity-65' : ''}`}>
                        <div
                          className={`px-3.5 py-2 text-[15px] leading-snug break-words ${bubbleShape(mine, first)} ${
                            mine ? 'bg-gradient-to-b from-pro-cta to-pro-strong text-white' : 'bg-surface-3 border border-white/[0.06] text-zinc-100'
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{msg.body}</p>
                          {safeVideo && (
                            <a
                              href={safeVideo}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`mt-2 -mx-1 mb-0.5 flex items-center gap-2.5 min-h-[44px] px-3 rounded-[14px] cursor-pointer ${mine ? 'bg-black/20' : 'bg-white/[0.06]'}`}
                            >
                              <Video className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span className="min-w-0 flex-1">
                                <span className="block text-[14px] font-semibold">{tr('trainer:chat.videoTecnico')}</span>
                                {videoHost(safeVideo) && <span className="block text-[12px] opacity-75 truncate">{videoHost(safeVideo)}</span>}
                              </span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                        {last && (
                          <span className="mt-1 px-1 text-[11px] text-zinc-400 tabular-nums">
                            {pending ? tr('trainer:chat.aEnviar') : timeLabel(msg.created_at)}
                            {mine && msg.id === seenId && <span className="font-semibold text-zinc-200"> {tr('trainer:chat.visto')}</span>}
                          </span>
                        )}
                      </div>
                    </li>
                  </React.Fragment>
                );
              })}
            </ol>
          )}
        </div>

        <p className="sr-only" aria-live="polite">{announce}</p>

        {sendError && (
          <p role="alert" className="mx-3 mb-1 px-3 py-2 rounded-xl text-[13px] text-rose-300 bg-rose-500/10">
            {sendError}
          </p>
        )}

        <div className="shrink-0 px-3 pt-2 pb-[calc(env(safe-area-inset-bottom,0px)+10px)] border-t border-white/[0.06] bg-app space-y-2">
          {videoOpen && (
            <div>
              <div className="flex items-center gap-2">
                <input
                  ref={videoRef}
                  type="url"
                  inputMode="url"
                  autoCapitalize="off"
                  autoCorrect="off"
                  value={videoUrl}
                  onChange={(e) => {
                    setVideoUrl(e.target.value);
                    if (videoError) setVideoError('');
                  }}
                  placeholder={tr('trainer:chat.linkDeVideoHttps')}
                  aria-label={tr('trainer:chat.linkDeVideoHttps')}
                  aria-invalid={Boolean(videoError)}
                  aria-describedby={videoError ? 'trainer-chat-video-error' : undefined}
                  maxLength={500}
                  className={`flex-1 min-h-[44px] px-3.5 rounded-2xl bg-white/[0.05] border text-base sm:text-[14px] text-white placeholder:text-zinc-500 focus:outline-none ${
                    videoError ? 'border-rose-400/60' : 'border-white/[0.10] focus:border-white/30'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => {
                    setVideoUrl('');
                    setVideoError('');
                    setVideoOpen(false);
                    inputRef.current?.focus();
                  }}
                  aria-label={tr('trainer:chat.removerVideo')}
                  className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-zinc-300 hover:bg-white/[0.06] cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              {videoError && (
                <p id="trainer-chat-video-error" className="mt-1 px-1 text-[13px] text-rose-300">
                  {videoError}
                </p>
              )}
            </div>
          )}

          <div className="flex items-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                const next = !videoOpen;
                setVideoOpen(next);
                if (next) requestAnimationFrame(() => videoRef.current?.focus());
              }}
              aria-label={videoAttached ? tr('trainer:chat.videoAnexado') : tr('trainer:chat.anexarLinkDeVideo')}
              aria-pressed={videoOpen}
              className={`w-11 h-11 shrink-0 rounded-full flex items-center justify-center cursor-pointer hover:bg-white/[0.06] ${videoOpen || videoAttached ? 'text-white bg-white/[0.08]' : 'text-zinc-400'}`}
            >
              <Video className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex-1 flex items-end gap-1 rounded-[24px] bg-white/[0.06] border border-white/[0.08] focus-within:border-white/30 pl-4 pr-0.5 py-0.5 transition-colors">
              <textarea
                ref={inputRef}
                rows={1}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (sendError) setSendError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={tr('trainer:chat.escreveUmaMensagem')}
                aria-label={tr('trainer:chat.mensagemPara', { name })}
                maxLength={2000}
                className="flex-1 min-h-[44px] py-[11px] bg-transparent resize-none text-base sm:text-[15px] leading-snug text-white placeholder:text-zinc-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSend}
                disabled={!canSend}
                aria-label={tr('trainer:chat.enviarMensagem')}
                className={`w-11 h-11 shrink-0 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed ${
                  canSend ? 'bg-primary text-app' : 'bg-white/[0.08] text-zinc-500'
                }`}
              >
                <ArrowUp className="w-5 h-5" strokeWidth={2.5} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
