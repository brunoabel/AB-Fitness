import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Trans } from 'react-i18next';
import { useOverlay } from '../../hooks/useOverlay';
import {
  X,
  Search,
  Plus,
  Trash2,
  Video,
  Copy,
  Layers,
  Check,
  BookmarkPlus,
  Link2,
  Activity,
  ChevronUp,
  ChevronDown,
  Pencil,
  Eye,
  Sparkles,
  Users
} from 'lucide-react';
import { EXERCISE_CATALOG } from '../../data/exerciseMedia.js';
import BulkAssignModal from './BulkAssignModal';
import {
  listTrainerCustomExercises,
  createTrainerCustomExercise,
  deleteTrainerCustomExercise,
} from '../../services/trainerProService';
import {
  BLOCK_PHASES,
  computeNextBlockStep,
  customExerciseToCatalogEntry,
  normalizeBlockInput,
  sanitizeVideoUrl,
} from './trainerPeriodization';
import {
  createAssignedProgram,
  updateAssignedProgram,
  listTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate
} from '../../services/trainerService';
import { triggerHaptic } from '../../utils/audio';
import { displayLabel } from '../../utils/displayLabel.js';
import {
  EQUIPMENT_FILTERS,
  EQUIPMENT_LABELS,
  STARTER_TEMPLATES,
  filterExerciseCatalog,
  moveExerciseRow,
  pruneLoneSupersets
} from './trainerBuilderHelpers';
import {
  WEEKDAY_OPTIONS,
  EXPIRY_WEEKS_OPTIONS,
  sanitizeScheduledDays,
  computeExpiryIso,
  getProgramExpiryStatus
} from './trainerAnalytics';
import { tr } from '../../i18n/tr.js';
import { exerciseName, equipmentName } from '../../i18n/exerciseNames.js';

const CATALOG_LIST = Object.values(EXERCISE_CATALOG).sort(
  (a, b) => (a.legacy_id ?? 9999) - (b.legacy_id ?? 9999) || (a.name || '').localeCompare(b.name || '', 'pt')
);

