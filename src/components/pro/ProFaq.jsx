import React, { useId, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Plus } from 'lucide-react';
import { EASE, SPRING } from './experience/motionSpec';
import { tr } from '../../i18n/tr.js';

/** Objeções em acordeão (uma aberta de cada vez). `items`: [{ id, q, a }] de faqItems(). */
export default function ProFaq({ items }) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(null);
  const baseId = useId();
  if (!items?.length) return null;
  return (
    <section aria-label={tr('pro:faq.perguntasFrequentes')}>
      <h2 className="text-micro uppercase tracking-wider text-zinc-400">{tr('pro:faq.perguntasFrequentes')}</h2>
      <ul className="mt-2 divide-y divide-white/[0.06] border-y border-white/[0.06]">
        {items.map((item) => {
          const on = open === item.id;
          const panelId = `${baseId}-${item.id}`;
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-expanded={on}
                aria-controls={panelId}
                onClick={() => setOpen(on ? null : item.id)}
                className="w-full min-h-[48px] py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <span className="text-[14px] font-medium text-zinc-100">{item.q}</span>
                <motion.span aria-hidden="true" animate={{ rotate: on ? 45 : 0 }} transition={reduce ? { duration: 0 } : SPRING} className="shrink-0 text-zinc-400">
                  <Plus className="w-4 h-4" />
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {on && (
                  <motion.div
                    id={panelId}
                    key="panel"
                    initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    animate={reduce ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                    exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                    transition={{ duration: 0.28, ease: EASE }}
                    className="overflow-hidden"
                  >
                    <p className="pb-3 pr-7 text-[13px] text-zinc-400 leading-relaxed">{item.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
