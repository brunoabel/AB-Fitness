import React from 'react';
import { SUGGESTION_CHIPS } from './chips';
import CoachAvatar from './CoachAvatar';
import { tr } from '../../i18n/tr.js';

/** Secção extraída de AICoachModal.jsx (estado e handlers recebidos por props). */
export default function CoachIntro({ handleSend, messages }) {
  return (
    <>
      {/* Apresentação Inicial */}
      {messages.length === 0 && (
        <div className="py-8 px-2 text-center max-w-lg mx-auto space-y-4">
          <CoachAvatar size={80} alt={tr('coach:coachIntro.abCoach')} className="mx-auto" />

          <div>
            <h3 className="text-base font-bold text-zinc-50">
              {tr('coach:coachIntro.comoPossoEstruturarO')}
            </h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed max-w-sm mx-auto">
              {tr('coach:coachIntro.prescrevoSessoesComFoco')}
            </p>
          </div>

          {/* Sugestões Rápidas */}
          <div className="pt-2 text-left">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 mb-2 px-1">
              {tr('coach:coachIntro.exemplosDePedidos')}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SUGGESTION_CHIPS.map((chip) => (
                <button
                  key={chip.id}
                  onClick={() => handleSend(chip.prompt)}
                  className="p-3.5 rounded-2xl text-left bg-surface hover:bg-surface-2 border border-white/[0.08] hover:border-accent-hover text-xs text-zinc-200 transition-colors active:scale-[0.98] cursor-pointer"
                >
                  <span className="font-semibold block text-zinc-100">
                    {chip.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

    </>
  );
}
