import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowLeft, Check, HandMetal, Lock, X } from 'lucide-react';
import { triggerHaptic } from '../../utils/audio';
import ProGainChart from './ProGainChart';
import { freeCard, proCard } from './proCopy';
import { getLocalFitnessProfile } from '../../services/fitnessProfileService';
import { tr } from '../../i18n/tr.js';

/**
 * Comparação lateral PRO vs. Grátis: dois cartões com scroll-snap horizontal (o PRO primeiro, o Grátis a espreitar).
 * O PRO brilha (safira, curva a subir); o Grátis fica apagado (cinzento, curva em platô, linhas espelhadas com cadeado).
 * O pointerdown não sobe até à cena, para o deslizar dos cartões não trocar de cena na apresentação.
 */
export default function PlanCompareCarousel() {
  const reduce = useReducedMotion();
  const scrollerRef = useRef(null);
  const cardRefs = useRef([]);
  const touched = useRef(false);
  const [active, setActive] = useState(0);
  // Texto pelo nível: o avançado lê deload e 1RM, os outros leem o resultado
  const [{ PRO_CARD, FREE_CARD }] = useState(() => {
    const profile = getLocalFitnessProfile();
    return { PRO_CARD: proCard(profile), FREE_CARD: freeCard(profile) };
  });
  const { scrollXProgress } = useScroll({ container: scrollerRef });
  const proScale = useTransform(scrollXProgress, [0, 1], reduce ? [1, 1] : [1, 0.95]);
  const proOpacity = useTransform(scrollXProgress, [0, 1], [1, 0.55]);
  const freeScale = useTransform(scrollXProgress, [0, 1], reduce ? [1, 1] : [0.95, 1]);
  const freeOpacity = useTransform(scrollXProgress, [0, 1], [0.6, 1]);

  // Isola o gesto horizontal do arrastar entre cenas (listener nativo: o motion da cena ouve o pointerdown nativo)
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    const stop = (e) => {
      touched.current = true;
      e.stopPropagation();
    };
    el.addEventListener('pointerdown', stop);
    return () => el.removeEventListener('pointerdown', stop);
  }, []);

  // Pista de deslizar: um empurrão curto para mostrar que há outro cartão (uma vez, se a pessoa ainda não tocou)
  useEffect(() => {
    if (reduce) return undefined;
    const el = scrollerRef.current;
    // Sem snap durante a pista, senão o navegador encaixa logo no cartão mais próximo
    const t1 = setTimeout(() => {
      if (touched.current || !el) return;
      el.style.scrollSnapType = 'none';
      el.scrollTo({ left: 56, behavior: 'smooth' });
    }, 1600);
    const t2 = setTimeout(() => {
      if (el && !touched.current) el.scrollTo({ left: 0, behavior: 'smooth' });
    }, 2150);
    const t3 = setTimeout(() => {
      if (el) el.style.scrollSnapType = '';
    }, 2700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      if (el) el.style.scrollSnapType = '';
    };
  }, [reduce]);

  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const next = el.scrollLeft > (el.scrollWidth - el.clientWidth) / 2 ? 1 : 0;
    if (next !== active) {
      triggerHaptic(6);
      setActive(next);
    }
  };

  const goTo = (i) => {
    touched.current = true;
    const el = scrollerRef.current;
    const card = cardRefs.current[i];
    if (!el || !card) return;
    el.scrollTo({ left: i === 0 ? 0 : el.scrollWidth - el.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <section aria-label={tr('pro:compare.compararProEGratis')}>
      <div
        ref={scrollerRef}
        onScroll={onScroll}
        className="-mx-6 px-6 flex gap-3 overflow-x-auto snap-x snap-mandatory overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {/* PRO */}
        <motion.article
          ref={(n) => (cardRefs.current[0] = n)}
          id="compare-pro"
          aria-label={tr('pro:compare.pro')}
          style={{ scale: proScale, opacity: proOpacity }}
          className="relative snap-center shrink-0 w-[86%] rounded-3xl border border-pro/70 bg-gradient-to-b from-pro/[0.16] via-surface-2/60 to-app p-4 shadow-[0_18px_50px_-20px_var(--color-pro-glow)] origin-center"
        >
          <header className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[18px] font-bold text-white">
              <HandMetal className="w-[18px] h-[18px] text-pro rotate-[14deg]" strokeWidth={2.25} aria-hidden="true" />
              {PRO_CARD.title}
            </span>
            <span className="rounded-full bg-gradient-to-r from-pro-cta to-pro-strong px-2 py-[3px] text-[10px] font-bold uppercase tracking-wider text-white">{tr('pro:compare.recomendado')}</span>
          </header>
          <p className="mt-0.5 text-[13px] font-medium text-pro">{PRO_CARD.tagline}</p>
          <div className="mt-2 -mx-1">
            <ProGainChart variant="pro" height={56} />
          </div>
          <ul className="mt-2 space-y-2">
            {PRO_CARD.rows.map((label) => (
              <li key={label} className="flex items-center gap-2.5 text-[13.5px] text-white">
                <span aria-hidden="true" className="shrink-0 w-[18px] h-[18px] rounded-full bg-pro inline-flex items-center justify-center">
                  <Check className="w-3 h-3 text-white" strokeWidth={3.5} />
                </span>
                {label}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-zinc-400">{PRO_CARD.footer}</p>
        </motion.article>

        {/* Grátis */}
        <motion.article
          ref={(n) => (cardRefs.current[1] = n)}
          id="compare-free"
          aria-label={tr('pro:compare.gratis')}
          style={{ scale: freeScale, opacity: freeOpacity }}
          className="relative snap-center shrink-0 w-[86%] rounded-3xl border border-white/[0.06] bg-white/[0.015] p-4 origin-center"
        >
          <header className="flex items-center justify-between gap-2">
            <span className="text-[18px] font-bold text-zinc-400">{FREE_CARD.title}</span>
            <span className="text-[11px] font-semibold text-zinc-500">0 €</span>
          </header>
          <p className="mt-0.5 text-[13px] font-medium text-zinc-500">{FREE_CARD.tagline}</p>
          <div className="mt-2 -mx-1">
            <ProGainChart variant="free" height={56} />
          </div>
          <ul className="mt-2 space-y-2">
            {FREE_CARD.rows.map((r) => (
              <li key={r.label} className="flex items-center gap-2.5 text-[13.5px] text-zinc-500">
                <span aria-hidden="true" className="shrink-0 w-[18px] h-[18px] rounded-full bg-white/[0.05] inline-flex items-center justify-center">
                  {r.kind === 'no' ? <X className="w-3 h-3 text-zinc-500" strokeWidth={3} /> : <Lock className="w-2.5 h-2.5 text-zinc-500" strokeWidth={2.5} />}
                </span>
                <span className="sr-only">{r.kind === 'no' ? tr('pro:compare.naoIncluido') : tr('pro:compare.limitado')}</span>
                {r.label}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between gap-2">
            <p className="text-[12px] text-zinc-600">{FREE_CARD.footer}</p>
            <button type="button" onClick={() => goTo(0)} className="shrink-0 min-h-[44px] -my-2 inline-flex items-center gap-1 text-[12px] font-semibold text-pro cursor-pointer">
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              {tr('pro:compare.verOPro')}
            </button>
          </div>
        </motion.article>
      </div>
    </section>
  );
}
