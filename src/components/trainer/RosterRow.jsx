import React, { useRef } from 'react';
import { motion, useMotionValue, useTransform } from 'motion/react';
import { Loader2, MoreHorizontal } from 'lucide-react';
import { useRowSwipe } from '../../hooks/useGestures';
import { triggerHaptic } from '../../utils/audio';
import WeekStrip from './WeekStrip';
import { tr } from '../../i18n/tr.js';

const REASON_TONE = { danger: 'text-rose-400', warning: 'text-amber-300', muted: 'text-zinc-400', ok: 'text-zinc-400' };
const ACTION_PX = 76;

/**
 * Linha do atleta: quem é, o motivo e a semana. `actions` ({ id, icon, label, onSelect }) aparecem ao deslizar para a
 * esquerda e, com os mesmos nomes, no "•••" da linha, que serve quem não desliza e o VoiceOver.
 */
export default function RosterRow({ ath, priority, actions, selected, pending, swiped, onSwipedChange, onSelect, onOpenMenu }) {
  const rowRef = useRef(null);
  const x = useMotionValue(0);
  const visibility = useTransform(x, (v) => (v < 0 ? 'visible' : 'hidden'));
  const width = actions.length * ACTION_PX;
  useRowSwipe(rowRef, x, { width, open: swiped, onOpenChange: onSwipedChange });
  const initials = (ath.full_name || 'A').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <li ref={rowRef} className="relative overflow-hidden border-b border-white/[0.06]">
      <motion.div style={{ visibility }} inert={!swiped} className="absolute inset-y-0 right-0 flex">
        {actions.map(({ id, icon: Icon, label, onSelect: run }, idx) => (
          <button
            key={id}
            type="button"
            style={{ width: ACTION_PX }}
            onClick={() => {
              triggerHaptic(10);
              onSwipedChange(false);
              run();
            }}
            className={`flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold text-white cursor-pointer ${idx === 0 ? 'bg-accent' : 'bg-surface-3 border-l border-white/[0.06]'}`}
          >
            <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
            <span className="max-w-full truncate">{label}</span>
          </button>
        ))}
      </motion.div>

      <motion.div style={{ x }} className={`relative flex items-center pr-1 transition-colors ${selected ? 'bg-surface-2' : 'bg-app'}`}>
        <button
          type="button"
          onClick={() => (swiped ? onSwipedChange(false) : onSelect())}
          aria-current={selected ? 'true' : undefined}
          className="min-w-0 flex-1 min-h-[60px] py-2 pl-4 sm:pl-5 flex items-center gap-3 text-left cursor-pointer"
        >
          <span aria-hidden="true" className="w-10 h-10 rounded-full bg-white/[0.08] text-white flex items-center justify-center font-heading font-semibold text-[13px] shrink-0 overflow-hidden">
            {ath.avatar_url ? <img src={ath.avatar_url} alt="" className="w-full h-full object-cover" /> : initials}
          </span>
          <span className="block min-w-0 flex-1">
            <span className="block truncate text-body font-semibold text-white">{ath.full_name}</span>
            <span className={`block text-pretty text-[13px] leading-[18px] tabular-nums ${REASON_TONE[priority.tone] || REASON_TONE.muted}`}>{priority.reason}</span>
          </span>
          <WeekStrip daysTrainedThisWeek={ath.days_trained_this_week} size={6} dots />
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            onSwipedChange(false);
            onOpenMenu();
          }}
          disabled={pending}
          aria-busy={pending}
          aria-label={pending ? tr('trainer:roster.aPrepararTreino') : tr('trainer:roster.acoesPara', { name: ath.full_name })}
          className="w-11 h-11 rounded-full flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer shrink-0"
        >
          {pending ? <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} /> : <MoreHorizontal className="w-5 h-5" strokeWidth={1.75} />}
        </button>
      </motion.div>
    </li>
  );
}
