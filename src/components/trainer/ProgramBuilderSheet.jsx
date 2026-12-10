import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Trans } from 'react-i18next';
import { AnimatePresence } from 'motion/react';
import { useOverlay } from '../../hooks/useOverlay';
import {
  X,
  Search,
  Plus,
  Trash2,
  Video,
  Copy,
  Check,
  BookmarkPlus,
  Link2,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  MoreHorizontal,
  Pencil,
  Eye,
  Users
} from 'lucide-react';
import { EXERCISE_CATALOG } from '../../data/exerciseMedia.js';
import { REGION_BY_ID } from '../../data/muscleRegions.js';
import BulkAssignModal from './BulkAssignModal';
import { useScreenDialog } from '../../hooks/useScreenDialog';
import { ActionSheet } from '../ui/Sheet';
import ConfirmSheet from '../ui/ConfirmSheet';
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
import { currentLocale, tr } from '../../i18n/tr.js';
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
 * Prescrever ou editar um treino e gerir os modelos do PT (trainer_templates). Ao prescrever, a ordem é: o que o
 * atleta sente (dor, lesões, cansaço), repetir o último treino, modelos, título e exercícios.
 * `painReport`: { text } quando o último treino trouxe dor; o texto é a frase do atleta e pode faltar.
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
  painReport = null,
  healthDataMissing = false,
  athleteLatestWeights = null,
  onClose,
  onSaved
}) {
  useOverlay(onClose);
  // O Escape deste ecrã é tratado mais abaixo, porque fecha primeiro o catálogo
  const dialogRef = useScreenDialog();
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
  // Com um treino para repetir, ou a editar, os modelos ficam recolhidos
  const [modelsOpen, setModelsOpen] = useState(!lastProgram && !editingProgram);
  const [appliedStarterId, setAppliedStarterId] = useState(null);
  const [tplMenu, setTplMenu] = useState(null);
  const [rowMenuId, setRowMenuId] = useState(null);
  const [tplToDelete, setTplToDelete] = useState(null);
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
        if (tplMenu || rowMenuId || tplToDelete || bulkTemplate) return;
        if (pickerOpen) setPickerOpen(false);
        else onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pickerOpen, tplMenu, rowMenuId, tplToDelete, bulkTemplate, onClose]);

  const applyLastProgram = (pct) => {
    if (!lastProgram) return;
    triggerHaptic(10);
    setActiveProgression(pct);
    setModelsOpen(false);
    setAppliedStarterId(null);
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
    setAppliedStarterId(null);
    if (!templateOnly) setModelsOpen(false);
    setEditingTemplateId(null);
    setActiveProgression(null);
    setTitle(tpl.title || '');
    if (tpl.category) setCategory(tpl.category);
    setRows(mapStructureToRows(tpl.structure_json || [], 1));
  };

  const applyStarterTemplate = (tpl) => {
    triggerHaptic(10);
    setAppliedStarterId(tpl.id);
    if (!templateOnly) setModelsOpen(false);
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
    setAppliedStarterId(null);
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
    setTplToDelete(null);
    setSaveError('');
    try {
      const { error } = await deleteTemplate(tplId);
      if (error) {
        setSaveError(tr('trainer:builder.naoFoiPossivelEliminar'));
        return;
      }
      if (selectedTemplateId === tplId) setSelectedTemplateId(null);
      if (editingTemplateId === tplId) cancelEditTemplate();
      loadTrainerTemplates(true);
    } catch {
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
  const showClinicalBar = !templateOnly && (overloadedMuscles.length > 0 || lowRecovery || injuryList.length > 0 || healthDataMissing || Boolean(painReport));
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

  const appliedModel = templates.find((t) => t.id === selectedTemplateId) || STARTER_TEMPLATES.find((t) => t.id === appliedStarterId) || null;
  const showModels = templateOnly || modelsOpen;
  const menuIndex = rows.findIndex((x) => x.rowId === rowMenuId);
  const menuRow = rows[menuIndex];
  const menuRowLinked = menuIndex > 0 && Boolean(menuRow.supersetGroupId) && menuRow.supersetGroupId === rows[menuIndex - 1].supersetGroupId;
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

  // Tocar usa o modelo; na biblioteca, o "•••" tem as outras ações
  const modelRow = (tpl, isStarter) => {
    const isOn = isStarter ? appliedStarterId === tpl.id : selectedTemplateId === tpl.id || editingTemplateId === tpl.id;
    const hasMenu = !isStarter || (templateOnly && roster.length > 0);
    return (
      <div key={tpl.id} className="flex items-center">
        <button
          type="button"
          onClick={() => (isStarter ? applyStarterTemplate(tpl) : applyTemplate(tpl))}
          aria-pressed={isOn}
          className="flex-1 min-w-0 min-h-[60px] py-2 flex items-center gap-3 text-left cursor-pointer"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-body font-medium text-white truncate">{tpl.title}</span>
            <span className="block text-[13px] text-zinc-400 truncate tabular-nums">
              {[tr('trainer:builder.nExercicios', { count: (tpl.structure_json || []).length }), tpl.category].filter(Boolean).join(', ')}
            </span>
          </span>
          {isOn && <Check className="w-5 h-5 shrink-0 text-pro" strokeWidth={2} aria-hidden="true" />}
        </button>
        {hasMenu && (
          <button
            type="button"
            onClick={() => setTplMenu({ tpl, isStarter })}
            aria-label={tr('trainer:builder.maisOpcoes', { name: tpl.title })}
            className="w-11 h-11 -mr-2.5 shrink-0 rounded-full flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
          >
            <MoreHorizontal className="w-5 h-5" strokeWidth={1.75} />
          </button>
        )}
      </div>
    );
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[90] bg-app flex flex-col outline-none"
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
        <div className="max-w-2xl mx-auto px-5 pt-5 pb-8 space-y-6">
          {showClinicalBar && (
            <section aria-label={tr('trainer:builder.antesDePrescrever')} className="bg-surface-2 rounded-2xl px-4 py-3.5 text-[14px] text-zinc-300 space-y-1.5">
              {painReport && (
                <div className="pb-0.5">
                  <p className="text-body font-semibold text-rose-400">{tr('trainer:builder.dorNoUltimoTreino')}</p>
                  {painReport.text && <p className="mt-1 text-body text-white text-pretty">"{painReport.text}"</p>}
                </div>
              )}
              {injuryList.length > 0 && (
                <p>
                  <Trans i18nKey="trainer:builder.lesoesC0C0" values={{ value: injuryList.join(', ') }} components={{ c0: <span className="text-white" /> }} />
                </p>
              )}
              {overloadedMuscles.length > 0 && (
                <p>
                  <Trans i18nKey="trainer:builder.musculosCansados" values={{ value: overloadedMuscles.map((m) => REGION_BY_ID[m.muscle_id]?.label || m.muscle_id).join(', ') }} components={{ c0: <span className="text-white" /> }} />
                </p>
              )}
              {lowRecovery && (
                <p className="tabular-nums">
                  <Trans i18nKey="trainer:builder.recuperacaoBaixa" values={{ value: Math.round(Number(recoveryScore)) }} components={{ c0: <span className="text-white" /> }} />
                </p>
              )}
              {healthDataMissing && <p>{tr('trainer:common.falhaFicha')}</p>}
              {hasWeights && (
                <button type="button" onClick={applyDeload} className="!mt-3 min-h-[44px] px-4 rounded-full glass-btn text-white text-[14px] font-semibold tabular-nums cursor-pointer">
                  {tr('trainer:builder.baixarCargas')}
                </button>
              )}
            </section>
          )}

          {!templateOnly && !editingProgram && lastProgram && (
            <section aria-labelledby="builder-repeat">
              <h3 id="builder-repeat" className="text-body font-semibold text-white">{tr('trainer:builder.repetirOUltimo')}</h3>
              <p className="mt-0.5 text-[13px] text-zinc-400 truncate">{lastProgram.title}</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {PROGRESSION_STEPS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => applyLastProgram(pct)}
                    aria-pressed={activeProgression === pct}
                    className={`min-h-[44px] rounded-xl text-[14px] font-semibold tabular-nums border cursor-pointer transition-colors ${
                      activeProgression === pct ? 'bg-accent/70 text-white border-accent-hover' : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-zinc-200'
                    }`}
                  >
                    {pct === 0 ? tr('trainer:builder.mesmaCarga') : tr('trainer:builder.maisCarga', { pct: pct.toLocaleString(currentLocale()) })}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section>
            {templateOnly ? (
              templateFlashLabel && (
                <p role="status" className="mb-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-emerald-400">
                  <Check className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  {templateFlashLabel}
                </p>
              )
            ) : (
              <button
                type="button"
                onClick={() => { triggerHaptic(6); setModelsOpen(!modelsOpen); }}
                aria-expanded={modelsOpen}
                className="w-full min-h-[52px] flex items-center gap-3 text-left border-y border-white/[0.06] cursor-pointer"
              >
                <span className="shrink-0 text-body font-semibold text-white">{tr('trainer:builder.modelos')}</span>
                <span className="min-w-0 flex-1 text-right truncate text-[13px] text-zinc-400">{appliedModel?.title || ''}</span>
                <ChevronDown className={`w-5 h-5 shrink-0 text-zinc-400 transition-transform ${modelsOpen ? 'rotate-180' : ''}`} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
            {showModels && (
              <>
                {templates.length > 0 && <h3 className="pt-3 pb-1 text-[13px] text-zinc-400">{tr('trainer:builder.osMeusModelos')}</h3>}
                {templateOnly && templates.length === 0 && <p className="py-2 text-[14px] text-zinc-400">{tr('trainer:builder.aindaNaoTensModelos')}</p>}
                <div className="divide-y divide-white/[0.06]">{templates.map((tpl) => modelRow(tpl, false))}</div>
                {!editingProgram && (
                  <>
                    <h3 className="pt-4 pb-1 text-[13px] text-zinc-400">{tr('trainer:builder.modelosProntos')}</h3>
                    <div className="divide-y divide-white/[0.06]">{STARTER_TEMPLATES.map((tpl) => modelRow(tpl, true))}</div>
                  </>
                )}
              </>
            )}
          </section>

          {editingTemplateId && templateOnly && (
            <div className="flex items-center justify-between pl-4 pr-2 rounded-xl bg-accent/15 border border-accent-hover/40">
              <span className="text-[12px] font-semibold text-white">{tr('trainer:builder.aEditarModeloGuardado')}</span>
              <button
                type="button"
                onClick={cancelEditTemplate}
                className="min-h-[44px] px-2 text-[13px] font-semibold text-zinc-300 hover:text-white cursor-pointer"
              >
                {tr('trainer:builder.cancelar')}
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-4">
            <div>
              <label className="block text-[13px] text-zinc-400 mb-1.5">
                {templateOnly ? tr('trainer:builder.nomeDoModelo') : tr('trainer:builder.tituloDoTreino')}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-label={templateOnly ? tr('trainer:builder.nomeDoModelo') : tr('trainer:builder.tituloDoTreino')}
                placeholder={tr('trainer:builder.exPushAForca')}
                className="w-full px-3.5 min-h-[46px] rounded-xl bg-white/[0.03] border border-white/[0.08] text-white text-base sm:text-[15px] placeholder:text-zinc-500 focus:outline-none focus:border-accent-hover"
              />
            </div>
            {(templateOnly || saveAsTemplate) && (
              <div>
                <label className="block text-[13px] text-zinc-400 mb-1.5">
                  {tr('trainer:builder.categoria')}
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-label={tr('trainer:builder.categoria')}
                  placeholder={tr('trainer:builder.exUpperLower')}
                  className="w-full px-3.5 min-h-[46px] rounded-xl bg-white/[0.03] border border-white/[0.08] text-white text-base sm:text-[14px] placeholder:text-zinc-500 focus:outline-none focus:border-accent-hover"
                />
              </div>
            )}
          </div>

          <section>
            <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
              <span className="text-[13px] text-zinc-400 tabular-nums">
                {tr('trainer:builder.exercicios3', { length: rows.length })}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {matchedRealWeightCount > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => applyRealWeights(0)}
                      title={tr('trainer:builder.preencherCargasComO')}
                      className="min-h-[44px] px-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200 text-[13px] font-semibold cursor-pointer transition-colors"
                    >
                      {tr('trainer:builder.cargasReais')}
                    </button>
                    <button
                      type="button"
                      onClick={() => applyRealWeights(2.5)}
                      title={tr('trainer:builder.progredir25Sobre')}
                      className="min-h-[44px] px-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200 text-[13px] font-semibold tabular-nums cursor-pointer transition-colors"
                    >
                      {tr('trainer:builder.t25Reais')}
                    </button>
                  </>
                )}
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
                  const lastReal = templateOnly ? null : athleteLatestWeights?.[row.exerciseCode];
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
                          <span className="text-[12px] text-zinc-400 shrink-0 hidden sm:inline">
                            {[displayLabel(row.targetMuscle), EQUIPMENT_LABELS[row.equipment]].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setRowMenuId(row.rowId)}
                        aria-label={tr('trainer:builder.maisOpcoes', { name: exerciseName(row.name) })}
                        className="w-11 h-11 -mr-2.5 shrink-0 rounded-full flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                      >
                        <MoreHorizontal className="w-5 h-5" strokeWidth={1.75} />
                      </button>
                    </div>
                    {(linkedToPrev || lastReal) && (
                      <p className="!mt-0 text-[13px] text-zinc-400 tabular-nums">
                        {[linkedToPrev && tr('trainer:builder.emBiSet'), lastReal && tr('trainer:builder.real', { weightKg: Number(lastReal.weightKg).toLocaleString(currentLocale()), reps: lastReal.reps })].filter(Boolean).join('. ')}
                      </p>
                    )}

                    <div className="grid grid-cols-4 divide-x divide-white/[0.08] border-y border-white/[0.06]">
                      <label className="px-2 py-1.5 block min-w-0">
                        <span className="block truncate text-[12px] text-zinc-400">{tr('trainer:builder.series')}</span>
                        <input
                          type="number"
                          min="1"
                          value={row.sets}
                          onChange={(e) => updateRow(row.rowId, { sets: e.target.value })}
                          className="w-full mt-0.5 bg-transparent font-display font-bold text-white text-[16px] sm:text-[14px] tabular-nums focus:outline-none"
                        />
                      </label>
                      <label className="px-2 py-1.5 block min-w-0">
                        <span className="block truncate text-[12px] text-zinc-400">{tr('trainer:builder.reps')}</span>
                        <input
                          type="text"
                          value={row.repsRange}
                          onChange={(e) => updateRow(row.rowId, { repsRange: e.target.value })}
                          className="w-full mt-0.5 bg-transparent font-display font-bold text-white text-[16px] sm:text-[14px] tabular-nums focus:outline-none"
                        />
                      </label>
                      <label className="px-2 py-1.5 block min-w-0">
                        <span className="block truncate text-[12px] text-zinc-400">{tr('trainer:builder.cargaKg')}</span>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={row.targetWeight ?? ''}
                          placeholder={tr('trainer:builder.livre')}
                          onChange={(e) => updateRow(row.rowId, { targetWeight: e.target.value })}
                          className="w-full mt-0.5 bg-transparent font-display font-bold text-white text-[16px] sm:text-[14px] tabular-nums placeholder:text-zinc-500 focus:outline-none"
                        />
                      </label>
                      <label className="px-2 py-1.5 block min-w-0">
                        <span className="block truncate text-[12px] text-zinc-400">{tr('trainer:builder.descansoS')}</span>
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
                      aria-label={tr('trainer:builder.notaTecnicaParaEste')}
                      className="w-full min-h-[44px] px-1 bg-transparent border-b border-white/[0.05] focus:border-accent-hover text-zinc-200 text-base sm:text-[13px] placeholder:text-zinc-500 focus:outline-none"
                    />
                  </div>
                  );
                })}
              </div>
            )}
            {rows.length > 0 && (
              <button type="button" onClick={() => setPickerOpen(true)} className="mt-4 w-full min-h-[48px] rounded-full glass-btn text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
                <Plus className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                {tr('trainer:builder.adicionarExercicio')}
              </button>
            )}
          </section>

          {!templateOnly && (
            <>
              <div className="grid grid-cols-2 divide-x divide-white/[0.08] border-y border-white/[0.08]">
                <label className="pr-4 py-2.5 block">
                  <span className="block text-[13px] text-zinc-400">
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
                    className="w-full mt-1 bg-transparent font-display font-bold text-white text-[16px] tabular-nums placeholder:text-zinc-500 focus:outline-none"
                  />
                </label>
                <label className="pl-4 py-2.5 block">
                  <span className="block text-[13px] text-zinc-400">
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
                <label className="block text-[13px] text-zinc-400 mb-1.5">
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
                  <span className="text-[13px] text-zinc-400">
                    {tr('trainer:builder.diasDaSemanaOpcional')}
                  </span>
                  <span className="text-[13px] text-zinc-400 text-right">
                    {scheduledDays.length > 0 ? tr('trainer:builder.integraNoCalendarioDo') : tr('trainer:builder.cartaoAvulsoNaHome')}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1">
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
                            ? 'bg-accent/70 text-white border-accent-hover'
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
                  <span className="text-[13px] text-zinc-400">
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
                            ? 'bg-accent/70 text-white border-accent-hover'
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
                  className="w-full min-h-[52px] px-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex items-center justify-between cursor-pointer"
                >
                  <span className="text-[13px] font-medium text-zinc-200">
                    {tr('trainer:builder.periodizacaoEmBloco')}
                  </span>
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                      blockEnabled ? 'bg-accent/70 text-white border-accent-hover' : 'border-white/[0.2] bg-transparent'
                    }`}
                  >
                    {blockEnabled && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                  </span>
                </button>

                {blockEnabled && (
                  <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3">
                    <div>
                      <label className="block text-[13px] text-zinc-400 mb-1">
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
                        <label className="block text-[13px] text-zinc-400 mb-1">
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
                        <label className="block text-[13px] text-zinc-400 mb-1">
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
                      <span className="block text-[13px] text-zinc-400 mb-1.5">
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
                                  ? 'bg-accent/70 text-white border-accent-hover'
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
                className="w-full min-h-[52px] flex items-center justify-between gap-3 text-left cursor-pointer border-t border-white/[0.06]"
              >
                <span className="inline-flex items-center gap-2 text-[13px] text-zinc-300">
                  <BookmarkPlus className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
                  {tr('trainer:builder.guardarTambemNaBiblioteca')}
                </span>
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                    saveAsTemplate ? 'bg-accent/70 text-white border-accent-hover' : 'border-white/[0.2] bg-transparent'
                  }`}
                >
                  {saveAsTemplate && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                </span>
              </button>
            </>
          )}

        </div>
      </div>

      <div className="shrink-0 max-w-2xl mx-auto w-full px-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+14px)] border-t border-white/[0.08] bg-app">
        {saveError && <p role="alert" className="pb-3 text-[14px] text-rose-400">{saveError}</p>}
        <button
          type="button"
          onClick={save}
          disabled={!canSave}
          className="w-full min-h-[54px] rounded-full bg-primary text-app font-semibold text-body cursor-pointer disabled:bg-surface-2 disabled:text-zinc-500 disabled:cursor-not-allowed transition-colors"
        >
          {saving ? tr('trainer:builder.aGuardar') : primaryActionLabel}
        </button>
      </div>

      {pickerOpen && (
        <div className="fixed inset-0 z-[95] bg-app flex flex-col">
          <header className="shrink-0 border-b border-white/[0.08] pt-[max(env(safe-area-inset-top,0px),12px)] bg-surface/95 backdrop-blur-md">
            <div className="max-w-2xl mx-auto px-5 pt-2 pb-3 flex items-center justify-between gap-3">
              <h3 className="font-heading text-section font-semibold text-white tabular-nums truncate">
                {tr('trainer:builder.escolherExercicio')}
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
                  <span className="text-[14px] font-semibold text-white">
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
                  aria-label={tr('trainer:builder.nomeDoExercicioEx')}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-base sm:text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/30"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customMuscle}
                    onChange={(e) => setCustomMuscle(e.target.value)}
                    maxLength={60}
                    placeholder={tr('trainer:builder.grupoMuscular')}
                    aria-label={tr('trainer:builder.grupoMuscular')}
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
                  aria-label={tr('trainer:builder.linkDeVideoHttps')}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-base sm:text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/30"
                />
                <input
                  type="text"
                  value={customCues}
                  onChange={(e) => setCustomCues(e.target.value)}
                  maxLength={1000}
                  placeholder={tr('trainer:builder.notasTecnicasOuCues')}
                  aria-label={tr('trainer:builder.notasTecnicasOuCues')}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-base sm:text-[13px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/30"
                />
                <button
                  type="submit"
                  disabled={savingCustom || customName.trim().length < 2}
                  className="glass-btn text-white w-full min-h-[44px] rounded-full text-[14px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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
                aria-label={tr('trainer:builder.pesquisarExercicioOuMusculo')}
                className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] text-base sm:text-[14px] text-white placeholder-zinc-500 focus:outline-none focus:border-white/30"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setMuscleFilter(null)}
                className={`shrink-0 min-h-[44px] px-3 rounded-full text-[12px] font-semibold cursor-pointer ${
                  !muscleFilter ? 'bg-accent/70 text-white' : 'bg-white/[0.04] text-zinc-300'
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
                    muscleFilter === g ? 'bg-accent/70 text-white' : 'bg-white/[0.04] text-zinc-300'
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
                className={`shrink-0 min-h-[44px] px-2.5 rounded-full text-[13px] font-semibold border cursor-pointer ${
                  !equipmentFilter ? 'bg-accent/70 text-white border-accent-hover' : 'bg-transparent border-white/[0.08] text-zinc-400'
                }`}
              >
                {tr('trainer:builder.todoOEquipamento')}
              </button>
              {EQUIPMENT_FILTERS.map((eq) => (
                <button
                  key={eq.id}
                  type="button"
                  onClick={() => setEquipmentFilter(equipmentFilter === eq.id ? null : eq.id)}
                  className={`shrink-0 min-h-[44px] px-2.5 rounded-full text-[13px] font-semibold border cursor-pointer ${
                    equipmentFilter === eq.id ? 'bg-accent/70 text-white border-accent-hover' : 'bg-transparent border-white/[0.08] text-zinc-400'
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
                              <span className="px-1.5 py-0.5 rounded bg-white/[0.1] text-white text-[11px] font-semibold shrink-0">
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
                          className="w-11 h-11 rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-rose-400 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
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
                          className={`w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                            isPreviewOpen
                              ? 'bg-accent/70 text-white border-accent-hover'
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

      <AnimatePresence>
        {menuRow && (
          <ActionSheet
            key="row"
            title={exerciseName(menuRow.name)}
            onClose={() => setRowMenuId(null)}
            actions={[
              menuIndex > 0 && { id: 'up', icon: ArrowUp, label: tr('trainer:builder.moverParaCima'), onSelect: () => setRows((prev) => moveExerciseRow(prev, menuIndex, -1)) },
              menuIndex < rows.length - 1 && { id: 'down', icon: ArrowDown, label: tr('trainer:builder.moverParaBaixo'), onSelect: () => setRows((prev) => moveExerciseRow(prev, menuIndex, 1)) },
              menuIndex > 0 && { id: 'superset', icon: Link2, label: menuRowLinked ? tr('trainer:builder.separarDoAnterior') : tr('trainer:builder.juntarAoAnterior'), onSelect: () => toggleSuperset(menuIndex) },
              { id: 'remove', icon: Trash2, label: tr('trainer:builder.removerExercicio'), danger: true, onSelect: () => removeRow(menuRow.rowId) }
            ]}
          />
        )}
        {tplMenu && (
          <ActionSheet
            key="tpl"
            title={tplMenu.tpl.title}
            onClose={() => setTplMenu(null)}
            actions={[
              templateOnly && roster.length > 0 && { id: 'assign', icon: Users, label: tr('trainer:builder.atribuirAVariosAtletas'), onSelect: () => setBulkTemplate({ ...tplMenu.tpl, isStarter: tplMenu.isStarter }) },
              templateOnly && !tplMenu.isStarter && { id: 'edit', icon: Pencil, label: tr('trainer:builder.editarModelo'), onSelect: () => startEditTemplate(tplMenu.tpl) },
              templateOnly && { id: 'copy', icon: Copy, label: tr('trainer:builder.criarAPartirDeste'), onSelect: () => (tplMenu.isStarter ? applyStarterTemplate(tplMenu.tpl) : applyTemplate(tplMenu.tpl)) },
              !tplMenu.isStarter && { id: 'delete', icon: Trash2, label: tr('trainer:builder.eliminarModelo'), danger: true, onSelect: () => setTplToDelete(tplMenu.tpl) }
            ]}
          />
        )}
        {tplToDelete && (
          <ConfirmSheet
            key="delete"
            title={tr('trainer:builder.eliminarEste', { title: tplToDelete.title })}
            message={tr('trainer:builder.eliminarDetalhe')}
            confirmLabel={tr('trainer:builder.eliminarModelo')}
            onConfirm={() => handleDeleteTemplate(tplToDelete.id)}
            onCancel={() => setTplToDelete(null)}
          />
        )}
      </AnimatePresence>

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
