import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { CREDENTIAL_COUNTRIES, credentialLabel, listCredentials, reviewCredential } from '../services/trainerCredentialService';
import { triggerHaptic } from '../utils/audio';

/** Admin: pedidos de selo de PT (CREF / TPTD) para conferir no registo público e aprovar ou rejeitar. */
export default function AdminCredentialsPanel() {
  const [status, setStatus] = useState('pending');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [notes, setNotes] = useState({});

  const load = async (s = status) => {
    setLoading(true);
    const res = await listCredentials(s);
    setItems(res.data || []);
    setError(res.error || '');
    setLoading(false);
  };

  useEffect(() => {
    load(status);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const review = async (trainerId, approve) => {
    setBusyId(trainerId);
    const res = await reviewCredential(trainerId, approve, notes[trainerId] || '');
    setBusyId(null);
    if (res.error) {
      setError(res.error);
      return;
    }
    triggerHaptic(10);
    setItems((prev) => prev.filter((i) => i.trainer_id !== trainerId));
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {[
          ['pending', 'Pendentes'],
          ['approved', 'Aprovados'],
          ['rejected', 'Rejeitados']
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setStatus(id)}
            className={`min-h-[40px] px-3.5 rounded-full border text-[12px] font-semibold cursor-pointer ${
              status === id ? 'bg-accent/70 text-white border-accent-hover' : 'text-zinc-400 border-white/[0.08]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-[12px] text-zinc-500">
        Conferir o número e o nome no registo público antes de aprovar: CREF no site do CONFEF ou do CREF do estado (Brasil), cédula TPTD no IPDJ (Portugal).
      </p>
      {error && <p className="text-[12px] text-rose-300">{error}</p>}
      {loading ? (
        <p className="text-[13px] text-zinc-400">A carregar...</p>
      ) : items.length === 0 ? (
        <p className="text-[13px] text-zinc-400">Nada nesta lista.</p>
      ) : (
        <ul className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
          {items.map((c) => (
            <li key={c.trainer_id} className="py-3.5 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-white truncate">{c.full_name || 'Sem nome'}</p>
                  <p className="text-[12px] text-zinc-400">
                    {CREDENTIAL_COUNTRIES[c.country]?.label} · {credentialLabel(c)}
                    {c.registry_name ? ` · nome no registo: ${c.registry_name}` : ''}
                  </p>
                  {c.review_note && <p className="text-[11px] text-zinc-500 mt-0.5">Nota: {c.review_note}</p>}
                </div>
                <span className="text-[11px] text-zinc-500 tabular-nums shrink-0">
                  {new Date(c.submitted_at).toLocaleDateString('pt-PT')}
                </span>
              </div>
              {status === 'pending' && (
                <div className="flex gap-2">
                  <input
                    value={notes[c.trainer_id] || ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [c.trainer_id]: e.target.value }))}
                    placeholder="Nota (obrigatória ao rejeitar, o PT vê)"
                    maxLength={300}
                    className="flex-1 min-h-[44px] px-3 rounded-xl bg-black/40 border border-white/[0.08] text-base sm:text-[12px] text-white placeholder:text-zinc-500"
                  />
                  <button
                    type="button"
                    disabled={busyId === c.trainer_id || !(notes[c.trainer_id] || '').trim()}
                    onClick={() => review(c.trainer_id, false)}
                    className="min-h-[40px] px-3 rounded-full border border-white/[0.12] text-zinc-300 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <X className="w-3.5 h-3.5" /> Rejeitar
                  </button>
                  <button
                    type="button"
                    disabled={busyId === c.trainer_id}
                    onClick={() => review(c.trainer_id, true)}
                    className="min-h-[40px] px-3 rounded-full bg-primary text-app text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> Aprovar
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
