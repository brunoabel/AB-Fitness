import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Loader2,
  Plus,
  RotateCcw,
  Share2,
  ShieldAlert,
  Ticket,
  Users,
} from 'lucide-react';
import {
  createVipPass,
  listVipPasses,
  setVipPassRevoked,
} from '../../services/vipPassService';
import {
  buildVipInviteUrl,
  buildVipShareMessage,
  getVipPassStatus,
  normalizeVipCode,
} from '../../utils/vipPass';
import { triggerHaptic } from '../../utils/audio';
import { publicOrigin } from '../../platform/native.js';

const MAX_USE_OPTIONS = [1, 5, 10, 25];
const EXPIRY_OPTIONS = [
  { id: 'never', label: 'Sem validade', days: null },
  { id: '7d', label: '7 dias', days: 7 },
  { id: '30d', label: '30 dias', days: 30 },
];

const STATUS_BADGES = {
  active: { label: 'Ativo', cls: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' },
  exhausted: { label: 'Esgotado', cls: 'bg-white/[0.06] border-white/[0.12] text-zinc-400' },
  expired: { label: 'Expirado', cls: 'bg-white/[0.06] border-white/[0.12] text-zinc-400' },
  revoked: { label: 'Revogado', cls: 'bg-rose-500/15 border-rose-500/35 text-rose-300' },
};

const formatDateShort = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export default function AdminVipPassesPanel() {
  const [passes, setPasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadedAtMs, setLoadedAtMs] = useState(() => Date.now());
  const [errorMsg, setErrorMsg] = useState('');

  const [tier, setTier] = useState('pro'); // 'pro' | 'coach'
  const [maxUses, setMaxUses] = useState(1);
  const [expiryId, setExpiryId] = useState('never');
  const [label, setLabel] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [creating, setCreating] = useState(false);

  const [copiedId, setCopiedId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  const loadPasses = useCallback(async () => {
    const { data, error } = await listVipPasses();
    setLoadedAtMs(Date.now());
    if (error) {
      setErrorMsg(error);
    } else {
      setErrorMsg('');
      setPasses(data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let alive = true;
    const init = async () => {
      const { data, error } = await listVipPasses();
      if (!alive) return;
      setLoadedAtMs(Date.now());
      if (error) setErrorMsg(error);
      else {
        setErrorMsg('');
        setPasses(data || []);
      }
      setLoading(false);
    };
    init();
    return () => {
      alive = false;
    };
  }, []);

  const handleCreate = async (e) => {
    e?.preventDefault();
    if (creating) return;
    triggerHaptic(10);
    setCreating(true);
    setErrorMsg('');
    const expiryOpt = EXPIRY_OPTIONS.find((o) => o.id === expiryId) || EXPIRY_OPTIONS[0];
    const { error } = await createVipPass({
      code: customCode.trim() ? normalizeVipCode(customCode) : null,
      label: label.trim(),
      grantsPro: true,
      grantsCoach: tier === 'coach',
      maxUses,
      expiresDays: expiryOpt.days,
    });
    setCreating(false);
    if (error) {
      setErrorMsg(error);
      return;
    }
    triggerHaptic([12, 30, 12]);
    setLabel('');
    setCustomCode('');
    await loadPasses();
  };

  const handleCopy = async (pass) => {
    triggerHaptic(8);
    const url = buildVipInviteUrl(pass.code, publicOrigin());
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(pass.id);
      setTimeout(() => setCopiedId((prev) => (prev === pass.id ? null : prev)), 2000);
    } catch {
      setErrorMsg('Não foi possível copiar o link.');
    }
  };

  const handleShare = async (pass) => {
    triggerHaptic(10);
    const message = buildVipShareMessage({
      code: pass.code,
      origin: publicOrigin(),
      grantsCoach: Boolean(pass.grants_coach),
      label: pass.label || '',
    });
    const url = buildVipInviteUrl(pass.code, publicOrigin());
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Convite AB Fitness PRO',
          text: message,
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(message);
      setCopiedId(pass.id);
      setTimeout(() => setCopiedId((prev) => (prev === pass.id ? null : prev)), 2000);
    } catch {
      // Utilizador cancelou a folha de partilha nativa
    }
  };

  const handleToggleRevoke = async (pass) => {
    if (togglingId) return;
    triggerHaptic(8);
    setTogglingId(pass.id);
    const { error } = await setVipPassRevoked(pass.id, !pass.revoked_at);
    setTogglingId(null);
    if (error) {
      setErrorMsg(error);
      return;
    }
    await loadPasses();
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleCreate}
        className="p-4 sm:p-5 rounded-2xl bg-surface border border-white/[0.08] space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-bold text-white flex items-center gap-2">
              <Ticket className="w-4 h-4 text-zinc-300" />
              <span>Gerar Passe VIP Gratuito</span>
            </h3>
            <p className="text-[12px] text-zinc-400 mt-0.5">
              Envia um link mágico ou código para amigos e testadores desbloquearem a app grátis.
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-[12px] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Nível de acesso liberado
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setTier('pro');
              }}
              className={`min-h-[42px] px-3 rounded-xl border text-[12px] font-semibold cursor-pointer transition-colors ${
                tier === 'pro'
                  ? 'bg-white border-white text-black'
                  : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:text-white'
              }`}
            >
              Atleta PRO
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setTier('coach');
              }}
              className={`min-h-[42px] px-3 rounded-xl border text-[12px] font-semibold cursor-pointer transition-colors ${
                tier === 'coach'
                  ? 'bg-white border-white text-black'
                  : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:text-white'
              }`}
            >
              Personal Trainer PRO
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Limite de contas
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {MAX_USE_OPTIONS.map((count) => {
                const active = maxUses === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      setMaxUses(count);
                    }}
                    className={`min-h-[38px] rounded-xl border text-[12px] font-semibold tabular-nums cursor-pointer transition-colors ${
                      active
                        ? 'bg-white border-white text-black'
                        : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:text-white'
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Validade do link
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {EXPIRY_OPTIONS.map((opt) => {
                const active = expiryId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      setExpiryId(opt.id);
                    }}
                    className={`min-h-[38px] px-2 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-white border-white text-black'
                        : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
              Etiqueta interna (opcional)
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={80}
              placeholder="Ex: Testadores Dezembro"
              className="w-full min-h-[42px] px-3 rounded-xl bg-black/50 border border-white/[0.08] text-base sm:text-[13px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
              Código personalizado (opcional)
            </label>
            <input
              type="text"
              value={customCode}
              onChange={(e) => setCustomCode(normalizeVipCode(e.target.value))}
              maxLength={32}
              placeholder="Automático (ex: AB-7K9P-Q2M4)"
              className="w-full min-h-[42px] px-3 rounded-xl bg-black/50 border border-white/[0.08] text-base sm:text-[13px] font-display tracking-wider uppercase text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="glass-btn-primary bg-primary text-app w-full min-h-[46px] rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {creating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" strokeWidth={2.5} />
          )}
          <span>{creating ? 'A gerar passe...' : 'Gerar passe VIP'}</span>
        </button>
      </form>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h4 className="text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400 tabular-nums">
            Passes emitidos ({passes.length})
          </h4>
        </div>

        {loading ? (
          <div className="py-10 flex items-center justify-center text-zinc-400 text-[13px] gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-white" />
            <span>A carregar passes VIP...</span>
          </div>
        ) : passes.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-2xl border border-white/[0.08] bg-white/[0.02]">
            <p className="text-[13px] font-semibold text-zinc-200">Nenhum passe criado ainda</p>
            <p className="text-[12px] text-zinc-500 mt-1">
              Gera o primeiro passe acima para partilhar com amigos ou testadores.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {passes.map((pass) => {
              const statusKey = getVipPassStatus(pass, loadedAtMs);
              const statusMeta = STATUS_BADGES[statusKey] || STATUS_BADGES.active;
              const isRevoked = Boolean(pass.revoked_at);
              const redemptions = Array.isArray(pass.redemptions) ? pass.redemptions : [];
              return (
                <div
                  key={pass.id}
                  className="p-4 rounded-2xl bg-surface border border-white/[0.08] space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-[16px] font-bold tracking-[0.14em] text-white tabular-nums">
                          {pass.code}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white text-black text-[10px] font-bold uppercase tracking-wider">
                          {pass.grants_coach ? 'PT PRO' : 'PRO'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>
                      <p className="text-[12px] text-zinc-400 tabular-nums">
                        {pass.uses_count}/{pass.max_uses} usados
                        {pass.label ? ` · ${pass.label}` : ''}
                        {pass.expires_at ? ` · Expira ${formatDateShort(pass.expires_at)}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(pass)}
                        className="glass-btn min-h-[38px] px-3 rounded-full text-[12px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedId === pass.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedId === pass.id ? 'Copiado' : 'Copiar link'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleShare(pass)}
                        className="glass-btn min-h-[38px] px-3 rounded-full text-[12px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Partilhar</span>
                      </button>

                      <button
                        type="button"
                        disabled={togglingId === pass.id}
                        onClick={() => handleToggleRevoke(pass)}
                        className="glass-btn min-h-[38px] px-3 rounded-full text-[12px] font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isRevoked ? 'Reativar' : 'Revogar'}</span>
                      </button>
                    </div>
                  </div>

                  {redemptions.length > 0 && (
                    <div className="pt-2.5 border-t border-white/[0.06] space-y-1">
                      <span className="text-[11px] font-semibold text-zinc-400 inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" />
                        <span>Resgatado por:</span>
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {redemptions.map((r) => (
                          <span
                            key={`${pass.id}-${r.user_id}`}
                            className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[11px] text-zinc-200"
                          >
                            {r.full_name || r.email || 'Utilizador'}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
