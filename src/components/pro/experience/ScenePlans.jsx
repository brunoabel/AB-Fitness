import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { HandMetal } from 'lucide-react';
import ProPlanPicker from '../ProPlanPicker';
import ProFaq from '../ProFaq';
import PlanCompareCarousel from '../PlanCompareCarousel';
import { faqItems, plansHeadline } from '../proCopy';
import { getLocalFitnessProfile } from '../../../services/fitnessProfileService';
import { SPRING } from './motionSpec';
import { tr } from '../../../i18n/tr.js';

const STAGGER = 0.07;

/**
 * Cena 4, paywall de venda: promessa personalizada, comparação lateral PRO vs. Grátis (desliza), cartões de plano,
 * CTA safira e, por baixo, as objeções.
 * Safira (`pro`) é a cor do Selo PRO: liga a compra ao estatuto que o Clube vê.
 */
export default function ScenePlans({ offer, isPro, name = '', onClose, onActivated }) {
  const reduce = useReducedMotion();
  const head = plansHeadline({ trialDays: offer.trialDays, name });
  const store = offer.webCheckout ? 'web' : 'apple';
  const item = {
    hidden: reduce ? { opacity: 0 } : { opacity: 0, y: 14 },
    show: { opacity: 1, y: 0, transition: reduce ? { duration: 0.2 } : SPRING }
  };
  const container = { hidden: {}, show: { transition: { staggerChildren: STAGGER } } };

  if (isPro) {
    return (
      <div className="flex flex-col">
        <p className="text-micro uppercase tracking-wider text-zinc-400">{tr('pro:scenePlans.abFitnessPro')}</p>
        <h1 className="mt-2 font-heading text-title-xl font-bold tracking-tight text-white">{tr('pro:scenePlans.oTeuProEsta')}</h1>
        <div className="mt-6">
          <ProPlanPicker offer={offer} reason="pro_intro" onActivated={onActivated} />
        </div>
      </div>
    );
  }

  return (
    <motion.div className="relative flex flex-col pb-24" variants={container} initial="hidden" animate="show">
      {/* Aura safira atrás do topo (só gradiente, sem animação contínua) */}
      <div aria-hidden="true" className="pointer-events-none absolute -top-16 -inset-x-6 h-96 bg-[radial-gradient(60%_55%_at_50%_30%,var(--color-pro-glow)_0%,transparent_70%)] opacity-50" />

      <motion.p variants={item} className="relative text-[12px] font-bold uppercase tracking-wider text-pro">{head.eyebrow}</motion.p>

      <motion.h1 variants={item} className="relative mt-2 font-heading text-[30px] leading-[1.1] font-bold tracking-tight text-white">
        {head.title}
        <span className="block mt-1.5 text-[22px] leading-tight font-semibold text-pro">
          {head.belong}
          {/* Selo PRO a fechar a frase: entra com uma mola e assenta inclinado, como junto ao nome no Clube */}
          <motion.span
            aria-hidden="true"
            className="inline-block align-[-0.08em] ml-2"
            initial={reduce ? false : { scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 14 }}
            transition={reduce ? { duration: 0 } : { delay: 0.7, type: 'spring', stiffness: 300, damping: 14 }}
          >
            <HandMetal className="w-[1em] h-[1em]" strokeWidth={2.25} />
          </motion.span>
        </span>
      </motion.h1>

      <motion.div variants={item} className="relative mt-5">
        <PlanCompareCarousel />
      </motion.div>

      <motion.div variants={item} className="relative mt-6">
        <ProPlanPicker offer={offer} reason="pro_intro" floatingCta onActivated={onActivated} onContinueFree={onClose} />
      </motion.div>

      <motion.div variants={item} className="mt-10">
        <ProFaq items={faqItems({ trialDays: offer.trialDays, store, profile: getLocalFitnessProfile() })} />
      </motion.div>
    </motion.div>
  );
}