const createRowId = () => `pb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
const PROGRESSION_STEPS = [0, 2.5, 5];

const mapStructureToRows = (structure = [], factor = 1) =>
  structure.map((ex) => {
    const rawWeight = ex.targetWeight !== undefined && ex.targetWeight !== '' && ex.targetWeight !== null
      ? Number(ex.targetWeight)
      : '';
    const progressedWeight = rawWeight !== '' && Number.isFinite(rawWeight) && rawWeight > 0
      ? Math.round(rawWeight * factor * 2) / 2
      : '';
    const code = ex.exerciseCode || ex.slug || 'exercicio';
    const catalogEntry = EXERCISE_CATALOG[code] || null;
    return {
      rowId: createRowId(),
      exerciseCode: code,
      name: ex.name || catalogEntry?.name || tr('trainer:builder.exercicio'),
      targetMuscle: ex.targetMuscle || catalogEntry?.primary_muscle || '',
      equipment: ex.equipment || catalogEntry?.equipment || '',
      sets: ex.sets || 3,
      repsRange: ex.repsRange || '10-12',
      restSeconds: ex.restSeconds || 60,
      targetWeight: progressedWeight,
      coachNote: ex.coachNote || '',
      supersetGroupId: ex.supersetGroupId || null,
      customVideoUrl: ex.customVideoUrl || null
    };
  });

/**
 * Consola de Prescrição e Biblioteca de Modelos (OLED sem blocos aninhados):
 * matriz em linha (Séries · Reps · Carga kg · Descanso s), progressão real sobre o último
 * treino e gestão completa de modelos reutilizáveis (trainer_templates).
 */
export default function ProgramBuilderSheet({
  trainerId,
  athleteId = null,
  athleteName = '',
  lastProgram = null,
  editingProgram = null,
  templateOnly = false,
  roster = [],
  onBulkAssigned = null,
  athleteRecovery = null,
  athleteInjuries = [],
  healthDataMissing = false,
  athleteLatestWeights = null,
  onClose,
  onSaved
}) {
  useOverlay(onClose);
  const [title, setTitle] = useState(() => editingProgram?.title || '');
  const [category, setCategory] = useState('Geral');
  const [rows, setRows] = useState(() =>
    editingProgram ? mapStructureToRows(editingProgram.structure_json || [], 1) : []
  );
  const [activeProgression, setActiveProgression] = useState(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [saveAsTemplate, setSaveAsTemplate] = useState(templateOnly);
  const [templates, setTemplates] = useState([]);
  const [starterExpanded, setStarterExpanded] = useState(null);
  const [confirmDeleteTplId, setConfirmDeleteTplId] = useState(null);
  const [targetRpe, setTargetRpe] = useState(() =>
    editingProgram?.target_rpe != null ? String(editingProgram.target_rpe) : ''
  );
  const [restSeconds, setRestSeconds] = useState(() =>
    editingProgram?.rest_timer_seconds != null ? String(editingProgram.rest_timer_seconds) : '90'
  );
  const [coachNotes, setCoachNotes] = useState(() => editingProgram?.coach_notes || '');
  const [scheduledDays, setScheduledDays] = useState(() =>
    sanitizeScheduledDays(editingProgram?.scheduled_days || [])
  );
  const [expiryWeeks, setExpiryWeeks] = useState(0);
  const [clearExpiry, setClearExpiry] = useState(false);
  const existingExpiresAt = editingProgram?.expires_at || null;
  const initialBlockMeta = useMemo(() => {
    if (editingProgram) {
      const enabled = Boolean(
        editingProgram.block_name || editingProgram.block_week || editingProgram.block_phase
      );
      return {
        enabled,
        blockName: editingProgram.block_name || '',
        blockWeek: editingProgram.block_week ?? 1,
        blockTotalWeeks: editingProgram.block_total_weeks ?? 4,
        blockPhase: editingProgram.block_phase || 'base',
      };
    }
    const hasPriorBlock = Boolean(
      lastProgram?.block_name || lastProgram?.block_week || lastProgram?.block_phase
    );
    const next = computeNextBlockStep(lastProgram);
    return {
      enabled: hasPriorBlock,
      ...next,
    };
  }, [editingProgram, lastProgram]);
  const [blockEnabled, setBlockEnabled] = useState(() => initialBlockMeta.enabled);
  const [blockName, setBlockName] = useState(() => initialBlockMeta.blockName);
  const [blockWeek, setBlockWeek] = useState(() => initialBlockMeta.blockWeek);
  const [blockTotalWeeks, setBlockTotalWeeks] = useState(() => initialBlockMeta.blockTotalWeeks);
  const [blockPhase, setBlockPhase] = useState(() => initialBlockMeta.blockPhase);
  const [customExercises, setCustomExercises] = useState([]);
  const [showCustomCreator, setShowCustomCreator] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState('Peito');
  const [customEquipment, setCustomEquipment] = useState('other');
  const [customVideoUrl, setCustomVideoUrl] = useState('');
  const [customCues, setCustomCues] = useState('');
  const [savingCustom, setSavingCustom] = useState(false);
  const [customError, setCustomError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState(null);
  const [equipmentFilter, setEquipmentFilter] = useState(null);
  const [previewExerciseId, setPreviewExerciseId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [templateFlashLabel, setTemplateFlashLabel] = useState('');
  const [bulkTemplate, setBulkTemplate] = useState(null);
  const templatesCacheRef = useRef(new Map());

  const loadTrainerTemplates = async (force = false) => {
    if (!trainerId) return;
    if (!force && templatesCacheRef.current.has(trainerId)) {
      setTemplates(templatesCacheRef.current.get(trainerId));
      return;
    }
    try {
      const { data, error } = await listTemplates(trainerId);
      if (error) {
        setSaveError(tr('trainer:builder.naoFoiPossivelCarregar'));
        return;
      }
      const list = data || [];
      templatesCacheRef.current.set(trainerId, list);
      setTemplates(list);
    } catch {
      setSaveError(tr('trainer:builder.naoFoiPossivelCarregar'));
    }
  };

  useEffect(() => {
    loadTrainerTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainerId]);

  useEffect(() => {
    if (!trainerId) return undefined;
    let alive = true;
    listTrainerCustomExercises(trainerId).then(({ data }) => {
      if (alive && Array.isArray(data)) {
        setCustomExercises(data);
      }
    });
    return () => {
      alive = false;
    };
  }, [trainerId]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (pickerOpen) setPickerOpen(false);
        else onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pickerOpen, onClose]);

  const applyLastProgram = (pct) => {
    if (!lastProgram) return;
    triggerHaptic(10);
    setActiveProgression(pct);
    setSelectedTemplateId(null);
    setEditingTemplateId(null);
    const factor = 1 + pct / 100;
    setTitle(lastProgram.title || '');
    setTargetRpe(lastProgram.target_rpe != null ? String(lastProgram.target_rpe) : '');
    setRestSeconds(lastProgram.rest_timer_seconds != null ? String(lastProgram.rest_timer_seconds) : '90');
    setCoachNotes(lastProgram.coach_notes || '');
    setScheduledDays(sanitizeScheduledDays(lastProgram.scheduled_days || []));
    const hasBlock = Boolean(
      lastProgram.block_name || lastProgram.block_week || lastProgram.block_phase
    );
    if (hasBlock) {
      const next = computeNextBlockStep(lastProgram);
      setBlockEnabled(true);
      setBlockName(next.blockName);
      setBlockWeek(next.blockWeek);
      setBlockTotalWeeks(next.blockTotalWeeks);
      setBlockPhase(next.blockPhase);
    }
    setRows(mapStructureToRows(lastProgram.structure_json || [], factor));
  };

  const toggleScheduledDay = (dayId) => {
    triggerHaptic(6);
    setScheduledDays((prev) =>
      sanitizeScheduledDays(prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId])
    );
  };

  const applyTemplate = (tpl) => {
    triggerHaptic(10);
    setSelectedTemplateId(tpl.id);
    setEditingTemplateId(null);
    setActiveProgression(null);
    setTitle(tpl.title || '');
    if (tpl.category) setCategory(tpl.category);
    setRows(mapStructureToRows(tpl.structure_json || [], 1));
  };

  const applyStarterTemplate = (tpl) => {
    triggerHaptic(10);
    setSelectedTemplateId(null);
    setEditingTemplateId(null);
    setActiveProgression(null);
    setTitle(tpl.title || '');
    setCategory(tpl.category || 'Geral');
    setRows(mapStructureToRows(tpl.structure_json || [], 1));
  };

  const startEditTemplate = (tpl) => {
    triggerHaptic(10);
    setEditingTemplateId(tpl.id);
    setSelectedTemplateId(null);
    setActiveProgression(null);
    setSaveError('');
    setTitle(tpl.title || '');
    setCategory(tpl.category || 'Geral');
    setRows(mapStructureToRows(tpl.structure_json || [], 1));
  };

  const cancelEditTemplate = () => {
    triggerHaptic(6);
    setEditingTemplateId(null);
    setTitle('');
    setCategory('Geral');
    setRows([]);
    setSaveError('');
  };

  const handleDeleteTemplate = async (tplId) => {
    if (confirmDeleteTplId !== tplId) {
      triggerHaptic(8);
      setConfirmDeleteTplId(tplId);
      return;
    }
    triggerHaptic(10);
    setSaveError('');
    try {
      const { error } = await deleteTemplate(tplId);
      setConfirmDeleteTplId(null);
      if (error) {
        setSaveError(tr('trainer:builder.naoFoiPossivelEliminar'));
        return;
      }
      if (selectedTemplateId === tplId) setSelectedTemplateId(null);
      if (editingTemplateId === tplId) cancelEditTemplate();
      loadTrainerTemplates(true);
    } catch {
      setConfirmDeleteTplId(null);
      setSaveError(tr('trainer:builder.naoFoiPossivelEliminar'));
    }
  };

  const mergedCatalog = useMemo(() => {
    const mappedCustom = (customExercises || [])
      .map(customExerciseToCatalogEntry)
      .filter(Boolean);
    return [...mappedCustom, ...CATALOG_LIST];
  }, [customExercises]);

  const mergedMuscles = useMemo(
    () =>
      Array.from(new Set(mergedCatalog.map((e) => e.primary_muscle).filter(Boolean))).sort((a, b) =>
        displayLabel(a).localeCompare(displayLabel(b), 'pt')
      ),
    [mergedCatalog]
  );

  const handleCreateCustomExercise = async (e) => {
    e?.preventDefault();
    if (savingCustom) return;
    const rawUrl = customVideoUrl.trim();
    const safeUrl = rawUrl ? sanitizeVideoUrl(rawUrl) : null;
    if (rawUrl && !safeUrl) {
      setCustomError(tr('trainer:builder.linkDeVideoInvalido'));
      return;
    }
    setSavingCustom(true);
    setCustomError('');
    const { data, error } = await createTrainerCustomExercise({
      trainerId,
      name: customName,
      muscleGroup: customMuscle,
      equipment: customEquipment,
      videoUrl: safeUrl,
      cues: customCues,
    });
    setSavingCustom(false);
    if (error) {
      setCustomError(error);
      return;
    }
    if (data) {
      setCustomExercises((prev) => [data, ...prev]);
    }
    setCustomName('');
    setCustomVideoUrl('');
    setCustomCues('');
    setShowCustomCreator(false);
  };

  const handleDeleteCustomExercise = async (customId) => {
    if (!customId || !trainerId) return;
    triggerHaptic(8);
    const { error } = await deleteTrainerCustomExercise(customId, trainerId);
    if (!error) {
      setCustomExercises((prev) => prev.filter((item) => item.id !== customId));
      if (previewExerciseId === `custom-${customId}`) {
        setPreviewExerciseId(null);
      }
    }
  };

  const filteredLibrary = filterExerciseCatalog(mergedCatalog, {
    search,
    muscle: muscleFilter,
    equipment: equipmentFilter,
    limit: 80
  });

  const addExercise = (ex) => {
    triggerHaptic(10);
    setRows((prev) => [
      ...prev,
      {
        rowId: createRowId(),
        exerciseCode: ex.id,
        name: ex.name,
        targetMuscle: ex.primary_muscle || '',
        equipment: ex.equipment || '',
        sets: 3,
        repsRange: '8-12',
        restSeconds: Number(restSeconds) || 90,
        targetWeight: '',
        coachNote: '',
        supersetGroupId: null,
        customVideoUrl: ex.is_custom ? sanitizeVideoUrl(ex.video_url) : null
      }
    ]);
    setPickerOpen(false);
    setPreviewExerciseId(null);
    setSearch('');
  };

  const updateRow = (rowId, patch) =>
    setRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  const removeRow = (rowId) => setRows((prev) => pruneLoneSupersets(prev.filter((r) => r.rowId !== rowId)));

  const toggleSuperset = (idx) => {
    triggerHaptic(8);
    setRows((prev) => {
      const prevRow = prev[idx - 1];
      const row = prev[idx];
      if (!prevRow || !row) return prev;
      const linked = Boolean(row.supersetGroupId) && row.supersetGroupId === prevRow.supersetGroupId;
      if (linked) {
        // Desliga: as linhas seguintes do mesmo grupo passam a um grupo próprio
        const oldId = row.supersetGroupId;
        const splitId = `${oldId}_${idx}`;
        return pruneLoneSupersets(
          prev.map((r, i) => {
            if (i === idx) return { ...r, supersetGroupId: null };
            if (i > idx && r.supersetGroupId === oldId) return { ...r, supersetGroupId: splitId };
            return r;
          })
        );
      }
      let groupId = prevRow.supersetGroupId || `bi_${idx - 1}`;
      if (!prevRow.supersetGroupId && prev.some((r, i) => i !== idx - 1 && i !== idx && r.supersetGroupId === groupId)) {
        groupId = `${groupId}_${row.rowId.slice(-5)}`;
      }
      return pruneLoneSupersets(
        prev.map((r, i) => (i === idx - 1 || i === idx ? { ...r, supersetGroupId: groupId } : r))
      );
    });
  };

  const fatigueList = Array.isArray(athleteRecovery?.fatigue) ? athleteRecovery.fatigue : [];
  const overloadedMuscles = fatigueList.filter((m) => Number(m.fatigue) >= 70);
  const recoveryScore = athleteRecovery?.biometrics?.recovery_score;
  const lowRecovery = recoveryScore !== null && recoveryScore !== undefined && Number(recoveryScore) < 55;
  const injuryList = Array.isArray(athleteInjuries) ? athleteInjuries : [];
  const showClinicalBar = !templateOnly && (overloadedMuscles.length > 0 || lowRecovery || injuryList.length > 0 || healthDataMissing);
  const hasWeights = rows.some((r) => r.targetWeight !== '' && Number(r.targetWeight) > 0);

  const applyDeload = () => {
    triggerHaptic([10, 30, 10]);
    setRows((prev) =>
      prev.map((r) => {
        const w = Number(r.targetWeight);
        return r.targetWeight !== '' && Number.isFinite(w) && w > 0 ? { ...r, targetWeight: Math.round(w * 0.9 * 2) / 2 } : r;
      })
    );
  };

  const matchedRealWeightCount = !templateOnly && athleteLatestWeights
    ? rows.filter((r) => Number(athleteLatestWeights[r.exerciseCode]?.weightKg) > 0).length
    : 0;

  const applyRealWeights = (pct = 0) => {
    if (!athleteLatestWeights) return;
    triggerHaptic(10);
    const factor = 1 + pct / 100;
    setRows((prev) =>
      prev.map((r) => {
        const real = Number(athleteLatestWeights[r.exerciseCode]?.weightKg);
        if (!Number.isFinite(real) || real <= 0) return r;
        return { ...r, targetWeight: Math.round(real * factor * 2) / 2 };
      })
    );
  };

  const canSave = title.trim().length > 0 && rows.length > 0 && !saving;

  const serializeStructure = () =>
    rows.map(({ rowId: _rowId, targetWeight, supersetGroupId, equipment, customVideoUrl, ...rest }) => ({
      ...rest,
      ...(equipment ? { equipment } : {}),
      ...(supersetGroupId ? { supersetGroupId } : {}),
      ...(customVideoUrl ? { customVideoUrl } : {}),
      sets: Math.max(1, Number(rest.sets) || 3),
      restSeconds: Math.max(0, Number(rest.restSeconds) || 60),
      ...(targetWeight !== '' && targetWeight !== null && targetWeight !== undefined && Number.isFinite(Number(targetWeight))
        ? { targetWeight: Number(targetWeight) }
        : {})
    }));

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setSaveError('');
    const structure = serializeStructure();

    if (templateOnly) {
      const payload = {
        title: title.trim(),
        category: category.trim() || rows[0]?.targetMuscle || 'Geral',
        structure
      };
      const { error } = editingTemplateId
        ? await updateTemplate(editingTemplateId, payload)
        : await createTemplate(trainerId, payload);
      setSaving(false);
      if (error) {
        setSaveError(error);
        return;
      }
      triggerHaptic([12, 40, 12]);
      const flash = editingTemplateId ? tr('trainer:builder.modeloAtualizado') : tr('trainer:builder.modeloGuardado');
      setEditingTemplateId(null);
      setTitle('');
      setCategory('Geral');
      setRows([]);
      setTemplateFlashLabel(flash);
      setTimeout(() => setTemplateFlashLabel(''), 2000);
      loadTrainerTemplates(true);
      return;
    }

    let createdTemplateId = selectedTemplateId;
    if (saveAsTemplate) {
      const tplRes = await createTemplate(trainerId, {
        title: title.trim(),
        category: category.trim() || rows[0]?.targetMuscle || 'Geral',
        structure
      });
      if (tplRes.data?.id) {
        createdTemplateId = tplRes.data.id;
        templatesCacheRef.current.delete(trainerId);
      }
    }

    const resolvedExpiresAt = expiryWeeks > 0
      ? computeExpiryIso(expiryWeeks)
      : (clearExpiry ? null : existingExpiresAt);

    const blockFields = normalizeBlockInput(
      blockEnabled
        ? { blockName, blockWeek, blockTotalWeeks, blockPhase }
        : {}
    );

    const payload = {
      templateId: createdTemplateId || null,
      title: title.trim(),
      structure,
      targetRpe: targetRpe ? Number(targetRpe) : null,
      restTimerSeconds: restSeconds ? Number(restSeconds) : null,
      coachNotes: coachNotes.trim() || null,
      scheduledDays,
      expiresAt: resolvedExpiresAt,
      blockName: blockFields.block_name,
      blockWeek: blockFields.block_week,
      blockTotalWeeks: blockFields.block_total_weeks,
      blockPhase: blockFields.block_phase,
    };
    const { error } = editingProgram
      ? await updateAssignedProgram(editingProgram.id, payload)
      : await createAssignedProgram(trainerId, athleteId, payload);
    setSaving(false);
    if (error) {
      setSaveError(error);
      return;
    }
    triggerHaptic([12, 40, 12]);
    onSaved?.();
  };

  const showStarterList = starterExpanded ?? templates.length === 0;
  const sheetTitle = templateOnly
    ? (editingTemplateId ? tr('trainer:builder.editarModelo') : tr('trainer:builder.bibliotecaDeModelos'))
    : editingProgram
      ? tr('trainer:builder.editarTreino')
      : tr('trainer:builder.prescreverTreino');
  const primaryActionLabel = templateOnly
    ? (editingTemplateId ? tr('trainer:builder.atualizarModelo') : tr('trainer:builder.guardarNovoModelo'))
    : editingProgram
      ? tr('trainer:builder.guardarAlteracoes')
      : tr('trainer:builder.atribuirTreinoAoAtleta');

  return (
    <div
      className="fixed inset-0 z-[90] bg-app flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label={sheetTitle}
    >
      <header className="shrink-0 border-b border-white/[0.08] pt-[max(env(safe-area-inset-top,0px),12px)] bg-surface/95 backdrop-blur-md">
        <div className="max-w-2xl mx-auto px-5 pt-2 pb-3 flex items-center justify-between">
          <div>
            <h2 className="font-heading text-section font-semibold text-white">
              {sheetTitle}
            </h2>
            {athleteName && !templateOnly && (
              <p className="text-[12px] text-zinc-400 mt-0.5">{tr('trainer:builder.para', { athleteName })}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('trainer:builder.fechar')}
            className="w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="max-w-2xl mx-auto px-5 pt-5 pb-[calc(80px+env(safe-area-inset-bottom,0px))] space-y-6">
          {showClinicalBar && (
            <section
              aria-label={tr('trainer:builder.alertaClinicoDoAtleta')}
              className="bg-surface-2 border-l-2 border-accent-hover rounded-r-xl px-3.5 py-3 flex items-start justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-300">
                  <Activity className="w-3.5 h-3.5" strokeWidth={1.9} />
                  {tr('trainer:builder.copilotoBiometrico')}
                </p>
                {overloadedMuscles.length > 0 && (
                  <p className="text-[12px] text-zinc-300">
                    <Trans i18nKey="trainer:builder.sobrecargaC0C0" values={{ value: overloadedMuscles.map((m) => `${m.muscle_id} ${Math.round(Number(m.fatigue))}%`).join(', ') }} components={{ c0: <span className="text-white font-semibold" /> }} />
                  </p>
                )}
                {lowRecovery && (
                  <p className="text-[12px] text-zinc-300 tabular-nums">
                    <Trans i18nKey="trainer:builder.recuperacaoDoWearableC0" values={{ value: Math.round(Number(recoveryScore)) }} components={{ c0: <span className="text-white font-semibold" /> }} />
                  </p>
                )}
                {healthDataMissing && (
                  <p className="text-[12px] text-zinc-300">{tr('trainer:common.falhaFicha')}</p>
                )}
                {injuryList.length > 0 && (
                  <p className="text-[12px] text-zinc-300">
                    <Trans i18nKey="trainer:builder.lesoesC0C0" values={{ value: injuryList.join(', ') }} components={{ c0: <span className="text-white font-semibold" /> }} />
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={applyDeload}
                disabled={!hasWeights}
                className="shrink-0 min-h-[44px] px-3 rounded-lg border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] text-white text-[12px] font-semibold tabular-nums cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {tr('trainer:builder.deload10Carga')}
              </button>
            </section>
          )}

          {/* 1. Biblioteca de Modelos Guardados */}
          {(templates.length > 0 || templateOnly) && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400 tabular-nums">
                  <Trans i18nKey="trainer:builder.c0ModelosGuardados" values={{ length: templates.length }} components={{ c0: <Layers className="w-3.5 h-3.5" strokeWidth={1.75} /> }} />
                </span>
                {templateFlashLabel && (
                  <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-400">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                    {templateFlashLabel}
                  </span>
                )}
              </div>

              {templates.length === 0 ? (
                <p className="py-3 border-y border-white/[0.06] text-[13px] text-zinc-500">
                  {tr('trainer:builder.aindaNaoTensModelos')}
                </p>
              ) : (
                <div className="divide-y divide-white/[0.06] border-y border-white/[0.08]">
                  {templates.map((tpl) => {
                    const isSelected = selectedTemplateId === tpl.id;
                    const isEditing = editingTemplateId === tpl.id;
                    const isConfirmingDelete = confirmDeleteTplId === tpl.id;
                    return (
                      <div key={tpl.id} className="py-2.5 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => (templateOnly && isEditing ? null : applyTemplate(tpl))}
                          className="flex-1 min-w-0 text-left cursor-pointer group"
                        >
                          <p className={`text-[14px] font-semibold truncate ${isSelected || isEditing ? 'text-white' : 'text-zinc-200 group-hover:text-white'}`}>
                            {tpl.title}
                          </p>
                          <p className="text-[11px] text-zinc-400 tabular-nums">
                            {tr('trainer:builder.exercicios', { length: (tpl.structure_json || []).length, value: tpl.category ? ` · ${tpl.category}` : '' })}
                          </p>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {templateOnly && roster.length > 0 && (
                            <button
                              type="button"
                              onClick={() => { triggerHaptic(8); setBulkTemplate({ ...tpl, isStarter: false }); }}
                              title={tr('trainer:builder.atribuirAVariosAtletas')}
                              className="min-h-[44px] px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Users className="w-3.5 h-3.5" strokeWidth={1.85} />
                              <span className="hidden sm:inline">{tr('trainer:builder.atribuir')}</span>
                            </button>
                          )}
                          {templateOnly && (
                            <button
                              type="button"
                              onClick={() => (isEditing ? cancelEditTemplate() : startEditTemplate(tpl))}
                              title={isEditing ? tr('trainer:builder.cancelarEdicao') : tr('trainer:builder.editarModelo')}
                              className={`min-h-[44px] px-2.5 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                isEditing
                                  ? 'bg-accent text-white border border-accent-hover'
                                  : 'bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300'
                              }`}
                            >
                              <Pencil className="w-3 h-3" strokeWidth={1.9} />
                              <span>{isEditing ? tr('trainer:builder.aEditar') : tr('trainer:builder.editar')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => applyTemplate(tpl)}
                            className={`min-h-[44px] px-3 rounded-lg text-[12px] font-semibold cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-primary text-app'
                                : 'bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200'
                            }`}
                          >
                            {isSelected ? tr('trainer:builder.carregado') : tr('trainer:builder.usar')}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTemplate(tpl.id)}
                            title={tr('trainer:builder.eliminarModelo')}
                            className={`min-h-[44px] px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                              isConfirmingDelete
                                ? 'bg-rose-500/20 border border-rose-400/40 text-rose-300'
                                : 'text-zinc-500 hover:text-rose-400'
                            }`}
                          >
                            {isConfirmingDelete ? tr('trainer:builder.confirmar') : <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* 1b. Modelos base prontos para acelerar prescrição */}
          {!editingProgram && (
            <section className="space-y-2">
              <button
                type="button"
                onClick={() => { triggerHaptic(6); setStarterExpanded(!showStarterList); }}
                className="w-full flex items-center justify-between text-left cursor-pointer py-0.5"
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                  <Trans i18nKey="trainer:builder.c0ModelosProntos" values={{ length: STARTER_TEMPLATES.length }} components={{ c0: <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} /> }} />
                </span>
                <span className="text-[11px] font-semibold text-zinc-400 hover:text-white">
                  {showStarterList ? tr('trainer:builder.ocultar') : tr('trainer:builder.mostrar')}
                </span>
              </button>
              {showStarterList && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {STARTER_TEMPLATES.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => applyStarterTemplate(tpl)}
                        className="min-w-0 flex-1 text-left cursor-pointer group"
                      >
                        <p className="text-[13px] font-semibold text-white group-hover:underline truncate">{tpl.title}</p>
                        <p className="text-[11px] text-zinc-400 tabular-nums mt-0.5">
                          {tr('trainer:builder.exercicios2', { length: tpl.structure_json.length, category: tpl.category })}
                        </p>
                      </button>
                      {templateOnly && roster.length > 0 && (
                        <button
                          type="button"
                          onClick={() => { triggerHaptic(8); setBulkTemplate({ ...tpl, isStarter: true }); }}
                          title={tr('trainer:builder.atribuirModeloAAtletas')}
                          aria-label={tr('trainer:builder.atribuirAAtletas', { title: tpl.title })}
                          className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Users className="w-3.5 h-3.5" strokeWidth={1.85} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 2. Duplicar último programa com progressão persistente */}
          {!templateOnly && !editingProgram && lastProgram && (
            <section className="py-3 border-y border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Copy className="w-4 h-4 text-zinc-300 shrink-0" strokeWidth={1.75} />
                  <p className="text-[13px] text-zinc-200 truncate">
                    <Trans i18nKey="trainer:builder.duplicarC0C0E" values={{ title: lastProgram.title }} components={{ c0: <strong className="text-white" /> }} />
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {PROGRESSION_STEPS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => applyLastProgram(pct)}
                    className={`min-h-[44px] rounded-xl text-[13px] font-semibold tabular-nums cursor-pointer transition-colors ${
                      activeProgression === pct
                        ? 'bg-primary text-app'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300'
                    }`}
                  >
                    {pct === 0 ? tr('trainer:builder.manter0') : `+${pct}%`}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 3. Título e Categoria */}
          {editingTemplateId && templateOnly && (
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-accent/15 border border-accent-hover/40">
              <span className="text-[12px] font-semibold text-white">{tr('trainer:builder.aEditarModeloGuardado')}</span>
              <button
                type="button"
                onClick={cancelEditTemplate}
                className="text-[12px] font-semibold text-zinc-300 hover:text-white cursor-pointer"
              >
                {tr('trainer:builder.cancelar')}
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400 mb-1.5">
                {templateOnly ? tr('trainer:builder.nomeDoModelo') : tr('trainer:builder.tituloDoTreino')}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={tr('trainer:builder.exPushAForca')}
                className="w-full px-3.5 min-h-[46px] rounded-xl bg-white/[0.03] border border-white/[0.08] text-white text-base sm:text-[15px] placeholder:text-zinc-500 focus:outline-none focus:border-accent-hover"
              />
            </div>
            {(templateOnly || saveAsTemplate) && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400 mb-1.5">
                  {tr('trainer:builder.categoria')}
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder={tr('trainer:builder.exUpperLower')}
                  className="w-full px-3.5 min-h-[46px] rounded-xl bg-white/[0.03] border border-white/[0.08] text-white text-base sm:text-[14px] placeholder:text-zinc-500 focus:outline-none focus:border-accent-hover"
                />
              </div>
            )}
          </div>

          {/* 4. Matriz Editorial de Exercícios (sem caixas aninhadas) */}
          <section>
            <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400 tabular-nums">
                {tr('trainer:builder.exercicios3', { length: rows.length })}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {matchedRealWeightCount > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => applyRealWeights(0)}
                      title={tr('trainer:builder.preencherCargasComO')}
                      className="min-h-[44px] px-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200 text-[12px] font-semibold cursor-pointer transition-colors"
                    >
                      {tr('trainer:builder.cargasReais')}
                    </button>
                    <button
                      type="button"
                      onClick={() => applyRealWeights(2.5)}
                      title={tr('trainer:builder.progredir25Sobre')}
                      className="min-h-[44px] px-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-emerald-300 text-[12px] font-semibold tabular-nums cursor-pointer transition-colors"
                    >
                      {tr('trainer:builder.t25Reais')}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" strokeWidth={2.2} />
                  {tr('trainer:builder.adicionarExercicio')}
                </button>
              </div>
            </div>

            {rows.length === 0 ? (
              <div className="py-8 border-y border-white/[0.08] text-center space-y-2">
                <p className="text-[13px] text-zinc-400">
                  {tr('trainer:builder.nenhumExercicioAdicionadoA')}
                </p>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="min-h-[44px] px-5 rounded-full glass-btn text-white font-semibold text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" strokeWidth={2} />
                  {tr('trainer:builder.escolherDoCatalogo')}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                {rows.map((row, index) => {
                  const linkedToPrev = index > 0 && Boolean(row.supersetGroupId) && row.supersetGroupId === rows[index - 1].supersetGroupId;
                  return (
                  <div
                    key={row.rowId}
                    className={`py-3.5 space-y-2.5 ${row.supersetGroupId ? 'border-l-2 border-l-accent-hover pl-3' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2.5 min-w-0">
                        <span className="font-display text-[12px] font-bold text-zinc-500 tabular-nums shrink-0">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="text-[15px] font-semibold text-white truncate">{exerciseName(row.name)}</span>
                        {(row.targetMuscle || row.equipment) && (
                          <span className="text-[11px] text-zinc-500 shrink-0 hidden sm:inline">
                            {[displayLabel(row.targetMuscle), EQUIPMENT_LABELS[row.equipment]].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => { triggerHaptic(6); setRows((prev) => moveExerciseRow(prev, index, -1)); }}
                          disabled={index === 0}
                          aria-label={tr('trainer:builder.subir', { name: exerciseName(row.name) })}
                          className="w-8 h-8 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center shrink-0"
                        >
                          <ChevronUp className="w-4 h-4" strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          onClick={() => { triggerHaptic(6); setRows((prev) => moveExerciseRow(prev, index, 1)); }}
                          disabled={index === rows.length - 1}
                          aria-label={tr('trainer:builder.descer', { name: exerciseName(row.name) })}
                          className="w-8 h-8 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center shrink-0"
                        >
                          <ChevronDown className="w-4 h-4" strokeWidth={2} />
                        </button>
                      {index > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleSuperset(index)}
                          aria-pressed={linkedToPrev}
                          aria-label={linkedToPrev ? tr('trainer:builder.desligarBiSetDe', { name: exerciseName(row.name) }) : tr('trainer:builder.ligarEmBiSet', { name: exerciseName(row.name) })}
                          className={`min-h-[44px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            linkedToPrev
                              ? 'bg-accent/70 text-white border-accent-hover'
                              : 'border-white/[0.1] text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Link2 className="w-3.5 h-3.5" strokeWidth={2} />
                          {tr('trainer:builder.biSet')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeRow(row.rowId)}
                        aria-label={tr('trainer:builder.remover', { name: exerciseName(row.name) })}
                        className="tap-44 w-8 h-8 rounded-lg text-zinc-500 hover:text-rose-400 cursor-pointer flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-x divide-white/[0.08] border-y border-white/[0.06]">
                      <label className="px-2 py-1.5 block min-w-0">
                        <span className="block text-[10px] font-semibold text-zinc-500">{tr('trainer:builder.series')}</span>
                        <input
                          type="number"
                          min="1"
                          value={row.sets}
                          onChange={(e) => updateRow(row.rowId, { sets: e.target.value })}
                          className="w-full mt-0.5 bg-transparent font-display font-bold text-white text-[16px] sm:text-[14px] tabular-nums focus:outline-none"
                        />
                      </label>
                      <label className="px-2.5 py-1.5 block min-w-0">
                        <span className="block text-[10px] font-semibold text-zinc-500">{tr('trainer:builder.reps')}</span>
                        <input
                          type="text"
                          value={row.repsRange}
                          onChange={(e) => updateRow(row.rowId, { repsRange: e.target.value })}
                          className="w-full mt-0.5 bg-transparent font-display font-bold text-white text-[16px] sm:text-[14px] tabular-nums focus:outline-none"
                        />
                      </label>
                      <label className="px-2.5 py-1.5 block min-w-0">
                        <span className="block text-[10px] font-semibold text-zinc-500">{tr('trainer:builder.cargaKg')}</span>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={row.targetWeight ?? ''}
                          placeholder={tr('trainer:builder.livre')}
                          onChange={(e) => updateRow(row.rowId, { targetWeight: e.target.value })}
                          className="w-full mt-0.5 bg-transparent font-display font-bold text-white text-[16px] sm:text-[14px] tabular-nums placeholder:text-zinc-600 focus:outline-none"
                        />
                        {!templateOnly && athleteLatestWeights?.[row.exerciseCode] && (
                          <span className="block text-[10px] text-zinc-400 tabular-nums mt-0.5 truncate">
                            {tr('trainer:builder.real', { weightKg: athleteLatestWeights[row.exerciseCode].weightKg, reps: athleteLatestWeights[row.exerciseCode].reps })}
                          </span>
                        )}
                      </label>
                      <label className="px-2.5 py-1.5 block min-w-0">
                        <span className="block text-[10px] font-semibold text-zinc-500">{tr('trainer:builder.descansoS')}</span>
                        <input
                          type="number"
                          min="0"
                          step="5"
                          value={row.restSeconds}
                          onChange={(e) => updateRow(row.rowId, { restSeconds: e.target.value })}
                          className="w-full mt-0.5 bg-transparent font-display font-bold text-white text-[16px] sm:text-[14px] tabular-nums focus:outline-none"
                        />
                      </label>
                    </div>

                    <input
                      type="text"
                      value={row.coachNote}
                      onChange={(e) => updateRow(row.rowId, { coachNote: e.target.value })}
                      placeholder={tr('trainer:builder.notaTecnicaParaEste')}
                      className="w-full px-1 py-1 bg-transparent border-b border-white/[0.05] focus:border-accent-hover text-zinc-200 text-base sm:text-[13px] placeholder:text-zinc-500 focus:outline-none"
                    />
                  </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 5. Parâmetros globais da prescrição (quando atribuído a um atleta) */}
          {!templateOnly && (
            <>
              <div className="grid grid-cols-2 divide-x divide-white/[0.08] border-y border-white/[0.08]">
                <label className="pr-4 py-2.5 block">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                    {tr('trainer:builder.rpeAlvo110')}
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    step="0.5"
                    value={targetRpe}
                    onChange={(e) => setTargetRpe(e.target.value)}
                    placeholder="7.5 - 8.5"
                    className="w-full mt-1 bg-transparent font-display font-bold text-white text-[16px] tabular-nums placeholder:text-zinc-600 focus:outline-none"
                  />
                </label>
                <label className="pl-4 py-2.5 block">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                    {tr('trainer:builder.descansoGeralS')}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="15"
                    value={restSeconds}
                    onChange={(e) => setRestSeconds(e.target.value)}
                    className="w-full mt-1 bg-transparent font-display font-bold text-white text-[16px] tabular-nums focus:outline-none"
                  />
                </label>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400 mb-1.5">
                  {tr('trainer:builder.instrucoesGeraisParaO')}
                </label>
                <textarea
                  value={coachNotes}
                  onChange={(e) => setCoachNotes(e.target.value.slice(0, 400))}
                  rows={2}
                  placeholder={tr('trainer:builder.visivelAoAtletaAntes')}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] text-base text-white placeholder:text-zinc-500 resize-none focus:outline-none focus:border-accent-hover"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                    {tr('trainer:builder.diasDaSemanaOpcional')}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    {scheduledDays.length > 0 ? tr('trainer:builder.integraNoCalendarioDo') : tr('trainer:builder.cartaoAvulsoNaHome')}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAY_OPTIONS.map((d) => {
                    const active = scheduledDays.includes(d.id);
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => toggleScheduledDay(d.id)}
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-xl text-[12px] font-semibold border cursor-pointer transition-colors ${
                          active
                            ? 'bg-primary border-primary text-app'
                            : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:text-white'
                        }`}
                      >
                        {d.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                    {tr('trainer:builder.validadeRevisaoDaFicha')}
                  </span>
                  {existingExpiresAt && !clearExpiry && expiryWeeks === 0 && (
                    <span className="text-[11px] text-zinc-300 tabular-nums">
                      {tr('trainer:builder.atual', { value: getProgramExpiryStatus(existingExpiresAt)?.label })}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {EXPIRY_WEEKS_OPTIONS.map((opt) => {
                    const active = opt.weeks === 0
                      ? (expiryWeeks === 0 && (clearExpiry || !existingExpiresAt))
                      : expiryWeeks === opt.weeks;
                    return (
                      <button
                        key={opt.weeks}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          if (opt.weeks === 0) {
                            setExpiryWeeks(0);
                            setClearExpiry(true);
                          } else {
                            setExpiryWeeks(opt.weeks);
                            setClearExpiry(false);
                          }
                        }}
                        className={`min-h-[44px] rounded-xl text-[12px] font-semibold border tabular-nums cursor-pointer transition-colors ${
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

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setBlockEnabled((prev) => !prev);
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between cursor-pointer"
                >
                  <span className="text-[13px] font-medium text-zinc-200">
                    {tr('trainer:builder.periodizacaoEmBloco')}
                  </span>
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                      blockEnabled ? 'bg-white border-white text-black' : 'border-white/[0.2] bg-transparent'
                    }`}
                  >
                    {blockEnabled && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                  </span>
                </button>

                {blockEnabled && (
                  <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                        {tr('trainer:builder.nomeDoBloco')}
                      </label>
                      <input
                        type="text"
                        value={blockName}
                        onChange={(e) => setBlockName(e.target.value)}
                        maxLength={80}
                        placeholder={tr('trainer:builder.exHipertrofiaQ1')}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-base sm:text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/30"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                          {tr('trainer:builder.semanaAtual')}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={16}
                          value={blockWeek}
                          onChange={(e) => setBlockWeek(Math.max(1, Math.min(16, Number(e.target.value) || 1)))}
                          className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-base sm:text-[13px] text-white tabular-nums focus:outline-none focus:border-white/30"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
                          {tr('trainer:builder.totalSemanas')}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={16}
                          value={blockTotalWeeks}
                          onChange={(e) => setBlockTotalWeeks(Math.max(1, Math.min(16, Number(e.target.value) || 4)))}
                          className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-base sm:text-[13px] text-white tabular-nums focus:outline-none focus:border-white/30"
                        />
                      </div>
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                        {tr('trainer:builder.faseDoMicrociclo')}
                      </span>
                      <div className="grid grid-cols-4 gap-1.5">
                        {BLOCK_PHASES.map((phase) => {
                          const active = blockPhase === phase.id;
                          return (
                            <button
                              key={phase.id}
                              type="button"
                              onClick={() => {
                                triggerHaptic(6);
                                setBlockPhase(phase.id);
                              }}
                              className={`min-h-[44px] rounded-xl text-[12px] font-semibold border cursor-pointer transition-colors ${
                                active
                                  ? 'bg-white border-white text-black'
                                  : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:text-white'
                              }`}
                            >
                              {phase.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => { triggerHaptic(8); setSaveAsTemplate((v) => !v); }}
                className="w-full py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer border-t border-white/[0.06]"
              >
                <span className="inline-flex items-center gap-2 text-[13px] text-zinc-300">
                  <BookmarkPlus className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
                  {tr('trainer:builder.guardarTambemNaBiblioteca')}
                </span>
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                    saveAsTemplate ? 'bg-primary border-primary text-app' : 'border-white/[0.2] bg-transparent'
                  }`}
                >
                  {saveAsTemplate && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                </span>
              </button>
            </>
          )}

          {saveError && (
            <p className="text-[13px] text-rose-400 font-medium">{saveError}</p>
          )}
        </div>
      </div>

      <div className="shrink-0 max-w-2xl mx-auto w-full px-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] border-t border-white/[0.08] bg-app">
        <button
          type="button"
          onClick={save}
          disabled={!canSave}
          className="w-full min-h-[52px] rounded-2xl bg-primary text-app font-bold text-body cursor-pointer disabled:bg-surface-2 disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors"
        >
          {saving ? tr('trainer:builder.aGuardar') : primaryActionLabel}
        </button>
      </div>

      {pickerOpen && (
        <div className="fixed inset-0 z-[95] bg-app flex flex-col">
          <header className="shrink-0 border-b border-white/[0.08] pt-[max(env(safe-area-inset-top,0px),12px)] bg-surface/95 backdrop-blur-md">
            <div className="max-w-2xl mx-auto px-5 pt-2 pb-3 flex items-center justify-between gap-3">
              <h3 className="font-heading text-section font-semibold text-white tabular-nums truncate">
                {tr('trainer:builder.escolherExercicio', { length: mergedCatalog.length })}
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setCustomError('');
                    setShowCustomCreator((v) => !v);
                  }}
                  className="glass-btn min-h-[44px] px-3 rounded-full text-[12px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                  <span>{tr('trainer:builder.exercicioProprio')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setPickerOpen(false); setPreviewExerciseId(null); setShowCustomCreator(false); }}
                  aria-label={tr('trainer:builder.fecharCatalogo')}
                  className="w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          </header>
          <div className="max-w-2xl mx-auto w-full px-5 pt-3 space-y-2.5">
            {showCustomCreator && (
              <form
                onSubmit={handleCreateCustomExercise}
                className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.1] space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold uppercase tracking-wider text-zinc-300">
                    {tr('trainer:builder.novoExercicioProprio')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCustomCreator(false)}
                    className="text-[12px] text-zinc-400 hover:text-white cursor-pointer"
                  >
                    {tr('trainer:builder.cancelar')}
                  </button>
                </div>
                {customError && (
                  <p className="text-[12px] text-rose-400 font-medium">{customError}</p>
                )}
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  maxLength={120}
                  placeholder={tr('trainer:builder.nomeDoExercicioEx')}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-base sm:text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/30"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customMuscle}
                    onChange={(e) => setCustomMuscle(e.target.value)}
                    maxLength={60}
                    placeholder={tr('trainer:builder.grupoMuscular')}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-base sm:text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/30"
                  />
                  <select
                    value={customEquipment}
                    onChange={(e) => setCustomEquipment(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-surface-2 border border-white/[0.1] text-base sm:text-[13px] text-white focus:outline-none focus:border-white/30"
                  >
                    <option value="other">{tr('trainer:builder.outroLivre')}</option>
                    {EQUIPMENT_FILTERS.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.label}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="url"
                  value={customVideoUrl}
                  onChange={(e) => setCustomVideoUrl(e.target.value)}
                  maxLength={500}
                  placeholder={tr('trainer:builder.linkDeVideoHttps')}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-base sm:text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/30"
                />
                <input
                  type="text"
                  value={customCues}
                  onChange={(e) => setCustomCues(e.target.value)}
                  maxLength={1000}
                  placeholder={tr('trainer:builder.notasTecnicasOuCues')}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-base sm:text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/30"
                />
                <button
                  type="submit"
                  disabled={savingCustom || customName.trim().length < 2}
                  className="glass-btn-primary bg-primary text-app w-full min-h-[44px] rounded-xl text-[13px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {savingCustom ? tr('trainer:builder.aGuardar') : tr('trainer:builder.guardarNaBiblioteca')}
                </button>
              </form>
            )}

            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={1.75} aria-hidden="true" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr('trainer:builder.pesquisarExercicioOuMusculo')}
                className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] text-base sm:text-[14px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/30"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setMuscleFilter(null)}
                className={`shrink-0 min-h-[44px] px-3 rounded-full text-[12px] font-semibold cursor-pointer ${
                  !muscleFilter ? 'bg-primary text-app' : 'bg-white/[0.04] text-zinc-300'
                }`}
              >
                {tr('trainer:builder.todos')}
              </button>
              {mergedMuscles.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setMuscleFilter(g)}
                  className={`shrink-0 min-h-[44px] px-3 rounded-full text-[12px] font-semibold cursor-pointer ${
                    muscleFilter === g ? 'bg-primary text-app' : 'bg-white/[0.04] text-zinc-300'
                  }`}
                >
                  {displayLabel(g)}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setEquipmentFilter(null)}
                className={`shrink-0 min-h-[44px] px-2.5 rounded-full text-[11px] font-semibold border cursor-pointer ${
                  !equipmentFilter ? 'bg-white border-white text-black' : 'bg-transparent border-white/[0.08] text-zinc-400'
                }`}
              >
                {tr('trainer:builder.todoOEquipamento')}
              </button>
              {EQUIPMENT_FILTERS.map((eq) => (
                <button
                  key={eq.id}
                  type="button"
                  onClick={() => setEquipmentFilter(equipmentFilter === eq.id ? null : eq.id)}
                  className={`shrink-0 min-h-[44px] px-2.5 rounded-full text-[11px] font-semibold border cursor-pointer ${
                    equipmentFilter === eq.id ? 'bg-white border-white text-black' : 'bg-transparent border-white/[0.08] text-zinc-400'
                  }`}
                >
                  {eq.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-3 max-w-2xl mx-auto w-full divide-y divide-white/[0.06]">
            {filteredLibrary.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-zinc-500">
                {tr('trainer:builder.nenhumExercicioEncontradoPara')}
              </p>
            ) : (
              filteredLibrary.map((ex) => {
                const isPreviewOpen = previewExerciseId === ex.id;
                const safeCustomVideo = ex.is_custom ? sanitizeVideoUrl(ex.video_url) : null;
                const hasPreview = Boolean(ex.video_url || (Array.isArray(ex.form_cues) && ex.form_cues.length > 0));
                return (
                  <div key={ex.id} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => addExercise(ex)}
                        className="flex-1 min-w-0 py-1 text-left cursor-pointer flex items-center justify-between gap-3 hover:bg-white/[0.02] rounded-lg transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <h4 className="text-[14px] font-semibold text-white truncate">{exerciseName(ex.name)}</h4>
                            {ex.is_custom && (
                              <span className="px-1.5 py-0.5 rounded bg-white text-black text-[10px] font-bold shrink-0">
                                {tr('trainer:builder.proprio')}
                              </span>
                            )}
                          </div>
                          <p className="text-[12px] text-zinc-400 tabular-nums truncate">
                            {[displayLabel(ex.primary_muscle), EQUIPMENT_LABELS[ex.equipment] || equipmentName(ex.equipment)].filter(Boolean).join(' · ')}
                          </p>
                        </div>
                        <Plus className="w-4 h-4 text-zinc-400 shrink-0" strokeWidth={2} />
                      </button>
                      {ex.is_custom && ex.custom_id && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCustomExercise(ex.custom_id);
                          }}
                          aria-label={tr('trainer:builder.remover', { name: exerciseName(ex.name) })}
                          className="w-9 h-9 rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-rose-400 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      )}
                      {hasPreview && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerHaptic(6);
                            setPreviewExerciseId(isPreviewOpen ? null : ex.id);
                          }}
                          aria-label={tr('trainer:builder.preVisualizar', { name: exerciseName(ex.name) })}
                          className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                            isPreviewOpen
                              ? 'bg-white border-white text-black'
                              : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Eye className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      )}
                    </div>
                    {isPreviewOpen && (
                      <div className="mt-2 p-2.5 rounded-xl bg-surface-2 border border-white/[0.08] flex items-start gap-3">
                        {ex.video_url && !ex.is_custom && (
                          <video
                            src={ex.video_url}
                            poster={ex.poster_url}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="w-28 h-20 rounded-lg object-cover bg-black shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          {safeCustomVideo && (
                            <a
                              href={safeCustomVideo}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.08] text-[11px] font-semibold text-white hover:bg-white/[0.14]"
                            >
                              <Video className="w-3.5 h-3.5" />
                              <span>{tr('trainer:builder.abrirVideoDeReferencia')}</span>
                            </a>
                          )}
                          {Array.isArray(ex.form_cues) && ex.form_cues.slice(0, 2).map((cue, idx) => (
                            <p key={idx} className="text-[11px] text-zinc-300 leading-snug">
                              · {cue}
                            </p>
                          ))}
                          {(!ex.form_cues || ex.form_cues.length === 0) && !safeCustomVideo && (
                            <p className="text-[11px] text-zinc-400">{tr('trainer:builder.videoDemonstrativoDoCatalogo')}</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {bulkTemplate && (
        <BulkAssignModal
          trainerId={trainerId}
          template={bulkTemplate}
          roster={roster}
          onClose={() => setBulkTemplate(null)}
          onAssigned={(count) => {
            setBulkTemplate(null);
            setTemplateFlashLabel(tr('trainer:builder.atribuidoA', { count: count, value: count === 1 ? tr('trainer:builder.atleta') : tr('trainer:builder.atletas') }));
            setTimeout(() => setTemplateFlashLabel(''), 2500);
            onBulkAssigned?.();
          }}
        />
      )}
    </div>
  );
}
