import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import { tr } from '../../i18n/tr.js';

/** Segmento "Notas": nota privada e etiquetas. Só o PT as vê. */
export default function AthleteNotesTab({ note, onNoteChange, onSaveNote, savingNote, noteSaved, tags, onTagsChange, savingTags }) {
  const [tagInput, setTagInput] = useState('');

  const addTag = () => {
    const value = tagInput.trim();
    setTagInput('');
    if (value && !tags.includes(value)) onTagsChange([...tags, value]);
  };

  return (
    <div>
      <section className="py-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-heading text-section font-semibold text-white">{tr('trainer:workspace.notaPrivada')}</h3>
          <span role="status" className="text-[13px] font-semibold text-emerald-400">
            {noteSaved && (
              <span className="inline-flex items-center gap-1">
                <Check className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                {tr('trainer:workspace.guardada')}
              </span>
            )}
          </span>
        </div>
        <textarea
          value={note}
          onChange={(e) => onNoteChange(e.target.value.slice(0, 500))}
          rows={5}
          aria-label={tr('trainer:workspace.notaPrivada')}
          placeholder={tr('trainer:workspace.visivelApenasParaTi')}
          className="mt-3 w-full px-3.5 py-3 rounded-2xl bg-surface-2 border border-white/[0.08] text-base text-white placeholder:text-zinc-400 resize-none focus:outline-none focus:border-accent-hover"
        />
        <button type="button" onClick={onSaveNote} disabled={savingNote} className="mt-2 min-h-[44px] px-5 rounded-full glass-btn text-[14px] font-semibold text-white cursor-pointer disabled:opacity-50">
          {savingNote ? tr('trainer:workspace.aGuardar') : tr('trainer:workspace.guardarNota')}
        </button>
      </section>

      <section className="py-5 border-t border-white/[0.06]">
        <h3 className="font-heading text-section font-semibold text-white">{tr('trainer:workspace.etiquetas')}</h3>
        {tags.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {tags.map((tag) => (
              <li key={tag} className="pl-3.5 rounded-full border border-white/[0.08] text-[14px] text-white inline-flex items-center max-w-full">
                <span className="truncate">#{tag}</span>
                <button
                  type="button"
                  onClick={() => onTagsChange(tags.filter((t) => t !== tag))}
                  disabled={savingTags}
                  aria-label={tr('trainer:workspace.removerEtiqueta', { tag })}
                  className="w-11 h-11 rounded-full flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addTag();
          }}
          className="mt-3 flex gap-2"
        >
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            enterKeyHint="done"
            aria-label={tr('trainer:workspace.novaEtiqueta')}
            placeholder={tr('trainer:workspace.exHipertrofiaVipOmbro')}
            className="min-w-0 flex-1 min-h-[44px] px-4 rounded-full bg-surface-2 border border-white/[0.08] text-base text-white placeholder:text-zinc-400 focus:outline-none focus:border-accent-hover"
          />
          <button type="submit" disabled={savingTags || !tagInput.trim()} className="min-h-[44px] px-5 rounded-full glass-btn text-[14px] font-semibold text-white cursor-pointer disabled:opacity-50 shrink-0">
            {tr('trainer:workspace.adicionar')}
          </button>
        </form>
      </section>
    </div>
  );
}
