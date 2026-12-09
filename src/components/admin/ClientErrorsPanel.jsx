import React, { useEffect, useMemo, useState } from 'react';
import { listRecentClientErrors } from '../../services/clientErrorsService';
import { groupClientErrors } from '../../utils/clientErrorGroups';
import { triggerHaptic } from '../../utils/audio';

const RANGES = [
  { hours: 24, label: '24 h' },
  { hours: 168, label: '7 dias' }
];

const SCOPE_HINT = {
  restart: 'A app fechou sozinha em primeiro plano (crash nativo ou webview morta pelo iOS).',
  boot: 'A app não arrancou: o utilizador viu o ecrã de recarregar.'
};

function ago(ms, nowMs) {
  const min = Math.max(0, Math.round((nowMs - ms) / 60000));
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `há ${h} h` : `há ${Math.round(h / 24)} dias`;
}

/** Erros do cliente em produção (client_errors), agrupados pelo mesmo erro, com o stack da ocorrência mais recente. */
export default function ClientErrorsPanel() {
  const [hours, setHours] = useState(24);
  const [state, setState] = useState({ loading: true, rows: [], error: '', capped: false, nowMs: 0 });
  const [openKey, setOpenKey] = useState(null);

  useEffect(() => {
    let alive = true;
    listRecentClientErrors({ hours }).then(({ data, error, capped }) => {
      if (alive) setState({ loading: false, rows: data, error, capped, nowMs: Date.now() });
    });
    return () => {
      alive = false;
    };
  }, [hours]);

  const groups = useMemo(() => groupClientErrors(state.rows), [state.rows]);
  const people = useMemo(() => new Set(state.rows.map((r) => r.user_id).filter(Boolean)).size, [state.rows]);

  const pickRange = (h) => {
    if (h === hours) return;
    triggerHaptic(10);
    setOpenKey(null);
    setState((s) => ({ ...s, loading: true }));
    setHours(h);
  };

  return (
    <section aria-label="Erros da app" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-zinc-400 tabular-nums">
          {state.loading
            ? 'A carregar erros…'
            : groups.length === 0
              ? 'Sem erros neste período.'
              : `${state.rows.length}${state.capped ? '+' : ''} ocorrências · ${groups.length} erros distintos · ${people} pessoas`}
        </p>
        <div className="flex gap-1">
          {RANGES.map((r) => (
            <button
              key={r.hours}
              type="button"
              onClick={() => pickRange(r.hours)}
              aria-pressed={hours === r.hours}
              className={`min-h-[40px] px-3 rounded-full text-xs font-semibold cursor-pointer border ${
                hours === r.hours ? 'bg-accent/70 text-white border-accent-hover' : 'border-white/[0.08] text-zinc-400'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {state.error && <p role="alert" className="text-xs text-rose-300">{state.error}</p>}

      <ul className="space-y-2">
        {groups.map((g) => {
          const open = openKey === g.key;
          const scope = /^\[(\w+)\]/.exec(g.message)?.[1];
          return (
            <li key={g.key} className="rounded-xl bg-surface-2 border border-white/[0.08]">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenKey(open ? null : g.key)}
                className="w-full text-left p-3.5 space-y-1.5 cursor-pointer"
              >
                <p className="text-[13px] text-white break-words">{g.message}</p>
                <p className="text-[11px] text-zinc-500 tabular-nums">
                  {g.count}x · {g.users} {g.users === 1 ? 'pessoa' : 'pessoas'} · {g.platforms.join(', ') || 'sem plataforma'} · {ago(g.lastAt, state.nowMs)}
                </p>
              </button>
              {open && (
                <div className="px-3.5 pb-3.5 space-y-2 text-[11px] text-zinc-400">
                  {SCOPE_HINT[scope] && <p className="text-zinc-300">{SCOPE_HINT[scope]}</p>}
                  <p className="tabular-nums">
                    Versões: {g.versions.join(', ') || 'desconhecida'} · primeira vez {ago(g.firstAt, state.nowMs)}
                  </p>
                  {g.sample.url && <p className="break-all">Ecrã: {g.sample.url}</p>}
                  {g.sample.stack ? (
                    <pre className="max-h-64 overflow-auto rounded-lg bg-surface border border-white/[0.06] p-2.5 text-[10.5px] leading-relaxed text-zinc-300 whitespace-pre-wrap break-all">
                      {g.sample.stack}
                    </pre>
                  ) : (
                    <p>Sem stack nesta ocorrência.</p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
