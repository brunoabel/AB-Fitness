import React, { useMemo, useState } from 'react';
import { useOverlay } from '../../hooks/useOverlay';
import { useScreenDialog } from '../../hooks/useScreenDialog';
import { X, Search, Check, Users } from 'lucide-react';
import { assignTemplateToAthletes } from '../../services/trainerService';
import {
  WEEKDAY_OPTIONS,
  EXPIRY_WEEKS_OPTIONS,
  sanitizeScheduledDays,
  computeExpiryIso
} from './trainerAnalytics';
import { triggerHaptic } from '../../utils/audio';
import { tr } from '../../i18n/tr.js';
import { friendlyError } from '../ui/friendlyError';

/** Folha para atribuir um modelo a vários atletas em lote (filtrável por nome ou etiqueta). */
export default function BulkAssignModal({ trainerId, template, roster = [], onClose, onAssigned }) {
  useOverlay(onClose);
  const dialogRef = useScreenDialog(onClose);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState(null);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [scheduledDays, setScheduledDays] = useState([]);
  const [expiryWeeks, setExpiryWeeks] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const allTags = useMemo(
    () => Array.from(new Set(roster.flatMap((a) => a.tags || []))).sort(),
    [roster]
  );

  const visibleAthletes = useMemo(
    () =>
      roster.filter((a) => {
        if (search && !(a.full_name || '').toLowerCase().includes(search.toLowerCase())) return false;
        if (tagFilter && !(a.tags || []).includes(tagFilter)) return false;
        return true;
      }),
    [roster, search, tagFilter]
  );

  const allVisibleSelected =
    visibleAthletes.length > 0 && visibleAthletes.every((a) => selectedIds.has(a.athlete_id));

  const toggleAthlete = (athleteId) => {
    triggerHaptic(6);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(athleteId)) next.delete(athleteId);
      else next.add(athleteId);
      return next;
    });
  };

  const toggleAllVisible = () => {
    triggerHaptic(8);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleAthletes.forEach((a) => next.delete(a.athlete_id));
      } else {
        visibleAthletes.forEach((a) => next.add(a.athlete_id));
      }
      return next;
    });
  };

  const toggleDay = (dayId) => {
    triggerHaptic(6);
    setScheduledDays((prev) =>
      sanitizeScheduledDays(prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId])
    );
  };

  const handleAssign = async () => {
    if (selectedIds.size === 0 || saving) return;
    setSaving(true);
    setError('');
    try {
      const { count, error: assignErr } = await assignTemplateToAthletes(trainerId, Array.from(selectedIds), {
        templateId: template?.isStarter ? null : template?.id || null,
        title: template?.title || tr('trainer:bulk.treinoPrescrito'),
        structure: template?.structure_json || [],
        scheduledDays,
        expiresAt: expiryWeeks > 0 ? computeExpiryIso(expiryWeeks) : null
      });
      if (assignErr) {
        setError(friendlyError(assignErr));
        return;
      }
      triggerHaptic([12, 40, 12]);
      onAssigned?.(count || selectedIds.size);
    } catch {
      setError(tr('trainer:bulk.naoFoiPossivelAtribuir'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[100] bg-app flex flex-col outline-none"
      role="dialog"
      aria-modal="true"
      aria-label={tr('trainer:bulk.atribuirModeloAAtletas')}
    >
      <header className="shrink-0 border-b border-white/[0.08] pt-[max(env(safe-area-inset-top,0px),12px)] bg-surface/95 backdrop-blur-md">
        <div className="max-w-xl mx-auto px-5 pt-2 pb-3 flex items-center justify-between">
          <div className="min-w-0">
            <h3 className="font-heading text-section font-semibold text-white truncate">
              {tr('trainer:bulk.atribuirEmMassa')}
            </h3>
            <p className="text-[12px] text-zinc-400 truncate mt-0.5">{template?.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('trainer:bulk.fecharAtribuicaoEmMassa')}
            className="w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="max-w-xl mx-auto px-5 py-4 space-y-5">
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr('trainer:bulk.pesquisarAtleta')}
                aria-label={tr('trainer:bulk.pesquisarAtleta')}
                className="w-full min-h-[44px] pl-10 pr-4 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-base sm:text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-accent-hover"
              />
            </div>

            {allTags.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setTagFilter(null)}
                  aria-pressed={!tagFilter}
                  className={`shrink-0 min-h-[44px] px-3 rounded-full text-[13px] font-semibold border cursor-pointer ${
                    !tagFilter ? 'bg-accent/70 border-accent-hover text-white' : 'bg-white/[0.03] border-white/[0.08] text-zinc-300'
                  }`}
                >
                  {tr('trainer:bulk.todos')}
                </button>
                {allTags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTagFilter(tagFilter === t ? null : t)}
                    aria-pressed={tagFilter === t}
                    className={`shrink-0 min-h-[44px] px-3 rounded-full text-[13px] font-semibold border cursor-pointer ${
                      tagFilter === t ? 'bg-accent/70 border-accent-hover text-white' : 'bg-white/[0.03] border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    #{t}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-[13px] font-semibold text-zinc-300 tabular-nums">
                {tr('trainer:bulk.atletas', { size: selectedIds.size, length: roster.length })}
              </span>
              {visibleAthletes.length > 0 && (
                <button
                  type="button"
                  onClick={toggleAllVisible}
                  className="text-[12px] font-semibold text-zinc-300 hover:text-white cursor-pointer"
                >
                  {allVisibleSelected ? tr('trainer:bulk.limparVisiveis') : tr('trainer:bulk.selecionarVisiveis')}
                </button>
              )}
            </div>

            {visibleAthletes.length === 0 ? (
              <p className="py-6 border-y border-white/[0.06] text-center text-[13px] text-zinc-500">
                {tr('trainer:bulk.nenhumAtletaEncontrado')}
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06] border-y border-white/[0.08]">
                {visibleAthletes.map((ath) => {
                  const checked = selectedIds.has(ath.athlete_id);
                  const initials = (ath.full_name || 'A').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
                  return (
                    <button
                      key={ath.athlete_id}
                      type="button"
                      onClick={() => toggleAthlete(ath.athlete_id)}
                      className="w-full py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-white/[0.02]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-full bg-white/[0.08] text-white flex items-center justify-center text-[11px] font-bold shrink-0 overflow-hidden">
                          {ath.avatar_url ? <img src={ath.avatar_url} alt="" className="w-full h-full object-cover" /> : initials}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-white truncate">{ath.full_name}</p>
                          {ath.tags?.length > 0 && (
                            <p className="text-[11px] text-zinc-400 truncate">
                              {ath.tags.map((t) => `#${t}`).join(' ')}
                            </p>
                          )}
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          checked ? 'bg-accent/70 border-accent-hover text-white' : 'border-white/[0.2] bg-transparent'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-3 pt-1">
            <div className="space-y-2">
              <span className="block text-[13px] font-semibold text-zinc-300">
                {tr('trainer:bulk.diasDaSemanaOpcional')}
              </span>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAY_OPTIONS.map((d) => {
                  const active = scheduledDays.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleDay(d.id)}
                      aria-pressed={active}
                      className={`min-h-[44px] rounded-xl text-[12px] font-semibold border cursor-pointer transition-colors ${
                        active
                          ? 'bg-accent/70 border-accent-hover text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-zinc-300'
                      }`}
                    >
                      {d.short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-[13px] font-semibold text-zinc-300">
                {tr('trainer:bulk.validadeDaFicha')}
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {EXPIRY_WEEKS_OPTIONS.map((opt) => (
                  <button
                    key={opt.weeks}
                    type="button"
                    onClick={() => { triggerHaptic(6); setExpiryWeeks(opt.weeks); }}
                    aria-pressed={expiryWeeks === opt.weeks}
                    className={`min-h-[44px] rounded-xl text-[12px] font-semibold border tabular-nums cursor-pointer transition-colors ${
                      expiryWeeks === opt.weeks
                        ? 'bg-accent/70 border-accent-hover text-white'
                        : 'bg-white/[0.03] border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && <p className="text-[12px] text-rose-400 font-medium">{error}</p>}
        </div>
      </div>

      <div className="shrink-0 max-w-xl mx-auto w-full px-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] border-t border-white/[0.08] bg-app">
        <button
          type="button"
          onClick={handleAssign}
          disabled={selectedIds.size === 0 || saving}
          className="w-full min-h-[54px] rounded-full bg-primary text-app font-semibold text-body inline-flex items-center justify-center gap-2 cursor-pointer disabled:bg-surface-2 disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors"
        >
          <Users className="w-4 h-4" strokeWidth={2.2} />
          {saving
            ? tr('trainer:bulk.aAtribuir')
            : tr('trainer:bulk.atribuirA', { size: selectedIds.size, value: selectedIds.size === 1 ? tr('trainer:bulk.atleta') : tr('trainer:bulk.atletas2') })}
        </button>
      </div>
    </div>
  );
}
