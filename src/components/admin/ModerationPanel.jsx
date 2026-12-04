import React, { useEffect, useState } from 'react';
import { listOpenReports, dismissReport, removeReportedPost, suspendUserAccount, REPORT_REASONS } from '../../services/moderationService';
import { triggerHaptic } from '../../utils/audio';

const TYPE_LABEL = { post: 'Publicação', profile: 'Perfil', message: 'Mensagem' };
const reasonLabel = (id) => REPORT_REASONS.find((r) => r.id === id)?.label || id;

const getNowMs = () => Date.now();

/** Denúncias abertas (mais antigas primeiro): pré-visualização real, remover publicação, suspender conta ou ignorar. */
export default function ModerationPanel() {
  const [state, setState] = useState({ loading: true, items: [], error: '' });
  const [nowMs, setNowMs] = useState(() => getNowMs());
  const [busyId, setBusyId] = useState(null);
  const [confirmSuspendId, setConfirmSuspendId] = useState(null);

  const load = async () => {
    const { data, error } = await listOpenReports();
    setNowMs(getNowMs());
    setState({ loading: false, items: data, error: error || '' });
  };

  useEffect(() => {
    let alive = true;
    listOpenReports().then(({ data, error }) => {
      if (!alive) return;
      setNowMs(getNowMs());
      setState({ loading: false, items: data, error: error || '' });
    });
    return () => {
      alive = false;
    };
  }, []);

  const act = async (report, action) => {
    triggerHaptic(10);
    setBusyId(report.id);
    let err = null;
    if (action === 'remove') {
      ({ error: err } = await removeReportedPost(report.id));
    } else if (action === 'suspend') {
      const targetUid = report.resolved_target_user_id || report.target_user_id;
      ({ error: err } = await suspendUserAccount(targetUid, `Denúncia: ${reasonLabel(report.reason)}`));
      setConfirmSuspendId(null);
    } else {
      ({ error: err } = await dismissReport(report.id));
    }
    setBusyId(null);
    if (err) setState((s) => ({ ...s, error: err }));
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
          const hours = Math.round((nowMs - new Date(r.created_at).getTime()) / 3600000);
          const targetUid = r.resolved_target_user_id || r.target_user_id;
          const targetLabel = r.target_full_name || (r.target_username ? `@${r.target_username}` : null);
          const alreadySuspended = Boolean(r.target_suspended_at);

          return (
            <li key={r.id} className="rounded-xl bg-surface-2 border border-white/[0.08] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-white">{TYPE_LABEL[r.target_type] || r.target_type} · {reasonLabel(r.reason)}</span>
                <span className={`tabular-nums ${hours >= 20 ? 'text-rose-300' : 'text-zinc-500'}`}>há {hours} h</span>
              </div>

              {(targetLabel || alreadySuspended) && (
                <div className="flex items-center gap-2 text-xs text-zinc-300">
                  {targetLabel && <span className="font-medium text-white">{targetLabel}</span>}
                  {r.target_username && r.target_full_name && <span className="text-zinc-500">@{r.target_username}</span>}
                  {alreadySuspended && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/35 text-rose-300 text-[10px] font-semibold">
                      Suspensa
                    </span>
                  )}
                </div>
              )}

              {r.target_type === 'post' && (r.post_image_url || r.post_caption) && (
                <div className="flex items-start gap-3 rounded-lg bg-surface p-2.5 border border-white/[0.06]">
                  {r.post_image_url && (
                    <img
                      src={r.post_image_url}
                      alt={r.post_caption || 'Publicação denunciada'}
                      className="w-16 h-16 rounded-lg object-cover shrink-0 bg-zinc-900"
                    />
                  )}
                  <p className="text-[12px] text-zinc-300 leading-relaxed break-words">
                    {r.post_caption || 'Sem legenda.'}
                  </p>
                </div>
              )}

              {r.target_type === 'message' && r.message_content && (
                <p className="rounded-lg bg-surface p-2.5 border border-white/[0.06] text-[12px] text-zinc-200 break-words">
                  &ldquo;{r.message_content}&rdquo;
                </p>
              )}

              {r.details && <p className="text-[13px] text-zinc-300">{r.details}</p>}
              <p className="text-[11px] text-zinc-500 break-all">
                Alvo: {r.target_id}{targetUid ? ` · utilizador ${targetUid}` : ''}
              </p>

              <div className="flex flex-wrap gap-2">
                {r.target_type === 'post' && (
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => act(r, 'remove')}
                    className="min-h-[44px] px-3.5 rounded-full bg-rose-500/20 border border-rose-400/35 text-rose-300 text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    Remover publicação
                  </button>
                )}
                {targetUid && !alreadySuspended && (
                  confirmSuspendId === r.id ? (
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => act(r, 'suspend')}
                      className="min-h-[44px] px-3.5 rounded-full bg-rose-500 text-app text-xs font-bold cursor-pointer disabled:opacity-40"
                    >
                      Confirmar suspensão
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => setConfirmSuspendId(r.id)}
                      className="min-h-[44px] px-3.5 rounded-full border border-rose-400/35 text-rose-300 text-xs font-semibold cursor-pointer disabled:opacity-40"
                    >
                      Suspender conta
                    </button>
                  )
                )}
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => act(r, 'dismiss')}
                  className="min-h-[44px] px-3.5 rounded-full border border-white/[0.12] text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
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
