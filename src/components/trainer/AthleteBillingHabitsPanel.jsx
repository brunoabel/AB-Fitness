import React, { useEffect, useMemo, useState } from 'react';
import { Trans } from 'react-i18next';
import { Check, CreditCard, ExternalLink, Target, X } from 'lucide-react';
import {
  buildBillingReminderWhatsAppUrl,
  computeEffectiveBillingStatus,
  computeHabitProgress,
  computeNextMonthlyDueDate,
  formatCurrencyCents,
  normalizeHabitTargets
} from './trainerBillingAndHabits';
import {
  getAthleteWeeklyRunsCount,
  markRosterPaid,
  setRosterHabitTargets,
  updateRosterBilling
} from '../../services/trainerProService';
import { triggerHaptic } from '../../utils/audio';
import PixChargeSection from './PixChargeSection';
import SectionError from './SectionError';
import { tr } from '../../i18n/tr.js';

const INPUT_CLASS =
  'w-full min-h-[44px] px-3 rounded-xl bg-white/[0.03] border border-white/[0.08] text-base sm:text-[13px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30 tabular-nums';

const STATUS_STYLE = {
  paid: 'text-emerald-400',
  due_soon: 'text-amber-300',
  overdue: 'text-rose-400',
  paused: 'text-zinc-400',
  unconfigured: 'text-zinc-400'
};

const fmtDate = (iso) => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(String(iso))) return null;
  const [y, m, d] = String(iso).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
};

/**
 * Painel editorial OLED de Mensalidade & Cobrança + Metas de Hábitos 360° do atleta no Trainer Hub.
 */
