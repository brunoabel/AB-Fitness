import React, { useCallback, useEffect, useState } from 'react';
import { HandMetal, Plus, Trophy } from 'lucide-react';
import { Sheet } from './ui';
import { useAuth } from '../../context';
import { useProPaywall } from '../../hooks/useProPaywall';
import { triggerHaptic } from '../../utils/audio';
import { createPrivateChallenge, joinPrivateChallenge, listPrivateChallenges } from '../../services/privateChallengeService';

const fmtValue = (metric, v) => (metric === 'km' ? `${Number(v || 0).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} km` : `${v || 0} treinos`);
const daysLeft = (iso) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));

/** Desafios privados entre amigos: criar é PRO, entrar com o código é grátis. `reloadKey` força nova leitura. */
export default function PrivateChallenges({ reloadKey = 0 }) {
  const { hasProAccess } = useAuth();
  const { openSheet } = useProPaywall();
  const [list, setList] = useState([]);
  const [mode, setMode] = useState(null); // null | 'create' | 'join'
  const [title, setTitle] = useState('');
  const [metric, setMetric] = useState('km');
  const [days, setDays] = useState(30);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(() => listPrivateChallenges().then(setList), []);
  useEffect(() => {
    reload();
  }, [reload, reloadKey]);

  const startCreate = () => {
    triggerHaptic(8);
    if (!hasProAccess) {
      openSheet('private_challenges');
      return;
    }
    setError('');
    setMode('create');
  };

  const submit = async () => {
    setBusy(true);
    setError('');
    const res = mode === 'create' ? await createPrivateChallenge({ title: title.trim(), metric, days }) : await joinPrivateChallenge(code.trim());
    setBusy(false);
    if (res.error === 'pro_required') {
      setMode(null);
      openSheet('private_challenges');
      return;
    }
    if (res.error) {
      setError(res.error);
      return;
    }
    triggerHaptic([10, 30, 10]);
    setMode(null);
    setTitle('');
    setCode('');
    reload();
  };

  const share = async (c) => {
    const text = `Entra no meu desafio "${c.title}" no AB Fitness com o código ${c.invite_code}.`;
    try {
      if (typeof navigator.share === 'function') await navigator.share({ title: c.title, text });
      else await navigator.clipboard.writeText(text);
    } catch {}
  };

  const chip = (on) => `min-h-[44px] px-4 rounded-full border text-[13px] font-semibold cursor-pointer ${on ? 'bg-accent/70 text-white border-accent-hover' : 'bg-white/[0.03] text-zinc-300 border-white/[0.08]'}`;

  return (
    <section aria-label="Desafios privados" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-heading text-section font-semibold text-white">Desafios privados</h2>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => { triggerHaptic(8); setError(''); setMode('join'); }} className="min-h-[44px] px-3 text-[13px] font-semibold text-zinc-300 hover:text-white cursor-pointer">
            Tenho um código
          </button>
          <button type="button" onClick={startCreate} className="min-h-[38px] pl-2.5 pr-3.5 rounded-full bg-gradient-to-b from-pro-cta to-pro-strong text-white text-[13px] font-bold inline-flex items-center gap-1 cursor-pointer">
            <Plus className="w-4 h-4" strokeWidth={2.4} aria-hidden="true" />
            Criar
            {!hasProAccess && <HandMetal className="w-3.5 h-3.5 ml-0.5 rotate-[14deg] opacity-90" strokeWidth={2.2} aria-label="PRO" />}
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-4">
          <span className="shrink-0 w-10 h-10 rounded-full bg-pro/15 flex items-center justify-center text-pro">
            <Trophy className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
          </span>
          <p className="text-[13px] text-zinc-400 leading-relaxed">
            <span className="block text-[14px] font-semibold text-white">Só entre vocês</span>
            Uma corrida de km ou quem treina mais vezes, com prazo e ranking próprio.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
          {list.map((c) => (
            <li key={c.id} className="py-3 space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[14px] font-semibold text-white truncate">{c.title}</p>
                <span className="text-[12px] text-zinc-400 shrink-0 tabular-nums">{daysLeft(c.ends_at) > 0 ? `${daysLeft(c.ends_at)} dias` : 'Terminado'}</span>
              </div>
              <ol className="space-y-1">
                {(c.members || []).slice(0, 5).map((m, i) => (
                  <li key={m.user_id} className={`flex items-center justify-between text-[13px] ${m.is_me ? 'text-pro font-semibold' : 'text-zinc-300'}`}>
                    <span className="truncate"><span className="tabular-nums text-zinc-500 mr-2">{i + 1}</span>{m.is_me ? 'Tu' : m.full_name || m.username || 'Atleta'}</span>
                    <span className="tabular-nums shrink-0">{fmtValue(c.metric, m.value)}</span>
                  </li>
                ))}
              </ol>
              {c.invite_code && daysLeft(c.ends_at) > 0 && (
                <button type="button" onClick={() => share(c)} className="min-h-[44px] text-xs font-semibold text-pro cursor-pointer">
                  Convidar · código {c.invite_code}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {mode && (
        <Sheet
          title={mode === 'create' ? 'Criar desafio' : 'Entrar num desafio'}
          onClose={() => setMode(null)}
          footer={
            <button
              type="button"
              disabled={busy || (mode === 'create' ? title.trim().length < 2 : code.trim().length < 6)}
              onClick={submit}
              className="w-full min-h-[52px] rounded-full bg-primary text-app font-semibold text-base cursor-pointer disabled:opacity-40"
            >
              {mode === 'create' ? 'Criar e convidar' : 'Entrar'}
            </button>
          }
        >
          <div className="space-y-5 pt-1">
            {mode === 'create' ? (
              <>
                <label className="block space-y-2">
                  <span className="text-xs font-medium text-zinc-400 block">Nome</span>
                  <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Dezembro sem desculpas" className="w-full min-h-[48px] px-4 rounded-2xl bg-surface-2 border border-white/[0.08] text-white text-base" />
                </label>
                <div role="radiogroup" aria-label="Medida" className="flex gap-2">
                  {[['km', 'Km de corrida'], ['workouts', 'Treinos feitos']].map(([id, label]) => (
                    <button key={id} type="button" role="radio" aria-checked={metric === id} onClick={() => setMetric(id)} className={chip(metric === id)}>{label}</button>
                  ))}
                </div>
                <div role="radiogroup" aria-label="Duração" className="flex gap-2">
                  {[7, 14, 30].map((d) => (
                    <button key={d} type="button" role="radio" aria-checked={days === d} onClick={() => setDays(d)} className={chip(days === d)}>{d} dias</button>
                  ))}
                </div>
              </>
            ) : (
              <label className="block space-y-2">
                <span className="text-xs font-medium text-zinc-400 block">Código do desafio</span>
                <input value={code} maxLength={8} onChange={(e) => setCode(e.target.value.toUpperCase())} autoCapitalize="characters" placeholder="Ex.: 7F3K9QX2" className="w-full min-h-[48px] px-4 rounded-2xl bg-surface-2 border border-white/[0.08] text-white text-base tracking-widest" />
              </label>
            )}
            {error && <p role="alert" className="text-[13px] text-zinc-300">{error}</p>}
          </div>
        </Sheet>
      )}
    </section>
  );
}
