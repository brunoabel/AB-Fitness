import React, { useEffect, useRef, useState } from 'react';
import { useOverlay } from '../../hooks/useOverlay';
import { useScreenDialog } from '../../hooks/useScreenDialog';
import { X, Send, Video, ExternalLink, Loader2, MessageSquare } from 'lucide-react';
import {
  listTrainerMessages,
  sendTrainerMessage,
  markTrainerMessagesRead,
} from '../../services/trainerProService';
import { sanitizeVideoUrl } from './trainerPeriodization';
import { tr } from '../../i18n/tr.js';
import { friendlyError } from '../ui/friendlyError';

const formatMsgTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${min}`;
};

/**
 * Conversa direta entre PT e atleta, com os textos do papel de quem a abre.
 * Suporta link opcional de vídeo sanitizado e marcação automática de leitura.
 */
export default function TrainerChatSheet({
  trainerId,
  athleteId,
  currentUserId,
  peerName,
  onClose,
  onRead,
}) {
  useOverlay(onClose);
  const dialogRef = useScreenDialog(onClose);
  const isTrainer = currentUserId === trainerId;
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState('');
  const [showVideoInput, setShowVideoInput] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState(null);

  const listEndRef = useRef(null);
  const prevCountRef = useRef(0);
  const onReadRef = useRef(onRead);

  useEffect(() => {
    onReadRef.current = onRead;
  }, [onRead]);

  useEffect(() => {
    if (!trainerId || !athleteId) return undefined;
    let alive = true;

    const syncMessages = async () => {
      const { data, error } = await listTrainerMessages(trainerId, athleteId, 80);
      if (!alive) return;
      if (error) {
        setErrorMsg(friendlyError(error));
        setLoading(false);
        return;
      }
      const rows = data || [];
      setMessages(rows);
      setLoading(false);

      const hasUnreadFromPeer = rows.some(
        (m) => m.sender_id !== currentUserId && !m.read_at,
      );
      if (hasUnreadFromPeer && currentUserId) {
        await markTrainerMessagesRead({
          trainerId,
          athleteId,
          readerId: currentUserId,
        });
        if (alive) {
          onReadRef.current?.();
        }
      }
    };

    syncMessages();
    const timer = setInterval(syncMessages, 12000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [trainerId, athleteId, currentUserId]);

  useEffect(() => {
    if (messages.length > prevCountRef.current) {
      listEndRef.current?.scrollIntoView({ behavior: prevCountRef.current === 0 ? 'auto' : 'smooth' });
    }
    prevCountRef.current = messages.length;
  }, [messages.length]);

  const handleSend = async (e) => {
    e?.preventDefault();
    if (sending) return;
    const trimmed = text.trim();
    if (!trimmed) return;

    const rawVideo = videoUrl.trim();
    const safeVideo = rawVideo ? sanitizeVideoUrl(rawVideo) : null;
    if (rawVideo && !safeVideo) {
      setErrorMsg(tr('trainer:chat.usaUmLinkDe'));
      return;
    }

    setSending(true);
    setErrorMsg(null);
    const { data, error } = await sendTrainerMessage({
      trainerId,
      athleteId,
      senderId: currentUserId,
      body: trimmed,
      videoUrl: safeVideo,
    });
    setSending(false);

    if (error) {
      setErrorMsg(friendlyError(error));
      return;
    }

    if (data) {
      setMessages((prev) => [...prev, data]);
    }
    setText('');
    setVideoUrl('');
    setShowVideoInput(false);
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[105] bg-app flex flex-col outline-none"
      role="dialog"
      aria-modal="true"
      aria-label={tr('trainer:chat.conversaDiretaCom', { value: peerName || tr('trainer:chat.canalDireto') })}
    >
      <header className="sticky top-0 z-10 backdrop-blur-2xl bg-black/80 border-b border-white/[0.08] px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-zinc-300 truncate">
            {isTrainer ? tr('trainer:chat.papelAtleta') : tr('trainer:chat.papelTreinador')}
          </p>
          <h2 className="text-[17px] font-bold tracking-tight text-white truncate">
            {peerName || tr('trainer:chat.canalDireto')}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={tr('trainer:chat.fecharConversa')}
          className="glass-btn w-11 h-11 rounded-full flex items-center justify-center shrink-0 text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-zinc-400 text-[13px]">
            <Loader2 className="w-5 h-5 animate-spin text-white" />
            <span>{tr('trainer:chat.aCarregarConversa')}</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="py-16 px-6 text-center max-w-md mx-auto">
            <div className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/[0.08] flex items-center justify-center mx-auto mb-3">
              <MessageSquare className="w-4 h-4 text-zinc-300" />
            </div>
            <p className="text-[14px] font-semibold text-white">{tr('trainer:chat.semMensagensAinda')}</p>
            <p className="text-[12px] text-zinc-400 mt-1">
              {isTrainer ? tr('trainer:chat.vazioTreinador') : tr('trainer:chat.vazioAtleta')}
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.sender_id === currentUserId;
            const safeVideo = sanitizeVideoUrl(msg.video_url);
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-[14px] leading-relaxed break-words ${
                    isOwn
                      ? 'bg-gradient-to-b from-pro-cta to-pro-strong text-white rounded-br-sm'
                      : 'bg-white/[0.06] border border-white/[0.08] text-white rounded-bl-sm'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.body}</p>
                  {safeVideo && (
                    <a
                      href={safeVideo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`mt-2 inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl text-[13px] font-semibold transition-opacity hover:opacity-80 ${
                        isOwn
                          ? 'bg-black/20 text-white'
                          : 'bg-white/[0.08] border border-white/[0.12] text-white'
                      }`}
                    >
                      <Video className="w-3.5 h-3.5 shrink-0" />
                      <span>{tr('trainer:chat.videoTecnico')}</span>
                      <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
                    </a>
                  )}
                </div>
                <span className="mt-1 px-1 text-[11px] text-zinc-400 tabular-nums">
                  {formatMsgTime(msg.created_at)}
                </span>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="border-t border-white/[0.08] bg-black/90 backdrop-blur-2xl px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] space-y-2"
      >
        {errorMsg && (
          <p role="alert" className="text-[13px] text-rose-400 px-1">{errorMsg}</p>
        )}

        {showVideoInput && (
          <div className="flex items-center gap-2">
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder={tr('trainer:chat.linkDeVideoHttps')}
              aria-label={tr('trainer:chat.linkDeVideoHttps')}
              maxLength={500}
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-white/[0.05] border border-white/[0.1] text-base sm:text-[13px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
            />
            {videoUrl && (
              <button
                type="button"
                onClick={() => setVideoUrl('')}
                className="glass-btn px-3 min-h-[44px] rounded-xl text-[12px] text-white cursor-pointer"
              >
                {tr('trainer:chat.limpar')}
              </button>
            )}
          </div>
        )}

        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => setShowVideoInput((v) => !v)}
            aria-label={tr('trainer:chat.anexarLinkDeVideo')}
            aria-pressed={showVideoInput}
            className={`glass-btn min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
              showVideoInput || videoUrl.trim() ? 'text-white border-white/40' : 'text-zinc-300'
            }`}
          >
            <Video className="w-4 h-4" />
          </button>

          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend(e);
              }
            }}
            placeholder={tr('trainer:chat.escreveUmaMensagem')}
            aria-label={tr('trainer:chat.escreveUmaMensagem')}
            maxLength={2000}
            className="flex-1 min-h-[44px] max-h-28 py-2.5 px-3.5 rounded-2xl bg-white/[0.05] border border-white/[0.1] text-base sm:text-[14px] text-white placeholder:text-zinc-500 resize-none focus:outline-none focus:border-white/30"
          />

          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label={tr('trainer:chat.enviarMensagem')}
            className="glass-btn-primary bg-primary text-app min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