export default function AthleteBillingHabitsPanel({
  athleteId,
  athleteName = '',
  member = null,
  loadError = null,
  onRetry,
  biometrics = null,
  onBillingUpdated
}) {
  const [billingOverride, setBillingOverride] = useState(null);
  const [habitsOverride, setHabitsOverride] = useState(null);
  const [runsData, setRunsData] = useState({ athleteId: null, count: 0 });

  const [editingBilling, setEditingBilling] = useState(false);
  const [planName, setPlanName] = useState('');
  const [feeValue, setFeeValue] = useState('');
  const [currency, setCurrency] = useState('EUR');
  const [dueDay, setDueDay] = useState('');
  const [nextDueDate, setNextDueDate] = useState('');
  const [billingStatus, setBillingStatus] = useState('paid');
  const [savingBilling, setSavingBilling] = useState(false);

  const [editingHabits, setEditingHabits] = useState(false);
  const [waterMl, setWaterMl] = useState('');
  const [stepsDaily, setStepsDaily] = useState('');
  const [runsWeekly, setRunsWeekly] = useState('');
  const [sleepHours, setSleepHours] = useState('');
  const [savingHabits, setSavingHabits] = useState(false);
  const [actionError, setActionError] = useState('');
  const [savedFlash, setSavedFlash] = useState('');
  const [pixOpen, setPixOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    const requestedId = athleteId;
    getAthleteWeeklyRunsCount(requestedId)
      .then((res) => {
        if (alive) {
          setRunsData({ athleteId: requestedId, count: res?.data ?? 0 });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [athleteId]);

  const activeBilling = useMemo(
    () => (billingOverride?.athleteId === athleteId ? billingOverride.data : (member || {})),
    [billingOverride, athleteId, member]
  );
  const activeHabits = useMemo(
    () => (habitsOverride?.athleteId === athleteId ? habitsOverride.data : (member?.habit_targets || {})),
    [habitsOverride, athleteId, member]
  );
  const weeklyRuns = runsData.athleteId === athleteId ? runsData.count : 0;

  const billingInfo = useMemo(() => computeEffectiveBillingStatus(activeBilling), [activeBilling]);
  const feeDisplay = formatCurrencyCents(activeBilling.monthly_fee_cents, activeBilling.currency || 'EUR');
  const dueDisplay = fmtDate(activeBilling.next_due_date);
  const pixEnabled = activeBilling.currency === 'BRL' && Number(activeBilling.monthly_fee_cents) > 0;

  const sleepHoursActual = useMemo(() => {
    const sec = Number(biometrics?.sleep_duration_seconds);
    return Number.isFinite(sec) && sec > 0 ? Math.round((sec / 3600) * 10) / 10 : null;
  }, [biometrics]);

  const habitItems = useMemo(
    () =>
      computeHabitProgress({
        targets: activeHabits,
        actuals: {
          steps: biometrics?.steps ?? null,
          sleepHours: sleepHoursActual,
          runsWeekly: weeklyRuns
        }
      }),
    [activeHabits, biometrics, sleepHoursActual, weeklyRuns]
  );

  const openBillingEditor = () => {
    triggerHaptic(8);
    setActionError('');
    setPlanName(activeBilling.plan_name || '');
    setFeeValue(
      activeBilling.monthly_fee_cents != null
        ? (Number(activeBilling.monthly_fee_cents) / 100).toFixed(2).replace(/\.00$/, '').replace('.', ',')
        : ''
    );
    setCurrency(activeBilling.currency || 'EUR');
    setDueDay(activeBilling.billing_due_day ? String(activeBilling.billing_due_day) : '');
    setNextDueDate(activeBilling.next_due_date ? String(activeBilling.next_due_date).slice(0, 10) : '');
    setBillingStatus(activeBilling.billing_status || 'paid');
    setEditingBilling((v) => !v);
  };

  const openHabitsEditor = () => {
    triggerHaptic(8);
    setActionError('');
    const norm = normalizeHabitTargets(activeHabits);
    setWaterMl(norm.water_ml != null ? String(norm.water_ml) : '');
    setStepsDaily(norm.steps_daily != null ? String(norm.steps_daily) : '');
    setRunsWeekly(norm.runs_weekly != null ? String(norm.runs_weekly) : '');
    setSleepHours(norm.sleep_hours != null ? String(norm.sleep_hours) : '');
    setEditingHabits((v) => !v);
  };

  const flashMsg = (msg) => {
    setSavedFlash(msg);
    setTimeout(() => setSavedFlash(''), 2500);
  };

  const handleSaveBilling = async (e) => {
    e.preventDefault();
    if (savingBilling) return;
    setActionError('');
    const parsedFee = feeValue.trim()
      ? Math.round(Number(feeValue.replace(',', '.')) * 100)
      : null;
    if (feeValue.trim() && (!Number.isFinite(parsedFee) || parsedFee < 0)) {
      setActionError(tr('trainer:billing.indicaUmValorMensal'));
      return;
    }
    const parsedDueDay = dueDay.trim() ? Number(dueDay) : null;

    setSavingBilling(true);
    triggerHaptic(10);
    const { error } = await updateRosterBilling(athleteId, {
      planName,
      monthlyFeeCents: parsedFee,
      currency,
      billingDueDay: parsedDueDay,
      billingStatus,
      nextDueDate: nextDueDate || null
    });
    setSavingBilling(false);
    if (error) {
      setActionError(error);
      return;
    }

    setBillingOverride({
      athleteId,
      data: {
        ...activeBilling,
        plan_name: planName.trim() || null,
        monthly_fee_cents: parsedFee,
        currency,
        billing_due_day: parsedDueDay,
        billing_status: billingStatus,
        next_due_date: nextDueDate || null
      }
    });
    setEditingBilling(false);
    flashMsg(tr('trainer:billing.planoGuardado'));
    onBillingUpdated?.();
  };

  const handleMarkPaid = async () => {
    if (savingBilling) return;
    setSavingBilling(true);
    setActionError('');
    triggerHaptic(12);
    const nextDate = computeNextMonthlyDueDate(activeBilling.billing_due_day);
    const { error } = await markRosterPaid(athleteId, nextDate);
    setSavingBilling(false);
    if (error) {
      setActionError(error);
      return;
    }
    setBillingOverride({
      athleteId,
      data: {
        ...activeBilling,
        billing_status: 'paid',
        last_paid_at: new Date().toISOString(),
        next_due_date: nextDate
      }
    });
    flashMsg(tr('trainer:billing.pagamentoRegistado'));
    onBillingUpdated?.();
  };

  const handlePixPaid = (nextDate) => {
    setBillingOverride({
      athleteId,
      data: {
        ...activeBilling,
        billing_status: 'paid',
        last_paid_at: new Date().toISOString(),
        next_due_date: nextDate
      }
    });
    onBillingUpdated?.();
  };

  const handleSaveHabits = async (e) => {
    e.preventDefault();
    if (savingHabits) return;
    setSavingHabits(true);
    setActionError('');
    triggerHaptic(10);
    const { data, error } = await setRosterHabitTargets(athleteId, {
      water_ml: waterMl,
      steps_daily: stepsDaily,
      runs_weekly: runsWeekly,
      sleep_hours: sleepHours
    });
    setSavingHabits(false);
    if (error) {
      setActionError(error);
      return;
    }
    setHabitsOverride({ athleteId, data: data || {} });
    setEditingHabits(false);
    flashMsg(tr('trainer:billing.metasAtualizadas'));
    onBillingUpdated?.();
  };

  const whatsappReminderUrl = buildBillingReminderWhatsAppUrl({
    athleteName,
    planName: activeBilling.plan_name,
    feeCents: activeBilling.monthly_fee_cents,
    currency: activeBilling.currency || 'EUR',
    nextDueDate: activeBilling.next_due_date
  });

  // Sem a linha do vínculo não se sabe o plano: mostrar "Sem plano" (e deixar editar por cima) seria errado
  if (loadError) {
    return <SectionError message={tr('trainer:common.falhaMensalidade')} onRetry={onRetry} />;
  }

  return (
    <section className="space-y-6 pt-2 border-t border-white/[0.08]">
      {actionError && (
        <p className="text-[12px] text-rose-400" role="alert">
          {actionError}
        </p>
      )}
      {savedFlash && (
        <p className="text-[12px] font-semibold text-emerald-400 inline-flex items-center gap-1" role="status">
          <Check className="w-3.5 h-3.5" strokeWidth={2.25} />
          <span>{savedFlash}</span>
        </p>
      )}

      {/* 1. PLANO & MENSALIDADE */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-heading text-section font-semibold text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
              <span>{tr('trainer:billing.planoEMensalidade')}</span>
            </h3>
            <p className="text-[12px] text-zinc-400 mt-0.5 tabular-nums flex items-center gap-1.5 flex-wrap">
              <span className={`font-semibold ${STATUS_STYLE[billingInfo.status] || 'text-zinc-300'}`}>
                {billingInfo.label}
              </span>
              {activeBilling.plan_name && <span>· {activeBilling.plan_name}</span>}
              {feeDisplay && <span className="text-zinc-200 font-medium">{tr('trainer:billing.mes', { feeDisplay })}</span>}
              {dueDisplay && <span>{tr('trainer:billing.vence', { dueDisplay })}</span>}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {(billingInfo.status === 'overdue' || billingInfo.status === 'due_soon') && !(pixEnabled && pixOpen) && (
              <>
                <button
                  type="button"
                  onClick={handleMarkPaid}
                  disabled={savingBilling}
                  className="min-h-[44px] px-3.5 rounded-full bg-primary hover:bg-primary-hover text-app text-[12px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {tr('trainer:billing.marcarPago')}
                </button>
                <a
                  href={whatsappReminderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-3.5 rounded-full glass-btn text-zinc-100 text-[12px] font-semibold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>{tr('trainer:billing.lembrar')}</span>
                </a>
              </>
            )}
            <button
              type="button"
              onClick={openBillingEditor}
              className="min-h-[44px] px-3.5 rounded-full glass-btn text-zinc-200 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              {editingBilling ? <X className="w-3.5 h-3.5" /> : null}
              <span>{editingBilling ? tr('trainer:billing.fechar') : (billingInfo.configured ? tr('trainer:billing.editarPlano') : tr('trainer:billing.configurar'))}</span>
            </button>
          </div>
        </div>

        {editingBilling && (
          <form onSubmit={handleSaveBilling} className="p-4 rounded-2xl bg-[#07090E] border border-white/[0.09] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="space-y-1 sm:col-span-2">
                <span className="text-[11px] text-zinc-400 block">{tr('trainer:billing.nomeDoPlano')}</span>
                <input
                  type="text"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder={tr('trainer:billing.exConsultoriaOnline')}
                  className={INPUT_CLASS}
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-zinc-400 block">{tr('trainer:billing.moeda')}</span>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={INPUT_CLASS}>
                  <option value="EUR" className="bg-zinc-950 text-white">{tr('trainer:billing.eur')}</option>
                  <option value="BRL" className="bg-zinc-950 text-white">{tr('trainer:billing.brlR')}</option>
                  <option value="USD" className="bg-zinc-950 text-white">{tr('trainer:billing.usd')}</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] text-zinc-400 block">{tr('trainer:billing.valorMensal')}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={feeValue}
                  onChange={(e) => setFeeValue(e.target.value)}
                  placeholder="120"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-zinc-400 block">{tr('trainer:billing.diaCobr131')}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  placeholder="5"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-zinc-400 block">{tr('trainer:billing.proxVencimento')}</span>
                <input
                  type="date"
                  value={nextDueDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-zinc-400 block">{tr('trainer:billing.estado')}</span>
                <select value={billingStatus} onChange={(e) => setBillingStatus(e.target.value)} className={INPUT_CLASS}>
                  <option value="paid" className="bg-zinc-950 text-white">{tr('trainer:billing.emDia')}</option>
                  <option value="due_soon" className="bg-zinc-950 text-white">{tr('trainer:billing.aVencer')}</option>
                  <option value="overdue" className="bg-zinc-950 text-white">{tr('trainer:billing.emAtraso')}</option>
                  <option value="paused" className="bg-zinc-950 text-white">{tr('trainer:billing.pausado')}</option>
                </select>
              </label>
            </div>

            <button
              type="submit"
              disabled={savingBilling}
              className="w-full min-h-[46px] rounded-full bg-primary hover:bg-primary-hover text-app font-bold text-[13px] cursor-pointer disabled:opacity-50 transition-colors"
            >
              {savingBilling ? tr('trainer:billing.aGuardar') : tr('trainer:billing.guardarPlano')}
            </button>
          </form>
        )}

        {pixEnabled && (
          <PixChargeSection
            athleteId={athleteId}
            athleteName={athleteName}
            billing={activeBilling}
            onOpenChargeChange={setPixOpen}
            onPaid={handlePixPaid}
          />
        )}
      </div>

      {/* 2. METAS DE HÁBITOS 360° */}
      <div className="space-y-3 pt-2 border-t border-white/[0.08]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-heading text-section font-semibold text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
              <span>{tr('trainer:billing.metasForaDoGinasio')}</span>
            </h3>
            <p className="text-[12px] text-zinc-500 mt-0.5">
              {tr('trainer:billing.hidratacaoPassosCorridasSemanais')}
            </p>
          </div>

          <button
            type="button"
            onClick={openHabitsEditor}
            className="min-h-[44px] px-3.5 rounded-full glass-btn text-zinc-200 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            {editingHabits ? <X className="w-3.5 h-3.5" /> : null}
            <span>{editingHabits ? tr('trainer:billing.fechar') : tr('trainer:billing.definirMetas')}</span>
          </button>
        </div>

        {editingHabits && (
          <form onSubmit={handleSaveHabits} className="p-4 rounded-2xl bg-[#07090E] border border-white/[0.09] space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] text-zinc-400 block">{tr('trainer:billing.aguaMlDia')}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={waterMl}
                  onChange={(e) => setWaterMl(e.target.value)}
                  placeholder="3000"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-zinc-400 block">{tr('trainer:billing.passosDia')}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={stepsDaily}
                  onChange={(e) => setStepsDaily(e.target.value)}
                  placeholder="8000"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-zinc-400 block">{tr('trainer:billing.corridasSem')}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={runsWeekly}
                  onChange={(e) => setRunsWeekly(e.target.value)}
                  placeholder="2"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-zinc-400 block">{tr('trainer:billing.sonoHNoite')}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={sleepHours}
                  onChange={(e) => setSleepHours(e.target.value)}
                  placeholder="7.5"
                  className={INPUT_CLASS}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={savingHabits}
              className="w-full min-h-[46px] rounded-full bg-primary hover:bg-primary-hover text-app font-bold text-[13px] cursor-pointer disabled:opacity-50 transition-colors"
            >
              {savingHabits ? tr('trainer:billing.aGuardar') : tr('trainer:billing.guardarMetas')}
            </button>
          </form>
        )}

        {habitItems.length === 0 ? (
          <p className="py-3 border-y border-white/[0.06] text-[13px] text-zinc-400">
            {tr('trainer:billing.semMetasDiariasDefinidas')}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-y border-white/[0.08] py-3">
            {habitItems.map((item) => (
              <div key={item.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-[12px] tabular-nums">
                  <span className="font-semibold text-zinc-200">{item.label}</span>
                  <span className="text-zinc-400">
                    <Trans i18nKey="trainer:billing.alvoC0C0" values={{ targetText: item.targetText }} components={{ c0: <strong className="text-white" /> }} />
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      item.met ? 'bg-emerald-400' : item.pct != null ? 'bg-white' : 'bg-white/25'
                    }`}
                    style={{ width: `${item.pct != null ? Math.max(4, item.pct) : 0}%` }}
                  />
                </div>
                <span className="block text-[11px] text-zinc-500 tabular-nums">{item.actualText}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
