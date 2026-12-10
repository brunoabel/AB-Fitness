import React, { useEffect, useMemo, useState } from 'react';
import { Trans } from 'react-i18next';
import { Check, Copy, QrCode } from 'lucide-react';
import { reportChargePaid } from '../../services/trainerPixService';
import { buildPixPayload, formatReferenceMonth } from '../../utils/pixBrCode';
import { formatCurrencyCents } from './trainerBillingAndHabits';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';

// Pix só existe no Brasil: os textos deste cartão são sempre PT-BR.
const fmtDay = (iso) => {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}` : '';
};

function dueLabel(dueIso) {
  const m = String(dueIso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '';
  const due = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((due - today) / 86400000);
  if (days === 0) return tr('trainer:pixCard.venceHoje');
  if (days > 0) return `Vence ${fmtDay(dueIso)}`;
  return days === -1 ? tr('trainer:pixCard.venceuOntem') : tr('trainer:pixCard.venceuHaDias', { value: Math.abs(days) });
}

/**
 * Mensalidade do PT por Pix no ecrã do aluno. Só informa: o treino nunca depende do pagamento.
 * O aluno paga no app do banco (copia e cola ou QR) e avisa o PT com "Já paguei".
 */
export default function PixChargeCard({ charge, onReported }) {
  const [showQr, setShowQr] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const payload = useMemo(() => {
    if (!charge?.pix_key) return '';
    try {
      return buildPixPayload({
        pixKey: charge.pix_key,
        receiverName: charge.receiver_name,
        receiverCity: charge.receiver_city,
        amountCents: charge.amount_cents,
        txid: charge.txid
      });
    } catch {
      return '';
    }
  }, [charge]);

  useEffect(() => {
    if (!showQr || !payload) return undefined;
    let alive = true;
    import('qrcode')
      .then((mod) => (mod.default || mod).toDataURL(payload, { margin: 1, width: 240, errorCorrectionLevel: 'M' }))
      .then((url) => { if (alive) setQrUrl(url); })
      .catch(() => { if (alive) setError(tr('trainer:pixCard.naoFoiPossivelGerar')); });
    return () => { alive = false; };
  }, [showQr, payload]);

  if (!charge) return null;

  const trainerFirst = String(charge.trainer_name || '').trim().split(/\s+/)[0] || tr('system:trainer.yourPt');
  const amount = formatCurrencyCents(charge.amount_cents, 'BRL');
  const reported = charge.status === 'reported';

  const handleCopy = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      triggerHaptic(10);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setShowQr(true);
    }
  };

  const handleReport = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    triggerHaptic(10);
    const { error: err } = await reportChargePaid(charge.id);
    setBusy(false);
    if (err) {
      setError(tr('trainer:pixCard.naoFoiPossivelAvisar'));
      return;
    }
    onReported?.(charge.id);
  };

  return (
    <div className="px-4 py-3.5 rounded-3xl bg-gradient-to-b from-[#0E131D] via-[#080A0F] to-[#050608] border border-white/[0.08] border-t-white/[0.14] space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-micro uppercase tracking-wider text-zinc-400 truncate">
            {tr('trainer:pixCard.mensalidadeDe', { referenceMonth: formatReferenceMonth(String(charge.reference_month).slice(0, 10)) })}
          </p>
          <p className="text-[22px] font-semibold text-white tabular-nums leading-tight mt-1">{amount}</p>
          <p className="text-[12px] text-zinc-400 mt-0.5 tabular-nums">
            {charge.trainer_name || tr('trainer:pixCard.seuPt')} · {dueLabel(charge.due_date)}
          </p>
        </div>
        <QrCode className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" strokeWidth={1.75} />
      </div>

      {error && <p className="text-[12px] text-rose-400" role="alert">{error}</p>}

      {reported ? (
        <p className="text-[12px] text-zinc-300 inline-flex items-center gap-1.5">
          <Trans i18nKey="trainer:pixCard.c0PagamentoInformadoVai" values={{ trainerFirst }} components={{ c0: <Check className="w-3.5 h-3.5 text-emerald-400" strokeWidth={2.25} /> }} />
        </p>
      ) : !payload ? (
        <p className="text-[12px] text-zinc-400">{tr('trainer:pixCard.aindaNaoCadastrouA', { trainerFirst })}</p>
      ) : (
        <>
          {showQr && (
            <div className="flex justify-center">
              {qrUrl ? (
                <img
                  src={qrUrl}
                  alt={tr('trainer:pixCard.qrCodePix')}
                  width={200}
                  height={200}
                  className="w-[200px] h-[200px] rounded-2xl bg-white p-2"
                />
              ) : (
                <div className="w-[200px] h-[200px] rounded-2xl bg-white/[0.04]" />
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[44px] px-4 rounded-full bg-primary hover:bg-zinc-200 text-app font-semibold text-[13px] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copied ? <Check className="w-4 h-4" strokeWidth={2.25} /> : <Copy className="w-4 h-4" strokeWidth={2} />}
              {copied ? tr('trainer:pixCard.codigoCopiado') : tr('trainer:pixCard.copiarCodigoPix')}
            </button>
            <button
              type="button"
              onClick={() => { triggerHaptic(8); setShowQr((v) => !v); }}
              className="min-h-[44px] px-3.5 rounded-full glass-btn text-zinc-100 text-[12px] font-semibold cursor-pointer"
            >
              {showQr ? tr('trainer:pixCard.esconderQr') : tr('trainer:pixCard.verQr')}
            </button>
            <button
              type="button"
              onClick={handleReport}
              disabled={busy}
              className="min-h-[44px] px-3.5 rounded-full glass-btn text-zinc-100 text-[12px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {tr('trainer:pixCard.jaPaguei')}
            </button>
          </div>
          {copied && (
            <p className="text-[11px] text-zinc-500">{tr('trainer:pixCard.abraOAppDo')}</p>
          )}
        </>
      )}
    </div>
  );
}
