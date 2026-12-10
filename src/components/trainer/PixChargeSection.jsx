import React, { useEffect, useMemo, useState } from 'react';
import { Check, ExternalLink, QrCode } from 'lucide-react';
import { useAuth } from '../../context';
import {
  cancelCharge,
  confirmChargePaid,
  createCharge,
  getMyPixSettings,
  listAthleteCharges,
  savePixSettings
} from '../../services/trainerPixService';
import {
  PIX_KEY_TYPES,
  buildPixChargeWhatsAppUrl,
  buildPixPayload,
  formatReferenceMonth
} from '../../utils/pixBrCode';
import { computeNextMonthlyDueDate, formatCurrencyCents } from './trainerBillingAndHabits';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';
import { friendlyError } from '../ui/friendlyError';
import SectionError from './SectionError';

// Pix só existe no Brasil: os textos desta secção são sempre PT-BR.
const KEY_TYPE_LABEL = { cpf: 'CPF', cnpj: 'CNPJ', get phone() { return tr('trainer:pix.celular'); }, email: 'E-mail', get evp() { return tr('trainer:pix.aleatoria'); } };
const KEY_PLACEHOLDER = {
  cpf: '000.000.000-00',
  cnpj: '00.000.000/0000-00',
  phone: '(11) 98765-4321',
  email: 'voce@email.com',
  evp: '123e4567-e89b-12d3-a456-426614174000'
};

const INPUT_CLASS =
  'w-full min-h-[44px] px-3 rounded-xl bg-white/[0.03] border border-white/[0.08] text-base sm:text-[13px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30';

