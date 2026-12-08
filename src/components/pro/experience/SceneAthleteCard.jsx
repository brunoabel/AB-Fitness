import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import AthleteCard from '../../social/AthleteCard';
import { EASE } from './motionSpec';
import { tr } from '../../../i18n/tr.js';

/** Cena 3: o cartão real do atleta com o brilho metálico e o Selo PRO (o momento "uau"). */
export default function SceneAthleteCard({ cardProfile, metrics, isPro }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex flex-col">
      <p className="text-micro uppercase tracking-wider text-zinc-400">{tr('pro:sceneCard.estatuto')}</p>
      <h1 className="mt-2 font-heading text-title-xl font-bold tracking-tight text-white">{tr('pro:sceneCard.oSeloQueO')}</h1>
      <p className="mt-3 text-body text-zinc-300">{tr('pro:sceneCard.seloProNoTeu')}</p>
      <motion.div
        className="mt-8"
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, ease: EASE }}
      >
        <AthleteCard profile={cardProfile} stats={{}} metrics={metrics} showcase presentation sheen="sweep" />
      </motion.div>
      {!isPro && <p className="mt-3 text-center text-[12px] text-zinc-500">{tr('pro:sceneCard.preVisualizacaoDoTeu')}</p>}
    </div>
  );
}
