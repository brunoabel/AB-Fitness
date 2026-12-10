import React, { useRef } from 'react';
import { triggerHaptic } from '../../utils/audio';

/** Segmentos iOS com role="tablist": setas, Home e End mudam de segmento; só o ativo está na ordem do Tab. */
export default function WorkspaceTabs({ label, tabs, value, onChange, idPrefix }) {
  const listRef = useRef(null);
  const go = (idx) => {
    const next = tabs[(idx + tabs.length) % tabs.length];
    onChange(next.id);
    listRef.current?.querySelector(`[data-tab="${next.id}"]`)?.focus();
  };
  const onKeyDown = (e) => {
    const idx = tabs.findIndex((t) => t.id === value);
    const target = { ArrowRight: idx + 1, ArrowLeft: idx - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    go(target);
  };
  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="flex rounded-full bg-surface border border-white/[0.08] overflow-x-auto no-scrollbar"
    >
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            data-tab={t.id}
            id={`${idPrefix}-tab-${t.id}`}
            aria-controls={`${idPrefix}-panel-${t.id}`}
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={(e) => {
              triggerHaptic(6);
              e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              onChange(t.id);
            }}
            className={`flex-auto min-h-[44px] px-1.5 min-[414px]:px-2 rounded-full border text-[12px] min-[414px]:text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              on ? 'bg-accent/70 text-white border-accent-hover' : 'border-transparent text-zinc-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
