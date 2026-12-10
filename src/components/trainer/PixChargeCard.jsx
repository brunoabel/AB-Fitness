import React, { useEffect, useMemo, useState } from 'react';
import { Trans } from 'react-i18next';
import { Check, Copy } from 'lucide-react';
import { reportChargePaid } from '../../services/trainerPixService';
import { buildPixPayload, formatReferenceMonth } from '../../utils/pixBrCode';
import { formatCurrencyCents } from './trainerBillingAndHabits';
import { isOverdueCharge } from './athleteTrainer';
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
 * `primary`: só a primeira cobrança da lista tem o botão branco. O aluno paga no app do banco (copia e cola ou QR) e avisa o PT com "Já paguei".
 */
export default function PixChargeCard({ charge, onReported, primary = true }) {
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
    <div className="py-3 space-y-3">
      <div>
        <div className="min-w-0">
          <p className="text-body text-white">
            {tr('trainer:pixCard.mensalidadeDe', { referenceMonth: formatReferenceMonth(String(charge.reference_month).slice(0, 10)) })}
          </p>
          <p className="font-display text-[28px] font-bold text-white tabular-nums leading-tight mt-1">{amount}</p>
          <p className={`text-[13px] mt-0.5 tabular-nums ${isOverdueCharge(charge) ? 'text-amber-300' : 'text-zinc-400'}`}>{dueLabel(charge.due_date)}</p>
        </div>
      </div>

      {error && <p className="text-[14px] text-rose-400" role="alert">{error}</p>}

      {reported ? (
        <p className="text-[14px] text-zinc-300 inline-flex items-center gap-1.5">
          <Trans i18nKey="trainer:pixCard.c0PagamentoInformadoVai" values={{ trainerFirst }} components={{ c0: <Check className="w-3.5 h-3.5 text-emerald-400" strokeWidth={2.25} /> }} />
        </p>
      ) : !payload ? (
        <p className="text-[14px] text-zinc-300">{tr('trainer:pixCard.aindaNaoCadastrouA', { trainerFirst })}</p>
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
              className={`w-full min-h-[54px] px-4 rounded-full font-semibold text-body inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${primary ? 'bg-primary hover:bg-primary-hover text-app' : 'glass-btn text-white'}`}
            >
              {copied ? <Check className="w-4 h-4" strokeWidth={2.25} /> : <Copy className="w-4 h-4" strokeWidth={2} />}
              {copied ? tr('trainer:pixCard.codigoCopiado') : tr('trainer:pixCard.copiarCodigoPix')}
            </button>
            <button
              type="button"
              onClick={() => { triggerHaptic(8); setShowQr((v) => !v); }}
              className="flex-1 min-h-[44px] px-3.5 rounded-full glass-btn text-white text-[14px] font-semibold cursor-pointer"
            >
              {showQr ? tr('trainer:pixCard.esconderQr') : tr('trainer:pixCard.verQr')}
            </button>
            <button
              type="button"
              onClick={handleReport}
              disabled={busy}
              className="flex-1 min-h-[44px] px-3.5 rounded-full glass-btn text-white text-[14px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {tr('trainer:pixCard.jaPaguei')}
            </button>
          </div>
          {copied && (
            <p className="text-[13px] text-zinc-400">{tr('trainer:pixCard.abraOAppDo')}</p>
          )}
        </>
      )}
    </div>
  );
}
