import React, { useEffect, useState } from 'react';
import { ShieldCheck, Clock3, AlertCircle } from 'lucide-react';
import {
  CREDENTIAL_COUNTRIES,
  credentialLabel,
  getApprovedCredential,
  getMyCredential,
  normalizeRegistry,
  submitCredential
} from '../../services/trainerCredentialService';
import { hubLocale } from '../../utils/hubLocale';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';
import { friendlyError } from '../ui/friendlyError';

/** Selo pequeno "CREF 012345-G/SP verificado" ao lado do nome do PT (só aparece se aprovado). */
export function VerifiedTrainerBadge({ trainerId, credential = null, className = '' }) {
  const [cred, setCred] = useState(credential);
  useEffect(() => {
    if (credential || !trainerId) return undefined;
    let alive = true;
    getApprovedCredential(trainerId).then(({ data }) => { if (alive) setCred(data); });
    return () => { alive = false; };
  }, [trainerId, credential]);
  if (!cred || cred.status !== 'approved') return null;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent/70 border border-accent-hover text-[11px] font-semibold text-white whitespace-nowrap ${className}`}
      title={tr('trainer:credential.registoProfissionalConferidoPela')}
    >
      <ShieldCheck className="w-3 h-3" strokeWidth={2} />
      {credentialLabel(cred)}
    </span>
  );
}

const inputClass =
  'w-full min-h-[44px] px-3 rounded-xl bg-black/40 border border-white/[0.08] text-[14px] text-white placeholder:text-zinc-600 focus:outline-none focus:border-accent-hover';

/** Cartão do PT para pedir o selo. Opcional: nunca bloqueia o Hub. Some quando o selo está aprovado. */
export default function TrainerCredentialCard({ trainerId }) {
  const [cred, setCred] = useState(undefined); // undefined = a carregar
  const [open, setOpen] = useState(false);
  const [country, setCountry] = useState(() => (hubLocale() === 'pt-BR' ? 'BR' : 'PT'));
  const [registry, setRegistry] = useState('');
  const [registryName, setRegistryName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    getMyCredential(trainerId).then(({ data }) => { if (alive) setCred(data); });
    return () => { alive = false; };
  }, [trainerId]);

  if (cred === undefined || cred?.status === 'approved') return null;

  const info = CREDENTIAL_COUNTRIES[country];
  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const norm = normalizeRegistry(registry);
    if (!norm.valid) {
      setError(tr('trainer:credential.confirmaONumeroDe'));
      return;
    }
    setSaving(true);
    setError('');
    const res = await submitCredential(trainerId, { country, registry: norm.value, registryName });
    setSaving(false);
    if (res.error) {
      setError(friendlyError(res.error));
      return;
    }
    triggerHaptic([12, 40, 12]);
    setCred({ country, registry: norm.value, status: 'pending' });
    setOpen(false);
  };

  if (cred?.status === 'pending' && !open) {
    return (
      <div className="px-4 py-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex items-center gap-2.5 text-[12px] text-zinc-300">
        <Clock3 className="w-4 h-4 text-zinc-400 shrink-0" strokeWidth={1.75} />
        <span className="min-w-0">
          {tr('trainer:credential.seloVerificadoEmAnalise')}: <strong className="text-white">{credentialLabel(cred)}</strong>
        </span>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="px-4 py-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          {cred?.status === 'rejected' ? (
            <AlertCircle className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" strokeWidth={1.75} />
          ) : (
            <ShieldCheck className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" strokeWidth={1.75} />
          )}
          <p className="text-[12px] text-zinc-300 leading-relaxed">
            {cred?.status === 'rejected'
              ? `${tr('trainer:credential.oSeloNaoFoi')}${cred.review_note ? `: ${cred.review_note}` : '.'}`
              : tr('trainer:credential.mostraAosAlunosQue')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => { triggerHaptic(8); setOpen(true); }}
          className="min-h-[40px] px-3.5 rounded-full glass-btn text-white font-semibold text-[12px] shrink-0 cursor-pointer"
        >
          {cred?.status === 'rejected' ? tr('trainer:credential.reenviar') : tr('trainer:credential.pedirSelo')}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="p-4 rounded-2xl bg-surface-2 border border-white/[0.08] space-y-3">
      <div className="flex gap-2" role="radiogroup" aria-label={tr('trainer:credential.paisDoRegisto')}>
        {Object.entries(CREDENTIAL_COUNTRIES).map(([id, c]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={country === id}
            onClick={() => setCountry(id)}
            className={`min-h-[40px] px-3.5 rounded-full border text-[12px] font-semibold cursor-pointer ${
              country === id ? 'bg-accent/70 text-white border-accent-hover' : 'bg-black/30 text-zinc-400 border-white/[0.08]'
            }`}
          >
            {c.label} · {c.registry}
          </button>
        ))}
      </div>
      <input
        value={registry}
        onChange={(e) => setRegistry(e.target.value)}
        placeholder={tr('trainer:credential.ex', { registry: info.registry, example: info.example })}
        className={inputClass}
        autoCapitalize="characters"
      />
      <input
        value={registryName}
        onChange={(e) => setRegistryName(e.target.value)}
        placeholder={tr('trainer:credential.nomeTalComoEsta')}
        className={inputClass}
        maxLength={120}
      />
      <p className="text-[11px] text-zinc-500">
        {tr('trainer:credential.conferimosNoRegistoPublico')} ({info.source}). {tr('trainer:credential.oSeloEOpcional')}
      </p>
      {error && <p className="text-[12px] text-rose-300" role="alert">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={() => setOpen(false)} className="min-h-[44px] px-4 rounded-full text-zinc-400 text-[13px] font-semibold cursor-pointer">
          {tr('trainer:credential.cancelar')}
        </button>
        <button type="submit" disabled={saving} className="flex-1 min-h-[44px] rounded-full bg-primary text-app font-bold text-[13px] cursor-pointer disabled:opacity-50">
          {saving ? tr('trainer:credential.aEnviar') : tr('trainer:credential.enviarParaVerificacao')}
        </button>
      </div>
    </form>
  );
}
