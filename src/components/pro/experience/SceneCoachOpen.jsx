import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { EASE } from './motionSpec';
import { tr } from '../../../i18n/tr.js';

/** Cena 1: o AB Coach abre a conversa com o nome e o objetivo reais. */
export default function SceneCoachOpen({ copy }) {
  const reduce = useReducedMotion();
  const words = copy.title.split(' ');
  const wordDelay = Math.min(0.06, 1.2 / Math.max(1, words.length));
  return (
    <div className="flex flex-col">
      <div className="relative -mx-6 aspect-[4/3] max-h-[38vh] overflow-hidden">
        <img src="/coach/ab-coach-hello.jpg" alt={tr('pro:sceneCoach.abCoach')} width={800} height={600} decoding="async" className="absolute inset-0 w-full h-full object-cover object-[50%_30%]" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-app to-transparent" />
      </div>
      <p className="mt-2 text-micro uppercase tracking-wider text-zinc-400">{tr('pro:sceneCoach.abFitnessPro')}</p>
      <h1 className="mt-2 font-heading text-[30px] leading-[1.12] font-bold tracking-[-0.025em] text-white">
        {reduce
          ? copy.title
          : words.map((w, i) => (
              <motion.span
                key={`${w}-${i}`}
                className="inline-block mr-[0.24em]"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.15 + i * wordDelay, ease: EASE }}
              >
                {w}
              </motion.span>
            ))}
      </h1>
      <motion.p
        className="mt-4 text-body text-zinc-300"
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: reduce ? 0 : 0.3 + words.length * wordDelay, ease: EASE }}
      >
        {copy.subtitle}
      </motion.p>
      <p className="mt-3 text-[13px] font-semibold text-zinc-400">{tr('pro:sceneCoach.abCoach')}</p>
    </div>
  );
}
