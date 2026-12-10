import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ModalBackdrop, ModalPanel } from './ui/Modal';
import { Trophy, Share2, Check } from 'lucide-react';
import { sound, triggerHaptic } from '../utils/audio';
import { ICON_MAP } from './BadgesView';
import { buildBadgeResultCard, shareBadgeResultCard } from '../utils/badgeResultCard';
import { tr } from '../i18n/tr.js';

const EASE_OUT = [0.23, 1, 0.32, 1];
const TIER_LABEL = { gold: tr('workout:badge.medalhaDeOuro'), silver: tr('workout:badge.medalhaDePrata'), bronze: tr('workout:badge.medalhaDeBronze') };

const CATEGORY_NARRATIVE = {
  running: tr('workout:badge.cadaQuilometroFicaRegistado'),
  gym: tr('workout:badge.sobrecargaProgressivaNaoE'),
  consistency: tr('workout:badge.aConsistenciaEO')
};

/**
 * Celebração de desbloqueio de medalha no padrão Apple Studio OLED:
 * anel SVG animado de precisão, medalhão monocromático e feedback multimodal sincronizado.
 */
export default function BadgeCelebrationModal({ badge, onClose }) {
  const reduce = useReducedMotion();
  const [isSharing, setIsSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const IconComponent = ICON_MAP[badge?.icon] || Trophy;
  const tierLabel = TIER_LABEL[badge?.tier] || tr('system:share.newBadge');
  const narrative = CATEGORY_NARRATIVE[badge?.category] || tr('workout:badge.maisUmaProvaDo');

  useEffect(() => {
    const syncTimer = setTimeout(() => {
      sound.playVictory();
      triggerHaptic([18, 50, 24]);
    }, reduce ? 0 : 220);
    return () => clearTimeout(syncTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleShare = async () => {
    triggerHaptic(10);
    setIsSharing(true);
    try {
      const blob = await buildBadgeResultCard(badge);
      await shareBadgeResultCard(blob, badge);
    } catch {
      const textToShare = tr('system:share.badgeText', { a: badge?.title, b: badge?.desc || '' });
      if (navigator.share) {
        try { await navigator.share({ title: tr('workout:badge.abFitness', { value: badge?.title }), text: textToShare }); } catch {}
      } else {
        try {
          await navigator.clipboard.writeText(textToShare);
          triggerHaptic(15);
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        } catch {}
      }
    } finally {
      setIsSharing(false);
    }
  };

  if (!badge) return null;

  return (
    <ModalBackdrop className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-md px-4 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
      <ModalPanel
        onClose={onClose}
        ariaLabel={badge.title || tr('workout:badge.conquistaDesbloqueada')}
        className="relative w-full max-w-sm bg-gradient-to-b from-[#0E131D] via-[#07090E] to-[#050608] rounded-t-3xl sm:rounded-3xl overflow-y-auto max-h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-32px)] border border-white/[0.10] border-t-white/[0.18] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.95)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Brilho especular monocromático no topo */}
        <motion.div
          aria-hidden
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduce ? 0 : 0.45, ease: EASE_OUT }}
          className="absolute inset-x-0 top-0 h-56 pointer-events-none"
          style={{ background: 'radial-gradient(ellipse 75% 50% at 50% 0%, rgba(255,255,255,0.10), transparent 70%)' }}
        />

        {/* Medalhão com anel vetorial animado */}
        <div className="relative pt-9 pb-5 px-6 flex flex-col items-center text-center">
          <div className="relative w-28 h-28 flex items-center justify-center">
            <svg viewBox="0 0 112 112" className="absolute inset-0" aria-hidden>
              <circle
                cx="56"
                cy="56"
                r="50"
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="2.5"
              />
              <motion.circle
                cx="56"
                cy="56"
                r="50"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeLinecap="round"
                transform="rotate(-90 56 56)"
                initial={reduce ? false : { pathLength: 0, opacity: 0.4 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: reduce ? 0 : 0.6, ease: EASE_OUT }}
              />
            </svg>

            <motion.div
              initial={reduce ? false : { scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={reduce ? { duration: 0.16 } : { type: 'spring', duration: 0.5, bounce: 0.12 }}
              className="relative w-20 h-20 rounded-full bg-white/[0.04] border border-white/[0.14] flex items-center justify-center"
            >
              <IconComponent className="w-10 h-10 text-white" strokeWidth={1.6} aria-hidden="true" />
            </motion.div>
          </div>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduce ? 0 : 0.16, duration: reduce ? 0 : 0.36, ease: EASE_OUT }}
            className="mt-5 space-y-1.5"
          >
            <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
              {tr('workout:badge.desbloqueada', { tierLabel })}
            </span>
            <h2 className="font-heading text-[24px] font-bold text-white tracking-[-0.025em] leading-tight">
              {badge.title}
            </h2>
            {badge.desc && (
              <p className="text-[13px] text-zinc-400 leading-relaxed max-w-[280px] mx-auto">
                {badge.desc}
              </p>
            )}
          </motion.div>
        </div>

        {/* Narrativa em linha aberta sem caixa */}
        <motion.div
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: reduce ? 0 : 0.26, duration: reduce ? 0 : 0.32, ease: EASE_OUT }}
          className="mx-6 py-3.5 border-y border-white/[0.07] text-center"
        >
          <p className="text-[13px] text-zinc-300 leading-relaxed">
            {narrative}
          </p>
        </motion.div>

        {/* Ações */}
        <motion.div
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: reduce ? 0 : 0.32, duration: reduce ? 0 : 0.28, ease: EASE_OUT }}
          className="p-6 pt-5 space-y-2.5"
        >
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[52px] rounded-full bg-primary text-app hover:bg-primary-hover glass-btn-primary font-semibold text-[15px] flex items-center justify-center cursor-pointer select-none"
          >
            {tr('workout:badge.continuar')}
          </button>

          <button
            type="button"
            onClick={handleShare}
            disabled={isSharing}
            className="w-full min-h-[48px] rounded-full glass-btn text-white font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 select-none"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400 stroke-[2.25]" aria-hidden="true" />
                <span className="text-emerald-400">{tr('workout:badge.resumoCopiado')}</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                <span>{isSharing ? tr('workout:badge.aGerarCartao') : tr('workout:badge.partilhar')}</span>
              </>
            )}
          </button>
        </motion.div>
      </ModalPanel>
    </ModalBackdrop>
  );
}