const fmtDay = (iso) => {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}` : '';
};

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const maskKey = (type, key) => {
  if (!key) return '';
  if (type === 'cpf') return `***.${key.slice(3, 6)}.${key.slice(6, 9)}-**`;
  if (type === 'evp') return `${key.slice(0, 8)}...`;
  return key;
};

/**
 * Pix do PT dentro de "Plano e mensalidade" (só mensalidades em BRL).
 * O aluno paga do próprio banco para a chave do PT; o PT confirma o recebimento aqui.
 */
export default function PixChargeSection({ athleteId, athleteName = '', billing = {}, onPaid, onOpenChargeChange }) {
  const { user } = useAuth();
  const trainerId = user?.id;
  const [settings, setSettings] = useState(undefined); // undefined = a carregar
  const [charges, setCharges] = useState({ athleteId: null, list: [] });
  const [editingKey, setEditingKey] = useState(false);
  const [keyType, setKeyType] = useState('cpf');
  const [pixKey, setPixKey] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [receiverCity, setReceiverCity] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    const requested = athleteId;
    Promise.all([getMyPixSettings(trainerId), listAthleteCharges(trainerId, requested)]).then(([settingsRes, chargesRes]) => {
      if (!alive) return;
      setLoadFailed(Boolean(settingsRes.error || chargesRes.error));
      setSettings(settingsRes.data);
      setCharges({ athleteId: requested, list: chargesRes.data || [] });
    });
    return () => { alive = false; };
  }, [trainerId, athleteId, attempt]);

  const list = charges.athleteId === athleteId ? charges.list : [];
  const openCharge = list.find((c) => c.status === 'pending' || c.status === 'reported') || null;
  const lastPaid = list.find((c) => c.status === 'paid') || null;

  useEffect(() => {
    onOpenChargeChange?.(Boolean(openCharge));
  }, [openCharge, onOpenChargeChange]);

  const payload = useMemo(() => {
    if (!openCharge || !settings) return '';
    try {
      return buildPixPayload({
        pixKey: settings.pix_key,
        receiverName: settings.receiver_name,
        receiverCity: settings.receiver_city,
        amountCents: openCharge.amount_cents,
        txid: openCharge.txid
      });
    } catch {
      return '';
    }
  }, [openCharge, settings]);

  const showFlash = (msg) => {
    setFlash(msg);
    setTimeout(() => setFlash(''), 2500);
  };

  const run = async (fn) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  const openKeyEditor = () => {
    triggerHaptic(8);
    setError('');
    setKeyType(settings?.key_type || 'cpf');
    setPixKey(settings?.pix_key || '');
    setReceiverName(settings?.receiver_name || user?.user_metadata?.full_name || '');
    setReceiverCity(settings?.receiver_city || '');
    setEditingKey(true);
  };

  const handleSaveKey = (e) => {
    e.preventDefault();
    run(async () => {
      const { data, error: err } = await savePixSettings({ trainerId, keyType, pixKey, receiverName, receiverCity });
      if (err) {
        setError(friendlyError(err));
        return;
      }
      triggerHaptic(10);
      setSettings(data);
      setEditingKey(false);
      showFlash(tr('trainer:pix.chaveSalva'));
    });
  };

  const handleCreate = () =>
    run(async () => {
      triggerHaptic(10);
      const { data, error: err } = await createCharge({
        athleteId,
        amountCents: billing.monthly_fee_cents,
        dueDate: billing.next_due_date ? String(billing.next_due_date).slice(0, 10) : todayIso()
      });
      if (err) {
        setError(friendlyError(err));
        return;
      }
      setCharges({ athleteId, list: [data, ...list.filter((c) => c.id !== data?.id)] });
      showFlash(tr('trainer:pix.cobrancaCriadaOAluno'));
    });

  const handleConfirm = () =>
    run(async () => {
      triggerHaptic(12);
      const due = String(openCharge.due_date).slice(0, 10);
      const dueDay = billing.billing_due_day || Number(due.slice(8, 10));
      const nextDue = computeNextMonthlyDueDate(dueDay, new Date(`${due}T12:00:00Z`));
      const { error: err } = await confirmChargePaid(openCharge.id, nextDue);
      if (err) {
        setError(friendlyError(err));
        return;
      }
      setCharges({
        athleteId,
        list: list.map((c) => (c.id === openCharge.id ? { ...c, status: 'paid', paid_at: new Date().toISOString() } : c))
      });
      onPaid?.(nextDue);
      showFlash(tr('trainer:pix.recebimentoConfirmado'));
    });

  const handleCancel = () =>
    run(async () => {
      triggerHaptic(8);
      const { error: err } = await cancelCharge(openCharge.id);
      if (err) {
        setError(friendlyError(err));
        return;
      }
      setCharges({ athleteId, list: list.map((c) => (c.id === openCharge.id ? { ...c, status: 'cancelled' } : c)) });
    });

  const handleCopy = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      triggerHaptic(8);
      showFlash(tr('trainer:pix.codigoPixCopiado'));
    } catch {
      setError(tr('trainer:pix.naoFoiPossivelCopiar'));
    }
  };

  if (settings === undefined || !trainerId) return null;
  if (loadFailed) {
    return (
      <SectionError
        message={tr('trainer:common.falhaPix')}
        onRetry={() => setAttempt((n) => n + 1)}
        className="pt-3 border-t border-white/[0.06]"
      />
    );
  }

  const amountLabel = openCharge ? formatCurrencyCents(openCharge.amount_cents, 'BRL') : null;
  const whatsappUrl = openCharge && payload
    ? buildPixChargeWhatsAppUrl({
        athleteName,
        amountLabel,
        referenceMonth: String(openCharge.reference_month).slice(0, 10),
        payload
      })
    : null;

  return (
    <div className="space-y-2.5 pt-3 border-t border-white/[0.06]">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12px] font-semibold text-zinc-200 inline-flex items-center gap-1.5">
          <QrCode className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
          {tr('trainer:pix.pix')}
        </span>
        {settings && !editingKey && (
          <button
            type="button"
            onClick={openKeyEditor}
            className="text-[11px] text-zinc-500 hover:text-zinc-300 cursor-pointer truncate max-w-[60%]"
          >
            {tr('trainer:pix.alterar', { value: KEY_TYPE_LABEL[settings.key_type], maskKey: maskKey(settings.key_type, settings.pix_key) })}
          </button>
        )}
      </div>

      {error && <p className="text-[12px] text-rose-400" role="alert">{error}</p>}
      {flash && (
        <p className="text-[12px] font-semibold text-emerald-400 inline-flex items-center gap-1" role="status">
          <Check className="w-3.5 h-3.5" strokeWidth={2.25} />
          <span>{flash}</span>
        </p>
      )}

      {editingKey ? (
        <form onSubmit={handleSaveKey} className="p-4 rounded-2xl bg-[#07090E] border border-white/[0.09] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] text-zinc-400 block">{tr('trainer:pix.tipoDeChave')}</span>
              <select value={keyType} onChange={(e) => setKeyType(e.target.value)} className={INPUT_CLASS}>
                {PIX_KEY_TYPES.map((t) => (
                  <option key={t} value={t} className="bg-zinc-950 text-white">{KEY_TYPE_LABEL[t]}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[11px] text-zinc-400 block">{tr('trainer:pix.chavePix')}</span>
              <input
                type="text"
                value={pixKey}
                onChange={(e) => setPixKey(e.target.value)}
                placeholder={KEY_PLACEHOLDER[keyType]}
                autoCapitalize="none"
                autoCorrect="off"
                className={INPUT_CLASS}
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[11px] text-zinc-400 block">{tr('trainer:pix.nomeDeQuemRecebe')}</span>
              <input
                type="text"
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                maxLength={40}
                placeholder={tr('trainer:pix.comoApareceNoSeu')}
                className={INPUT_CLASS}
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-zinc-400 block">{tr('trainer:pix.cidade')}</span>
              <input
                type="text"
                value={receiverCity}
                onChange={(e) => setReceiverCity(e.target.value)}
                maxLength={30}
                placeholder={tr('trainer:pix.saoPaulo')}
                className={INPUT_CLASS}
              />
            </label>
          </div>
          <p className="text-[11px] text-zinc-500 leading-snug">
            {tr('trainer:pix.oAlunoPagaDireto')}
          </p>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 min-h-[46px] rounded-full bg-primary hover:bg-primary-hover text-app font-bold text-[13px] cursor-pointer disabled:opacity-50"
            >
              {busy ? tr('trainer:pix.salvando') : tr('trainer:pix.salvarChavePix')}
            </button>
            <button
              type="button"
              onClick={() => setEditingKey(false)}
              className="min-h-[46px] px-4 rounded-full glass-btn text-zinc-200 text-[13px] font-semibold cursor-pointer"
            >
              {tr('trainer:pix.fechar')}
            </button>
          </div>
        </form>
      ) : !settings ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] text-zinc-400 leading-snug">{tr('trainer:pix.recebaAMensalidadeDireto')}</p>
          <button
            type="button"
            onClick={openKeyEditor}
            className="min-h-[44px] px-3.5 rounded-full glass-btn text-zinc-100 text-[12px] font-semibold cursor-pointer shrink-0"
          >
            {tr('trainer:pix.cadastrarChave')}
          </button>
        </div>
      ) : openCharge ? (
        <div className="space-y-2.5">
          <p className="text-[12px] text-zinc-400 tabular-nums flex flex-wrap items-center gap-x-1.5">
            <span className={openCharge.status === 'reported' ? 'font-semibold text-white' : 'font-semibold text-zinc-300'}>
              {openCharge.status === 'reported' ? tr('trainer:pix.alunoInformouQuePagou') : tr('trainer:pix.aguardandoPagamento')}
            </span>
            <span>· {formatReferenceMonth(String(openCharge.reference_month).slice(0, 10))}</span>
            <span className="text-zinc-200 font-medium">· {amountLabel}</span>
            <span>{tr('trainer:pix.vence', { day: fmtDay(openCharge.due_date) })}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleConfirm}
              disabled={busy}
              className="min-h-[44px] px-3.5 rounded-full bg-primary hover:bg-primary-hover text-app text-[12px] font-bold cursor-pointer disabled:opacity-50"
            >
              {tr('trainer:pix.confirmarRecebimento')}
            </button>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 rounded-full glass-btn text-zinc-100 text-[12px] font-semibold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{tr('trainer:pix.enviarPix')}</span>
              </a>
            )}
          </div>
          <div className="flex items-center gap-3 text-[11px] text-zinc-500">
            {payload && (
              <button type="button" onClick={handleCopy} className="hover:text-zinc-300 cursor-pointer">
                {tr('trainer:pix.copiarCodigo')}
              </button>
            )}
            <button type="button" onClick={handleCancel} disabled={busy} className="hover:text-rose-300 cursor-pointer disabled:opacity-50">
              {tr('trainer:pix.cancelarCobranca')}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] text-zinc-500 tabular-nums">
            {lastPaid?.paid_at ? tr('trainer:pix.ultimoPixConfirmadoEm', { day: fmtDay(lastPaid.paid_at) }) : tr('trainer:pix.nenhumaCobrancaEmAberto')}
          </p>
          <button
            type="button"
            onClick={handleCreate}
            disabled={busy}
            className="min-h-[44px] px-3.5 rounded-full glass-btn text-zinc-100 text-[12px] font-semibold cursor-pointer shrink-0 disabled:opacity-50"
          >
            {tr('trainer:pix.gerarCobranca')}
          </button>
        </div>
      )}
    </div>
  );
}
