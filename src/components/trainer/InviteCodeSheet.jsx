import React, { useCallback, useEffect, useState } from 'react';
import { useOverlay } from '../../hooks/useOverlay';
import { motion, useReducedMotion } from 'motion/react';
import QRCode from 'qrcode';
import { X, Copy, Check, Share2, MessageCircle } from 'lucide-react';
import { getMyInviteCode } from '../../services/trainerService';
import { buildTrainerWhatsAppUrl } from './trainerAnalytics';
import { triggerHaptic } from '../../utils/audio';

import { publicOrigin } from '../../platform/native.js';
import TrainerPlanBar from './TrainerPlanBar';
import SectionError from './SectionError';
import { tr } from '../../i18n/tr.js';
const SPRING = { type: 'spring', stiffness: 420, damping: 40 };

/** Folha com o código de convite do trainer, QR Code presencial, WhatsApp direto e partilha nativa. */
export default function InviteCodeSheet({ trainerId, onClose }) {
  useOverlay(onClose);
  const reducedMotion = useReducedMotion();
  const [code, setCode] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedType, setCopiedType] = useState(null); // 'code' | 'link' | null

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const loadCode = useCallback(
    () =>
      getMyInviteCode(trainerId).then(({ data }) => {
        setCode(data);
        setLoadFailed(!data);
      }),
    [trainerId]
  );
  useEffect(() => {
    loadCode();
  }, [loadCode]);

  const link = code ? `${publicOrigin()}/?trainer=${code}` : '';
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!link) return undefined;
    let alive = true;
    QRCode.toDataURL(link, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' }
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [link]);

  const copy = async (text, type) => {
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic(10);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {}
  };

  const shareNative = async () => {
    if (!code || !canNativeShare) {
      copy(link, 'link');
      return;
    }
    try {
      triggerHaptic(10);
      await navigator.share({
        title: tr('trainer:invite.convitePersonalTrainerAb'),
        text: tr('trainer:invite.usaOMeuCodigo', { code }),
        url: link
      });
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center" role="dialog" aria-modal="true" aria-label={tr('trainer:invite.convidarAtleta')}>
      <motion.div
        className="absolute inset-0 bg-black/70"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0 : 0.18 }}
        onClick={onClose}
      />
      <motion.div
        className="relative w-full max-w-md max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] overflow-y-auto rounded-t-[28px] bg-surface border border-white/[0.08] border-b-0 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={reducedMotion ? { duration: 0 } : SPRING}
      >
        <span className="block mx-auto mt-2 w-9 h-1 rounded-full bg-white/15" aria-hidden />

        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="font-heading text-section font-semibold text-white">{tr('trainer:invite.convidarAtleta')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('trainer:invite.fechar')}
            className="w-11 h-11 -mr-1 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="px-5 pb-6 space-y-4">
          <p className="text-[13px] text-zinc-400">
            {tr('trainer:invite.partilhaEsteCodigoCom')}
          </p>

          <TrainerPlanBar invite />
          {loadFailed && <SectionError message={tr('trainer:invite.falhaCodigo')} onRetry={loadCode} />}

          <div className="py-5 border-y border-white/[0.06] text-center space-y-4">
            <div>
              <span className="block text-[13px] text-zinc-400 mb-1.5">
                {tr('trainer:invite.codigoDeVinculo')}
              </span>
              <span className="font-display text-[36px] font-bold tracking-[0.26em] text-white tabular-nums">
                {code || '......'}
              </span>
            </div>

            {qrDataUrl && (
              <div className="space-y-1.5">
                <div className="inline-block p-2.5 rounded-2xl bg-white">
                  <img
                    src={qrDataUrl}
                    alt={tr('trainer:invite.qrCodeDoConvite')}
                    className="w-36 h-36 rounded-md block"
                  />
                </div>
                <p className="text-[11px] text-zinc-400">
                  {tr('trainer:invite.oAlunoApontaA')}
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => copy(code, 'code')}
              disabled={!code}
              className="min-h-[48px] rounded-2xl bg-surface-2 border border-white/[0.08] text-white font-semibold text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {copiedType === 'code' ? <Check className="w-4 h-4 text-emerald-400" strokeWidth={2.5} /> : <Copy className="w-4 h-4" strokeWidth={1.75} />}
              {copiedType === 'code' ? tr('trainer:invite.codigoCopiado') : tr('trainer:invite.copiarCodigo')}
            </button>

            <button
              type="button"
              onClick={() => copy(link, 'link')}
              disabled={!code}
              className="min-h-[48px] rounded-2xl bg-surface-2 border border-white/[0.08] text-white font-semibold text-[13px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {copiedType === 'link' ? <Check className="w-4 h-4 text-emerald-400" strokeWidth={2.5} /> : <Copy className="w-4 h-4" strokeWidth={1.75} />}
              {copiedType === 'link' ? tr('trainer:invite.linkCopiado') : tr('trainer:invite.copiarLink')}
            </button>
          </div>

          <a
            href={code ? buildTrainerWhatsAppUrl(code, link) : '#'}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => {
              if (!code) {
                e.preventDefault();
                return;
              }
              triggerHaptic(10);
            }}
            aria-disabled={!code}
            className={`w-full min-h-[48px] rounded-2xl border border-emerald-400/35 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-semibold text-[13px] inline-flex items-center justify-center gap-2 transition-colors ${
              code ? 'cursor-pointer' : 'opacity-50 pointer-events-none'
            }`}
          >
            <MessageCircle className="w-4 h-4" strokeWidth={2} />
            {tr('trainer:invite.enviarConvitePorWhatsapp')}
          </a>

          {canNativeShare && (
            <button
              type="button"
              onClick={shareNative}
              disabled={!code}
              className="w-full min-h-[54px] rounded-full bg-primary glass-btn-primary text-app font-semibold text-body inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-4 h-4" strokeWidth={2} />
              {tr('trainer:invite.partilharConvite')}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
