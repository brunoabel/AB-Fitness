import React, { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Archive, ChevronRight, Copy, MoreHorizontal, Pencil } from 'lucide-react';
import { ActionSheet } from '../ui/Sheet';
import ConfirmSheet from '../ui/ConfirmSheet';
import AthleteFeedback from './AthleteFeedback';
import { formatBlockBadge } from './trainerPeriodization';
import { formatScheduledDays, getProgramExpiryStatus } from './trainerAnalytics';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';

/** Segmento "Treino": prescrições ativas e o que o atleta disse de cada sessão. */
export default function AthleteTrainingTab({ athleteId, programs, feedback, onEdit, onDuplicate, onArchive, onReply }) {
  const [menuFor, setMenuFor] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const active = programs.filter((p) => p.status === 'active');
  const archivedCount = programs.length - active.length;

  return (
    <div>
      <section className="py-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-heading text-section font-semibold text-white">{tr('trainer:workspace.treinosPrescritos')}</h3>
          {archivedCount > 0 && <span className="text-[13px] text-zinc-400 tabular-nums">{tr('trainer:workspace.arquivados', { count: archivedCount })}</span>}
        </div>
        {active.length === 0 ? (
          <p className="mt-2 text-body text-zinc-400">{tr('trainer:workspace.aindaSemTreinoAtivo')}</p>
        ) : (
          <ul className="mt-1 divide-y divide-white/[0.06]">
            {active.map((p) => {
              const expiry = getProgramExpiryStatus(p.expires_at);
              const meta = [tr('trainer:workspace.exercicios', { count: (p.structure_json || []).length }), formatScheduledDays(p.scheduled_days), formatBlockBadge(p)].filter(Boolean).join(' · ');
              return (
                <li key={p.id} className="flex items-center">
                  <button type="button" onClick={() => onEdit(p)} className="min-w-0 flex-1 min-h-[60px] py-2 flex items-center gap-2 text-left cursor-pointer">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body font-semibold text-white">{p.title}</span>
                      <span className="block text-[13px] text-zinc-400 tabular-nums">{meta}</span>
                      {expiry && (
                        <span className={`block text-[13px] tabular-nums ${expiry.expired ? 'text-rose-400' : expiry.expiringSoon ? 'text-amber-300' : 'text-zinc-400'}`}>{expiry.label}</span>
                      )}
                    </span>
                    <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(8);
                      setMenuFor(p);
                    }}
                    aria-label={tr('trainer:workspace.maisAcoesPara', { title: p.title })}
                    className="w-11 h-11 -mr-3 rounded-full flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer shrink-0"
                  >
                    <MoreHorizontal className="w-5 h-5" strokeWidth={1.75} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="py-5 border-t border-white/[0.06]">
        <h3 className="font-heading text-section font-semibold text-white">{tr('trainer:workspace.oQueDisseDosTreinos')}</h3>
        <AthleteFeedback sessions={feedback} athleteId={athleteId} programs={programs} onReply={onReply} />
      </section>

      <AnimatePresence>
        {menuFor && (
          <ActionSheet
            key="menu"
            title={menuFor.title}
            onClose={() => setMenuFor(null)}
            actions={[
              { id: 'edit', icon: Pencil, label: tr('trainer:workspace.editarTreino'), onSelect: () => onEdit(menuFor) },
              { id: 'copy', icon: Copy, label: tr('trainer:workspace.duplicarEProgredir'), onSelect: () => onDuplicate(menuFor) },
              { id: 'archive', icon: Archive, label: tr('trainer:workspace.arquivarTreino'), danger: true, onSelect: () => setArchiving(menuFor) }
            ]}
          />
        )}
        {archiving && (
          <ConfirmSheet
            key="archive"
            title={tr('trainer:workspace.arquivarTreinoTitulo', { title: archiving.title })}
            message={tr('trainer:workspace.arquivarTreinoTexto')}
            confirmLabel={tr('trainer:workspace.arquivarTreino')}
            onCancel={() => setArchiving(null)}
            onConfirm={() => {
              onArchive(archiving.id);
              setArchiving(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
