import React, { useEffect, useState } from 'react';
import { ShieldCheck, Clock3 } from 'lucide-react';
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
import { Skeleton } from '../ui/Skeleton';
import SectionError from './SectionError';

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
  'w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-white/[0.08] text-base text-white placeholder:text-zinc-400 focus:outline-none focus:border-accent-hover';

/** Conteúdo da folha "Selo verificado": estado do pedido ou formulário. Opcional, nunca bloqueia o Hub. */
export default function TrainerCredentialCard({ trainerId }) {
  const [cred, setCred] = useState(undefined); // undefined = a carregar
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [country, setCountry] = useState(() => (hubLocale() === 'pt-BR' ? 'BR' : 'PT'));
  const [registry, setRegistry] = useState('');
  const [registryName, setRegistryName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    getMyCredential(trainerId).then(({ data, error: err }) => {
      if (!alive) return;
      setLoadFailed(Boolean(err));
      setCred(data);
    });
    return () => { alive = false; };
  }, [trainerId, attempt]);

  if (cred === undefined) return <Skeleton className="h-24" />;
  if (loadFailed) return <SectionError message={tr('trainer:credential.falha')} onRetry={() => setAttempt((n) => n + 1)} className="py-2" />;
  if (cred?.status === 'approved') {
    return (
      <div className="py-2 space-y-3">
        <VerifiedTrainerBadge credential={cred} />
        <p className="text-body text-zinc-300">{tr('trainer:credential.seloAtivo')}</p>
      </div>
    );
  }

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
  };

  if (cred?.status === 'pending') {
    return (
      <p className="py-2 flex items-center gap-2.5 text-body text-zinc-300">
        <Clock3 className="w-5 h-5 text-zinc-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="min-w-0">
          {tr('trainer:credential.seloVerificadoEmAnalise')}: <strong className="text-white font-semibold">{credentialLabel(cred)}</strong>
        </span>
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-body text-zinc-300">
        {cred?.status === 'rejected'
          ? `${tr('trainer:credential.oSeloNaoFoi')}${cred.review_note ? `: ${cred.review_note}` : '.'}`
          : tr('trainer:credential.mostraAosAlunosQue')}
      </p>
      <div className="flex gap-2" role="radiogroup" aria-label={tr('trainer:credential.paisDoRegisto')}>
        {Object.entries(CREDENTIAL_COUNTRIES).map(([id, c]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={country === id}
            onClick={() => setCountry(id)}
            className={`min-h-[44px] px-3.5 rounded-full border text-[12px] font-semibold cursor-pointer ${
              country === id ? 'bg-accent/70 text-white border-accent-hover' : 'text-zinc-400 border-white/[0.08]'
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
        aria-label={tr('trainer:credential.ex', { registry: info.registry, example: info.example })}
        className={inputClass}
        autoCapitalize="characters"
      />
      <input
        value={registryName}
        onChange={(e) => setRegistryName(e.target.value)}
        placeholder={tr('trainer:credential.nomeTalComoEsta')}
        aria-label={tr('trainer:credential.nomeTalComoEsta')}
        className={inputClass}
        maxLength={120}
      />
      <p className="text-[13px] text-zinc-400">
        {tr('trainer:credential.conferimosNoRegistoPublico')} ({info.source}). {tr('trainer:credential.oSeloEOpcional')}
      </p>
      {error && <p className="text-[12px] text-rose-300" role="alert">{error}</p>}
      <button type="submit" disabled={saving} className="w-full min-h-[54px] rounded-full bg-primary glass-btn-primary text-app font-semibold text-body cursor-pointer disabled:opacity-50">
        {saving ? tr('trainer:credential.aEnviar') : tr('trainer:credential.enviarParaVerificacao')}
      </button>
    </form>
  );
}
