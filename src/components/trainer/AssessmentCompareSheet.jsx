import React, { useMemo, useState } from 'react';
import { useOverlay } from '../../hooks/useOverlay';
import { X } from 'lucide-react';
import { compareAssessments, formatSignedDelta } from './assessmentCompare';
import { triggerHaptic } from '../../utils/audio';
import { tr, decimalMark } from '../../i18n/tr.js';

const VIEW_LABELS = {
  get front() { return tr('profile:bodyData.frente'); },
  get side() { return tr('profile:bodyData.lado'); },
  get back() { return tr('profile:bodyData.costas'); }
};

const fmtDate = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString(tr('common:localeTag'), { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', '');
  } catch {
    return '';
  }
};

const fmtNum = (val, digits = 1) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  return n.toFixed(digits).replace('.', decimalMark());
};

/**
 * Comparador visual Antes / Depois entre duas avaliações físicas no padrão Apple Studio OLED.
 */
export default function AssessmentCompareSheet({ assessments = [], photoUrls = {}, athleteName = '', onClose }) {
  useOverlay(onClose);
  const ordered = useMemo(
    () => [...assessments].sort((a, b) => new Date(b.assessed_at || 0) - new Date(a.assessed_at || 0)),
    [assessments]
  );

  const [beforeId, setBeforeId] = useState(() => ordered[ordered.length - 1]?.id || '');
  const [afterId, setAfterId] = useState(() => ordered[0]?.id || '');
  const [selectedView, setSelectedView] = useState('front');
  const [zoomPhoto, setZoomPhoto] = useState(null);

  const beforeRow = useMemo(() => ordered.find((a) => a.id === beforeId) || ordered[ordered.length - 1] || null, [ordered, beforeId]);
  const afterRow = useMemo(() => ordered.find((a) => a.id === afterId) || ordered[0] || null, [ordered, afterId]);

  const diff = useMemo(() => compareAssessments(beforeRow, afterRow), [beforeRow, afterRow]);
  const activeView = diff.photoViews.includes(selectedView) ? selectedView : (diff.photoViews[0] || 'front');

  const beforePhotoUrl = beforeRow?.photos?.[activeView] ? photoUrls[beforeRow.photos[activeView]] : null;
  const afterPhotoUrl = afterRow?.photos?.[activeView] ? photoUrls[afterRow.photos[activeView]] : null;

  const deltaCards = [
    {
      label: tr('trainer:compare.peso'),
      pair: diff.weightKg,
      unit: ' kg',
      digits: 1,
      goodWhen: 'any'
    },
    {
      label: tr('trainer:compare.gordura'),
      pair: diff.bodyFatPct,
      unit: '%',
      digits: 1,
      goodWhen: 'down'
    },
    {
      label: tr('trainer:compare.massaMagra'),
      pair: diff.leanMassKg,
      unit: ' kg',
      digits: 1,
      goodWhen: 'up'
    },
    {
      label: tr('trainer:compare.massaGorda'),
      pair: diff.fatMassKg,
      unit: ' kg',
      digits: 1,
      goodWhen: 'down'
    }
  ].filter((item) => item.pair.before != null || item.pair.after != null);

  return (
    <div
      className="fixed inset-0 z-[105] bg-app flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={tr('trainer:compare.compararEvolucaoFisica')}
    >
      <header className="shrink-0 bg-black/85 backdrop-blur-2xl border-b border-white/[0.06] pt-[max(env(safe-area-inset-top,0px),12px)]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-2 pb-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-heading text-[20px] font-bold tracking-[-0.02em] text-white truncate">
              {tr('trainer:compare.compararEvolucao')}
            </h2>
            <p className="text-[12px] text-zinc-400 tabular-nums truncate mt-0.5">
              {athleteName ? `${athleteName} · ` : ''}
              {diff.daysBetween > 0 ? tr('trainer:compare.diasDeIntervalo', { daysBetween: diff.daysBetween }) : tr('trainer:compare.selecionaDuasDatas')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              onClose();
            }}
            aria-label={tr('trainer:compare.fecharComparador')}
            className="w-11 h-11 rounded-full glass-btn text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-5 pb-[calc(env(safe-area-inset-bottom,0px)+28px)] space-y-7">
          {/* Seletor Antes / Depois */}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400 block">
                {tr('trainer:compare.antes')}
              </span>
              <select
                value={beforeRow?.id || ''}
                onChange={(e) => {
                  triggerHaptic(6);
                  setBeforeId(e.target.value);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.09] text-base sm:text-[13px] font-medium text-white focus:outline-none focus:border-white/30 tabular-nums"
              >
                {ordered.map((row) => (
                  <option key={row.id} value={row.id} className="bg-zinc-950 text-white">
                    {fmtDate(row.assessed_at)}{row.weight_kg ? tr('trainer:compare.kg', { num: fmtNum(row.weight_kg) }) : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-400 block">
                {tr('trainer:compare.depois')}
              </span>
              <select
                value={afterRow?.id || ''}
                onChange={(e) => {
                  triggerHaptic(6);
                  setAfterId(e.target.value);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.09] text-base sm:text-[13px] font-medium text-white focus:outline-none focus:border-white/30 tabular-nums"
              >
                {ordered.map((row) => (
                  <option key={row.id} value={row.id} className="bg-zinc-950 text-white">
                    {fmtDate(row.assessed_at)}{row.weight_kg ? tr('trainer:compare.kg', { num: fmtNum(row.weight_kg) }) : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Grelha Monumental de Variações */}
          {deltaCards.length > 0 && (
            <section className="border-y border-white/[0.08] py-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
              {deltaCards.map(({ label, pair, unit, digits, goodWhen }) => {
                const deltaStr = formatSignedDelta(pair.delta, unit, digits);
                const isPositive =
                  pair.delta != null &&
                  ((goodWhen === 'down' && pair.delta < 0) || (goodWhen === 'up' && pair.delta > 0));
                return (
                  <div key={label} className="space-y-1">
                    <span className="text-[11px] font-medium text-zinc-400 block">{label}</span>
                    <div className="font-display text-[22px] font-bold tabular-nums leading-tight">
                      {deltaStr ? (
                        <span className={isPositive ? 'text-emerald-400' : 'text-white'}>
                          {deltaStr}
                        </span>
                      ) : (
                        <span className="text-zinc-500">N/D</span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      {pair.before != null ? `${fmtNum(pair.before, digits)}${unit}` : '-'} {' -> '}{' '}
                      {pair.after != null ? `${fmtNum(pair.after, digits)}${unit}` : '-'}
                    </p>
                  </div>
                );
              })}
            </section>
          )}

          {/* Comparação visual lado a lado das fotos privadas */}
          {diff.photoViews.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-section font-semibold text-white">
                  {tr('trainer:compare.comparacaoVisual')}
                </h3>
                <div className="flex items-center gap-1.5">
                  {diff.photoViews.map((view) => {
                    const active = activeView === view;
                    return (
                      <button
                        key={view}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          setSelectedView(view);
                        }}
                        className={`min-h-[44px] px-3 rounded-full text-[12px] font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'bg-white text-black'
                            : 'bg-white/[0.05] border border-white/[0.09] text-zinc-300 hover:text-white'
                        }`}
                      >
                        {VIEW_LABELS[view]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { tag: tr('profile:body.antes'), row: beforeRow, url: beforePhotoUrl },
                  { tag: tr('profile:body.depois'), row: afterRow, url: afterPhotoUrl }
                ].map((slot) => (
                  <div key={slot.tag} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400 tabular-nums px-0.5">
                      <span className="font-semibold text-zinc-200">{slot.tag}</span>
                      <span>{fmtDate(slot.row?.assessed_at)}</span>
                    </div>
                    {slot.url ? (
                      <button
                        type="button"
                        onClick={() => setZoomPhoto({ url: slot.url, label: `${slot.tag} · ${VIEW_LABELS[activeView]} (${fmtDate(slot.row?.assessed_at)})` })}
                        className="w-full aspect-[3/4] rounded-2xl overflow-hidden bg-zinc-950 border border-white/[0.08] cursor-pointer block"
                      >
                        <img src={slot.url} alt={`${slot.tag} ${VIEW_LABELS[activeView]}`} className="w-full h-full object-cover" />
                      </button>
                    ) : (
                      <div className="w-full aspect-[3/4] rounded-2xl bg-white/[0.02] border border-dashed border-white/[0.08] flex items-center justify-center text-[12px] text-zinc-500">
                        {tr('trainer:compare.semFoto', { value: VIEW_LABELS[activeView] })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Comparação de Perímetros em lista aberta */}
          {diff.circumferences.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="font-heading text-section font-semibold text-white">
                {tr('trainer:compare.perimetrosComparados')}
              </h3>
              <div className="divide-y divide-white/[0.06] border-y border-white/[0.08]">
                {diff.circumferences.map((c) => {
                  const deltaStr = formatSignedDelta(c.delta, ' cm', 1);
                  return (
                    <div key={c.key} className="py-2.5 flex items-center justify-between gap-3 text-[13px] tabular-nums">
                      <span className="text-zinc-200 font-medium">{c.label}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-zinc-400 text-[12px]">
                          {c.before != null ? `${fmtNum(c.before)}` : '-'} {'->'} {c.after != null ? `${fmtNum(c.after)} cm` : '-'}
                        </span>
                        {deltaStr && (
                          <span className="min-w-[66px] text-right font-semibold text-white">
                            {deltaStr}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>

      {zoomPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr('trainer:compare.fotoAmpliada')}
          onClick={() => setZoomPhoto(null)}
          className="fixed inset-0 z-[120] bg-black/92 backdrop-blur-md flex items-center justify-center px-4 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-[calc(env(safe-area-inset-bottom,0px)+16px)] overflow-y-auto"
        >
          <div onClick={(e) => e.stopPropagation()} className="relative w-full max-w-md space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span>{zoomPhoto.label}</span>
              <button
                type="button"
                onClick={() => setZoomPhoto(null)}
                aria-label={tr('trainer:compare.fecharFoto')}
                className="min-w-[44px] min-h-[44px] rounded-full hover:bg-white/[0.1] text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="w-full aspect-[3/4] rounded-2xl overflow-hidden bg-zinc-950">
              <img src={zoomPhoto.url} alt={zoomPhoto.label} className="w-full h-full object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
