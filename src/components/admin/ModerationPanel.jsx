import React, { useEffect, useState } from 'react';
import { listOpenReports, dismissReport, removeReportedPost, REPORT_REASONS } from '../../services/moderationService';
import { triggerHaptic } from '../../utils/audio';

const TYPE_LABEL = { post: 'Publicação', profile: 'Perfil', message: 'Mensagem' };
const reasonLabel = (id) => REPORT_REASONS.find((r) => r.id === id)?.label || id;

/** Denúncias abertas (mais antigas primeiro): remover a publicação ou ignorar. Meta da Apple: resolver em 24 h. */
export default function ModerationPanel() {
  const [state, setState] = useState({ loading: true, items: [], error: '' });
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    const { data, error } = await listOpenReports();
    setState({ loading: false, items: data, error: error || '' });
  };

  useEffect(() => {
    load();
  }, []);

  const act = async (report, action) => {
    triggerHaptic(10);
    setBusyId(report.id);
    const { error } = action === 'remove' ? await removeReportedPost(report.id) : await dismissReport(report.id);
    setBusyId(null);
    if (error) setState((s) => ({ ...s, error }));
    else load();
  };

  if (state.loading) return <p className="text-sm text-zinc-400 py-6">A carregar denúncias…</p>;

  return (
    <section aria-label="Moderação" className="space-y-3">
      <p className="text-xs text-zinc-400">
        {state.items.length === 0 ? 'Sem denúncias por resolver.' : `${state.items.length} por resolver. Objetivo: responder em menos de 24 horas.`}
      </p>
      {state.error && <p role="alert" className="text-xs text-rose-300">{state.error}</p>}
      <ul className="space-y-2">
        {state.items.map((r) => {
          const hours = Math.round((Date.now() - new Date(r.created_at).getTime()) / 3600000);
          return (
            <li key={r.id} className="rounded-xl bg-surface-2 border border-white/[0.08] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-white">{TYPE_LABEL[r.target_type] || r.target_type} · {reasonLabel(r.reason)}</span>
                <span className={`tabular-nums ${hours >= 20 ? 'text-rose-300' : 'text-zinc-500'}`}>há {hours} h</span>
              </div>
              {r.details && <p className="text-[13px] text-zinc-300">{r.details}</p>}
              <p className="text-[11px] text-zinc-500 break-all">Alvo: {r.target_id}{r.target_user_id ? ` · utilizador ${r.target_user_id}` : ''}</p>
              <div className="flex gap-2">
                {r.target_type === 'post' && (
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => act(r, 'remove')}
                    className="min-h-[40px] px-3.5 rounded-full bg-rose-500/20 border border-rose-400/35 text-rose-300 text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    Remover publicação
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => act(r, 'dismiss')}
                  className="min-h-[40px] px-3.5 rounded-full border border-white/[0.12] text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  Ignorar
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
