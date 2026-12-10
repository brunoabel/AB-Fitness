import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Trans } from 'react-i18next';
import {
  Activity,
  ArrowLeftRight,
  Camera,
  Check,
  ChevronDown,
  ClipboardCheck,
  Plus,
  Ruler,
  Send,
  ShieldAlert,
  Trash2,
  X
} from 'lucide-react';
import AssessmentCompareSheet from './AssessmentCompareSheet';
import {
  CIRCUMFERENCE_SITES,
  PROTOCOLS,
  SKINFOLD_SITES,
  bodyMassIndex,
  computeComposition,
  equationSexFromProfile,
  protocolsForSex,
  waistHipRatio
} from '../../utils/bodyComposition';
import {
  HISTORY_QUESTIONS,
  MAX_EXTRA_QUESTIONS,
  PARQ_QUESTIONS,
  parqNeedsClearance,
  sanitizeExtraQuestions
} from '../../data/anamnesisQuestions';
import {
  createAssessment,
  deleteAssessment,
  getLatestAnamnesis,
  getPhotoUrls,
  getTrainerAnamnesisForm,
  listAssessments,
  requestAnamnesis,
  saveTrainerAnamnesisForm,
  uploadAssessmentPhoto
} from '../../services/assessmentService';
import { triggerHaptic } from '../../utils/audio';
import { tr, decimalMark } from '../../i18n/tr.js';

const PHOTO_SLOT_LABELS = {
  get front() { return tr('profile:bodyData.frente'); },
  get side() { return tr('profile:bodyData.lado'); },
  get back() { return tr('profile:bodyData.costas'); }
};

const INPUT_CLASS =
  'w-full min-h-[44px] px-3 rounded-xl bg-white/[0.03] border border-white/[0.08] text-base sm:text-[13px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30 tabular-nums';

const fmtDate = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString(tr('common:localeTag'), { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return '';
  }
};

const fmtNum = (val, digits = 1) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  return n.toFixed(digits).replace('.', decimalMark());
};

const leanMassFromRow = (row) => {
  const w = Number(row?.weight_kg);
  const bf = Number(row?.body_fat_pct);
  if (!Number.isFinite(w) || !Number.isFinite(bf) || w <= 0 || bf <= 0) return null;
  return Math.round((w * (1 - bf / 100)) * 10) / 10;
};

const formatAnswerValue = (q, value) => {
  if (value === true) return tr('common:words.sim');
  if (value === false) return tr('common:words.nao');
  if (q.id === 'sono_horas') return `${value} h`;
  if (q.id === 'stress') return `${value}/5`;
  return String(value);
};

/**
 * Secção clínica do Trainer Hub: Anamnese + Avaliação física com dobras, perímetros e fotos privadas.
 * Segue a estética OLED aberta em camadas sem pilhas de cartões.
 */
export default function AthleteAssessmentsPanel({ athleteId, trainerId, athleteFitness }) {
  const requestKey = `${athleteId}:${trainerId}`;
  const [loadedKey, setLoadedKey] = useState(null);
  const loading = loadedKey !== requestKey;
  const [loadNotice, setLoadNotice] = useState('');
  const [assessments, setAssessments] = useState([]);
  const [photoUrls, setPhotoUrls] = useState({});
  const [anamnesis, setAnamnesis] = useState(null);
  const [extraQuestions, setExtraQuestions] = useState([]);

  // Estados de UI da anamnese
  const [showAnswers, setShowAnswers] = useState(false);
  const [showExtraEditor, setShowExtraEditor] = useState(false);
  const [extraDrafts, setExtraDrafts] = useState([]);
  const [newExtraInput, setNewExtraInput] = useState('');
  const [savingExtras, setSavingExtras] = useState(false);
  const [requestingAnamnesis, setRequestingAnamnesis] = useState(false);
  const [requestSentFlash, setRequestSentFlash] = useState(false);

  // Estados da nova avaliação física
  const [creating, setCreating] = useState(false);
  const [sex, setSex] = useState('male');
  const [age, setAge] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [protocol, setProtocol] = useState('pollock3');
  const [manualBf, setManualBf] = useState('');
  const [skinfolds, setSkinfolds] = useState({});
  const [circumferences, setCircumferences] = useState({});
  const [showCircumferences, setShowCircumferences] = useState(false);
  const [pendingPhotos, setPendingPhotos] = useState({});
  const [photoPreviews, setPhotoPreviews] = useState({});
  const [notes, setNotes] = useState('');
  const [savingAssessment, setSavingAssessment] = useState(false);
  const [panelError, setPanelError] = useState('');

  // Histórico expandido, comparador & lightbox
  const [expandedId, setExpandedId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  const previewsRef = useRef({});
  useEffect(() => {
    previewsRef.current = photoPreviews;
  }, [photoPreviews]);

  const revokePreviews = () => {
    Object.values(previewsRef.current || {}).forEach((url) => {
      if (url) URL.revokeObjectURL(url);
    });
  };

  useEffect(() => () => revokePreviews(), []);

  const resetFormFromFitness = () => {
    const defaultSex = equationSexFromProfile(athleteFitness?.gender) || 'male';
    const avail = protocolsForSex(defaultSex);
    setSex(defaultSex);
    setAge(athleteFitness?.age ? String(athleteFitness.age) : '');
    setWeightKg(athleteFitness?.weight_kg || athleteFitness?.weight ? String(athleteFitness.weight_kg || athleteFitness.weight) : '');
    setHeightCm(athleteFitness?.height_cm || athleteFitness?.height ? String(athleteFitness.height_cm || athleteFitness.height) : '');
    setProtocol(avail.some((p) => p.id === 'pollock3') ? 'pollock3' : (avail[0]?.id || 'none'));
    setManualBf('');
    setSkinfolds({});
    setCircumferences({});
    setShowCircumferences(false);
    revokePreviews();
    setPendingPhotos({});
    setPhotoPreviews({});
    setNotes('');
    setPanelError('');
  };

  useEffect(() => {
    let alive = true;
    const requestedId = athleteId;
    const currentKey = `${athleteId}:${trainerId}`;

    Promise.all([
      listAssessments(requestedId),
      getLatestAnamnesis(requestedId),
      getTrainerAnamnesisForm(trainerId)
    ])
      .then(async ([assRes, anamRes, formRes]) => {
        if (!alive) return;
        setLoadNotice('');
        setPanelError('');
        setCreating(false);
        setShowAnswers(false);
        setShowExtraEditor(false);
        setExpandedId(null);
        setConfirmDeleteId(null);
        setCompareOpen(false);
        setLightboxPhoto(null);

        const rows = assRes.data || [];
        setAssessments(rows);
        setAnamnesis(anamRes.data || null);
        const qList = formRes.data || [];
        setExtraQuestions(qList);
        setExtraDrafts(qList);

        if (assRes.error && anamRes.error) {
          setLoadNotice(tr('trainer:assessments.naoFoiPossivelCarregar'));
        }

        if (rows.length > 0) {
          const urlsRes = await getPhotoUrls(rows);
          if (alive) {
            setPhotoUrls(urlsRes.data || {});
          }
        } else {
          setPhotoUrls({});
        }
      })
      .catch(() => {
        if (alive) {
          setLoadNotice(tr('trainer:assessments.naoFoiPossivelCarregar'));
        }
      })
      .finally(() => {
        if (alive) setLoadedKey(currentKey);
      });

    return () => {
      alive = false;
    };
  }, [athleteId, trainerId]);

  const handleSexChange = (nextSex) => {
    triggerHaptic(6);
    setSex(nextSex);
    if (protocol !== 'none') {
      const avail = protocolsForSex(nextSex);
      if (!avail.some((p) => p.id === protocol)) {
        setProtocol(avail[0]?.id || 'pollock3');
      }
    }
  };

  const handlePhotoSelect = (view, file) => {
    if (!file) return;
    setPendingPhotos((prev) => ({ ...prev, [view]: file }));
    setPhotoPreviews((prev) => {
      if (prev[view]) URL.revokeObjectURL(prev[view]);
      return { ...prev, [view]: URL.createObjectURL(file) };
    });
  };

  const clearPhotoSlot = (view) => {
    setPendingPhotos((prev) => {
      const next = { ...prev };
      delete next[view];
      return next;
    });
    setPhotoPreviews((prev) => {
      if (prev[view]) URL.revokeObjectURL(prev[view]);
      const next = { ...prev };
      delete next[view];
      return next;
    });
  };

  const liveComposition = useMemo(() => {
    if (protocol === 'none') return null;
    return computeComposition({
      protocol,
      sex,
      age,
      weightKg,
      skinfolds,
      manualBodyFatPct: manualBf
    });
  }, [protocol, sex, age, weightKg, skinfolds, manualBf]);

  const liveBmi = useMemo(() => bodyMassIndex(weightKg, heightCm), [weightKg, heightCm]);
  const liveWhr = useMemo(() => waistHipRatio(circumferences), [circumferences]);

  const handleRequestAnamnesis = async () => {
    if (requestingAnamnesis) return;
    triggerHaptic(10);
    setRequestingAnamnesis(true);
    setPanelError('');
    const { error } = await requestAnamnesis(athleteId);
    setRequestingAnamnesis(false);
    if (error) {
      setPanelError(error);
      return;
    }
    setRequestSentFlash(true);
    setTimeout(() => setRequestSentFlash(false), 3000);
  };

  const handleAddExtraQuestion = () => {
    const q = newExtraInput.trim();
    if (!q) return;
    const next = sanitizeExtraQuestions([...extraDrafts, q]);
    setExtraDrafts(next);
    setNewExtraInput('');
  };

  const handleSaveExtras = async () => {
    if (savingExtras) return;
    triggerHaptic(10);
    setSavingExtras(true);
    setPanelError('');
    const { data, error } = await saveTrainerAnamnesisForm(trainerId, extraDrafts);
    setSavingExtras(false);
    if (error) {
      setPanelError(error);
      return;
    }
    setExtraQuestions(data || []);
    setExtraDrafts(data || []);
    setShowExtraEditor(false);
  };

  const handleSaveAssessment = async (e) => {
    e.preventDefault();
    if (savingAssessment) return;
    setPanelError('');

    const hasAnyInput = Boolean(
      weightKg ||
      heightCm ||
      notes.trim() ||
      Object.values(circumferences).some(Boolean) ||
      Object.values(skinfolds).some(Boolean) ||
      manualBf ||
      Object.values(pendingPhotos).some(Boolean)
    );
    if (!hasAnyInput) {
      setPanelError(tr('trainer:assessments.preenchePeloMenosO'));
      return;
    }

    setSavingAssessment(true);
    triggerHaptic(12);
    const { data: created, error } = await createAssessment(trainerId, athleteId, {
      equationSex: sex,
      age,
      weightKg,
      heightCm,
      protocol,
      skinfolds: protocol === 'none' || protocol === 'manual' ? {} : skinfolds,
      circumferences,
      bodyFatPct: liveComposition?.bodyFatPct ?? null,
      notes
    });

    if (error || !created) {
      setSavingAssessment(false);
      setPanelError(error || tr('trainer:assessments.naoFoiPossivelGuardar'));
      return;
    }

    let latestRow = created;
    for (const view of ['front', 'side', 'back']) {
      const file = pendingPhotos[view];
      if (!file) continue;
      const up = await uploadAssessmentPhoto(latestRow, view, file);
      if (up.data) latestRow = up.data;
    }

    const updatedList = [latestRow, ...assessments.filter((r) => r.id !== latestRow.id)];
    setAssessments(updatedList);
    if (Object.values(latestRow.photos || {}).some(Boolean)) {
      const urlsRes = await getPhotoUrls(updatedList);
      if (urlsRes.data) setPhotoUrls(urlsRes.data);
    }

    setSavingAssessment(false);
    setCreating(false);
    revokePreviews();
    setPendingPhotos({});
    setPhotoPreviews({});
    setExpandedId(latestRow.id);
    triggerHaptic([12, 30, 12]);
  };

  const handleDeleteRow = async (row) => {
    if (confirmDeleteId !== row.id) {
      triggerHaptic(8);
      setConfirmDeleteId(row.id);
      return;
    }
    triggerHaptic([20, 30]);
    setConfirmDeleteId(null);
    const { error } = await deleteAssessment(row);
    if (error) {
      setPanelError(error);
      return;
    }
    setAssessments((prev) => prev.filter((item) => item.id !== row.id));
    if (expandedId === row.id) setExpandedId(null);
  };

  const availableProtocols = useMemo(() => protocolsForSex(sex), [sex]);
  const activeSites = protocol !== 'none' && protocol !== 'manual' ? (PROTOCOLS[protocol]?.sites[sex] || []) : [];

  const parqPositive = useMemo(
    () => (anamnesis?.answers ? PARQ_QUESTIONS.filter((q) => anamnesis.answers[q.id] === true) : []),
    [anamnesis]
  );
  const anamnesisNeedsClearance = anamnesis?.answers ? parqNeedsClearance(anamnesis.answers) : false;

  return (
    <section className="space-y-6 py-5">
      {loadNotice && (
        <p className="text-[12px] text-zinc-400 leading-relaxed">{loadNotice}</p>
      )}
      {panelError && (
        <p className="text-[12px] text-rose-400" role="alert">
          {panelError}
        </p>
      )}

      {/* 1. ANAMNESE & PAR-Q */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-heading text-section font-semibold text-white flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
              <span>{tr('trainer:assessments.anamneseClinica')}</span>
            </h3>
            <p className="text-[12px] text-zinc-400 mt-0.5 flex items-center gap-2 flex-wrap">
              {loading ? (
                <span>{tr('trainer:assessments.aCarregar')}</span>
              ) : anamnesis ? (
                <>
                  <span className="tabular-nums">{tr('trainer:assessments.preenchidaA', { date: fmtDate(anamnesis.submitted_at) })}</span>
                  {anamnesisNeedsClearance ? (
                    <span className="inline-flex items-center gap-1 text-rose-300 font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.9} />
                      <span>{tr('trainer:assessments.requerAtencaoMedicaPar', { count: parqPositive.length })}</span>
                    </span>
                  ) : (
                    <span className="text-emerald-400 font-medium">{tr('trainer:assessments.parQApto')}</span>
                  )}
                </>
              ) : (
                <span>{tr('trainer:assessments.aindaSemAnamnesePreenchida')}</span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {requestSentFlash ? (
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-400 px-2">
                <Check className="w-3.5 h-3.5" strokeWidth={2.25} />
                {tr('trainer:assessments.pedidoEnviado')}
              </span>
            ) : (
              <button
                type="button"
                onClick={handleRequestAnamnesis}
                disabled={requestingAnamnesis}
                className="min-h-[44px] px-3.5 rounded-full bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.09] text-zinc-100 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
              >
                <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{anamnesis ? tr('trainer:assessments.pedirAtualizacao') : tr('trainer:assessments.pedirAnamnese')}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 text-[13px]">
          {anamnesis && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setShowAnswers((v) => !v);
              }}
              aria-expanded={showAnswers}
              className="text-zinc-300 hover:text-white font-medium inline-flex items-center gap-1 cursor-pointer min-h-[44px]"
            >
              <span>{showAnswers ? tr('trainer:assessments.ocultarRespostas') : tr('trainer:assessments.verRespostas')}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showAnswers ? 'rotate-180' : ''}`}
                strokeWidth={2}
              />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setExtraDrafts(extraQuestions);
              setShowExtraEditor((v) => !v);
            }}
            aria-expanded={showExtraEditor}
            className="text-zinc-400 hover:text-white font-medium cursor-pointer min-h-[44px] tabular-nums"
          >
            {showExtraEditor ? tr('trainer:assessments.fecharPerguntasExtra') : tr('trainer:assessments.perguntasExtra', { length: extraQuestions.length })}
          </button>
        </div>

        {showAnswers && anamnesis?.answers && (
          <div className="border-l-2 border-white/[0.14] pl-3.5 py-1 space-y-3 text-[12px]">
            {parqPositive.length > 0 ? (
              <div className="space-y-1">
                <p className="font-semibold text-rose-300">{tr('trainer:assessments.alertasDeProntidaoPar')}</p>
                {parqPositive.map((q) => (
                  <p key={q.id} className="text-zinc-200 leading-snug">
                    · {q.text}
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-emerald-300 font-medium">
                {tr('trainer:assessments.todasAs7Perguntas')}
              </p>
            )}

            <div className="space-y-1.5">
              {HISTORY_QUESTIONS.map((q) => {
                const val = anamnesis.answers[q.id];
                if (val == null || val === '') return null;
                return (
                  <div key={q.id} className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-4 border-b border-white/[0.05] pb-1.5">
                    <span className="text-zinc-400">{q.text}</span>
                    <span className="text-zinc-100 font-medium sm:text-right">{formatAnswerValue(q, val)}</span>
                  </div>
                );
              })}
              {Array.isArray(anamnesis.answers.extras) && anamnesis.answers.extras.map((item, idx) => (
                <div key={idx} className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-4 border-b border-white/[0.05] pb-1.5">
                  <span className="text-zinc-400">{item.question}</span>
                  <span className="text-zinc-100 font-medium sm:text-right">{item.answer}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {showExtraEditor && (
          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-3">
            <p className="text-[12px] text-zinc-400 leading-snug">
              {tr('trainer:assessments.perguntasProprias', { max: MAX_EXTRA_QUESTIONS })}
            </p>
            {extraDrafts.length > 0 && (
              <ul className="space-y-1.5">
                {extraDrafts.map((q, idx) => (
                  <li key={`${idx}-${q}`} className="flex items-center justify-between gap-2 border-b border-white/[0.05] text-[13px] text-zinc-200">
                    <span className="min-w-0 py-2">{q}</span>
                    <button
                      type="button"
                      onClick={() => setExtraDrafts((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={tr('trainer:assessments.removerPergunta', { q: q })}
                      className="w-11 h-11 -mr-2 rounded-full text-zinc-400 hover:text-rose-400 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {extraDrafts.length < MAX_EXTRA_QUESTIONS && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newExtraInput}
                  onChange={(e) => setNewExtraInput(e.target.value.slice(0, 200))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddExtraQuestion();
                    }
                  }}
                  placeholder={tr('trainer:assessments.exQuantasRefeicoesFazes')}
                  aria-label={tr('trainer:assessments.novaPergunta')}
                  className={`${INPUT_CLASS} flex-1`}
                />
                <button
                  type="button"
                  onClick={handleAddExtraQuestion}
                  className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.09] text-white text-[12px] font-semibold cursor-pointer shrink-0"
                >
                  {tr('trainer:assessments.adicionar')}
                </button>
              </div>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveExtras}
                disabled={savingExtras}
                className="min-h-[44px] px-4 rounded-full glass-btn text-white text-[12px] font-bold cursor-pointer disabled:opacity-50"
              >
                {savingExtras ? tr('trainer:assessments.aGuardar') : tr('trainer:assessments.guardarPerguntas')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. AVALIAÇÃO FÍSICA (COMPOSIÇÃO CORPORAL, PERÍMETROS E FOTOS) */}
      <div className="space-y-3 pt-2 border-t border-white/[0.08]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-heading text-section font-semibold text-white flex items-center gap-2">
              <Ruler className="w-4 h-4 text-zinc-400" strokeWidth={1.75} />
              <span>{tr('trainer:assessments.avaliacaoFisica')}</span>
            </h3>
            <p className="text-[12px] text-zinc-500 tabular-nums mt-0.5">
              {assessments.length} {assessments.length === 1 ? tr('trainer:assessments.registo') : tr('trainer:assessments.registos')}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {assessments.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setCompareOpen(true);
                }}
                className="min-h-[44px] px-3.5 rounded-full glass-btn text-zinc-100 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                <span>{tr('trainer:assessments.comparar')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                if (!creating) {
                  resetFormFromFitness();
                  setCreating(true);
                } else {
                  setCreating(false);
                }
              }}
              className={`min-h-[44px] px-4 rounded-full text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                creating
                  ? 'bg-white/[0.08] text-zinc-200 hover:bg-white/[0.12]'
                  : 'glass-btn text-white'
              }`}
            >
              {creating ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />}
              <span>{creating ? tr('trainer:assessments.cancelar') : tr('trainer:assessments.nova')}</span>
            </button>
          </div>
        </div>

        {creating && (
          <form onSubmit={handleSaveAssessment} className="p-4 rounded-2xl bg-surface border border-white/[0.09] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-zinc-300">
                {tr('trainer:assessments.equacaoBiologica')}
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-white/[0.04] border border-white/[0.08]">
                {[
                  { id: 'male', label: tr('trainer:assessments.masculino') },
                  { id: 'female', label: tr('trainer:assessments.feminino') }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSexChange(opt.id)}
                    aria-pressed={sex === opt.id}
                    className={`min-h-[44px] px-3 rounded-full text-[13px] font-semibold cursor-pointer transition-colors ${
                      sex === opt.id ? 'bg-accent/70 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="space-y-1">
                <span className="text-[13px] text-zinc-400 block">{tr('trainer:assessments.pesoKg')}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="76.5"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="space-y-1">
                <span className="text-[13px] text-zinc-400 block">{tr('trainer:assessments.alturaCm')}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="178"
                  className={INPUT_CLASS}
                />
              </label>
              <label className="space-y-1">
                <span className="text-[13px] text-zinc-400 block">{tr('trainer:assessments.idade')}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="28"
                  className={INPUT_CLASS}
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="text-[13px] text-zinc-400 block">{tr('trainer:assessments.protocoloDeComposicaoCorporal')}</span>
              <select
                value={protocol}
                onChange={(e) => setProtocol(e.target.value)}
                className={INPUT_CLASS}
              >
                {availableProtocols.map((p) => (
                  <option key={p.id} value={p.id} className="bg-zinc-950 text-white">
                    {p.label}
                  </option>
                ))}
                <option value="none" className="bg-zinc-950 text-white">
                  {tr('trainer:assessments.apenasPesoEPerimetros')}
                </option>
              </select>
            </div>

            {protocol === 'manual' && (
              <label className="block space-y-1 max-w-[180px]">
                <span className="text-[13px] text-zinc-400 block">{tr('trainer:assessments.deGorduraManual')}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={manualBf}
                  onChange={(e) => setManualBf(e.target.value)}
                  placeholder="14.5"
                  className={INPUT_CLASS}
                />
              </label>
            )}

            {activeSites.length > 0 && (
              <div className="space-y-2">
                <span className="text-[13px] font-semibold text-zinc-300 block">
                  {tr('trainer:assessments.dobrasCutaneasMm')}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {activeSites.map((site) => (
                    <label key={site} className="space-y-1">
                      <span className="text-[13px] text-zinc-400 block truncate">
                        {SKINFOLD_SITES[site] || site}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={skinfolds[site] ?? ''}
                        onChange={(e) => setSkinfolds((prev) => ({ ...prev, [site]: e.target.value }))}
                        placeholder="mm"
                        className={INPUT_CLASS}
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {(liveComposition?.bodyFatPct != null || liveBmi != null || liveWhr != null) && (
              <div className="py-3 border-y border-white/[0.08] grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {liveComposition?.bodyFatPct != null && (
                  <div>
                    <span className="text-[12px] text-zinc-400 block">{tr('trainer:assessments.gordura')}</span>
                    <span className="font-display text-[18px] font-bold text-white tabular-nums">
                      {fmtNum(liveComposition.bodyFatPct)}%
                    </span>
                  </div>
                )}
                {liveComposition?.leanMassKg != null && (
                  <div>
                    <span className="text-[12px] text-zinc-400 block">{tr('trainer:assessments.massaMagra')}</span>
                    <span className="font-display text-[18px] font-bold text-white tabular-nums">
                      {tr('trainer:assessments.kg', { num: fmtNum(liveComposition.leanMassKg) })}
                    </span>
                  </div>
                )}
                {liveBmi != null && (
                  <div>
                    <span className="text-[12px] text-zinc-400 block">{tr('trainer:assessments.imc')}</span>
                    <span className="font-display text-[18px] font-bold text-white tabular-nums">
                      {fmtNum(liveBmi)}
                    </span>
                  </div>
                )}
                {liveWhr != null && (
                  <div>
                    <span className="text-[12px] text-zinc-400 block">{tr('trainer:assessments.rcq')}</span>
                    <span className="font-display text-[18px] font-bold text-white tabular-nums">
                      {fmtNum(liveWhr, 2)}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setShowCircumferences((v) => !v);
                }}
                aria-expanded={showCircumferences}
                className="min-h-[44px] text-[13px] font-semibold text-zinc-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{tr('trainer:assessments.perimetrosCm')}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${showCircumferences ? 'rotate-180' : ''}`}
                  strokeWidth={2}
                />
              </button>

              {showCircumferences && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                  {Object.entries(CIRCUMFERENCE_SITES).map(([site, label]) => (
                    <label key={site} className="space-y-1">
                      <span className="text-[13px] text-zinc-400 block truncate">{label}</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={circumferences[site] ?? ''}
                        onChange={(e) => setCircumferences((prev) => ({ ...prev, [site]: e.target.value }))}
                        placeholder="cm"
                        className={INPUT_CLASS}
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <span className="text-[13px] font-semibold text-zinc-300 block">
                {tr('trainer:assessments.fotosPrivadasDeEvolucao')}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['front', 'side', 'back']).map((view) => {
                  const preview = photoPreviews[view];
                  return (
                    <div key={view} className="relative aspect-[3/4] rounded-xl bg-white/[0.03] border border-dashed border-white/[0.12] overflow-hidden flex flex-col items-center justify-center text-center">
                      {preview ? (
                        <>
                          <img src={preview} alt={PHOTO_SLOT_LABELS[view]} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => clearPhotoSlot(view)}
                            aria-label={tr('trainer:assessments.removerFoto', { value: PHOTO_SLOT_LABELS[view] })}
                            className="absolute top-0 right-0 w-11 h-11 text-white flex items-center justify-center cursor-pointer"
                          >
                            <span className="w-7 h-7 rounded-full bg-black/75 flex items-center justify-center">
                              <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                            </span>
                          </button>
                        </>
                      ) : (
                        <label className="w-full h-full flex flex-col items-center justify-center gap-1 cursor-pointer text-zinc-400 hover:text-white px-2">
                          <Camera className="w-4 h-4" strokeWidth={1.75} />
                          <span className="text-[11px] font-medium">{PHOTO_SLOT_LABELS[view]}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handlePhotoSelect(view, file);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-[13px] text-zinc-400 block">{tr('trainer:assessments.observacoesClinicas')}</span>
              <textarea
                rows={2}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={tr('trainer:assessments.posturaSimetriaObjetivosPara')}
                className={`${INPUT_CLASS} py-2.5 resize-none`}
              />
            </label>

            <button
              type="submit"
              disabled={savingAssessment}
              className="w-full min-h-[48px] rounded-full glass-btn text-white font-bold text-[13px] cursor-pointer disabled:opacity-50 transition-colors"
            >
              {savingAssessment ? tr('trainer:assessments.aGuardarAvaliacao') : tr('trainer:assessments.guardarAvaliacao')}
            </button>
          </form>
        )}

        {assessments.length === 0 ? (
          <p className="py-4 border-y border-white/[0.06] text-[13px] text-zinc-400">
            {tr('trainer:assessments.semAvaliacoesFisicasRegistadas')}
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06] border-y border-white/[0.08]">
            {assessments.map((row, idx) => {
              const prev = assessments[idx + 1] || null;
              const isOpen = expandedId === row.id;
              const leanMass = leanMassFromRow(row);
              const bmi = bodyMassIndex(row.weight_kg, row.height_cm);
              const whr = waistHipRatio(row.circumferences);
              const bfDelta =
                row.body_fat_pct != null && prev?.body_fat_pct != null
                  ? Math.round((Number(row.body_fat_pct) - Number(prev.body_fat_pct)) * 10) / 10
                  : null;
              const weightDelta =
                row.weight_kg != null && prev?.weight_kg != null
                  ? Math.round((Number(row.weight_kg) - Number(prev.weight_kg)) * 10) / 10
                  : null;
              const skinfoldEntries = Object.entries(row.skinfolds || {}).filter(([, v]) => v > 0);
              const circEntries = Object.entries(row.circumferences || {}).filter(([, v]) => v > 0);
              const photoEntries = (['front', 'side', 'back']).filter((v) => row.photos?.[v] && photoUrls[row.photos[v]]);

              return (
                <div key={row.id} className="py-3 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      setConfirmDeleteId(null);
                      setExpandedId(isOpen ? null : row.id);
                    }}
                    className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-white tabular-nums flex items-center gap-2 flex-wrap">
                        <span>{fmtDate(row.assessed_at)}</span>
                        {row.weight_kg != null && (
                          <span className="text-zinc-300">{tr('trainer:assessments.kg', { num: fmtNum(row.weight_kg) })}</span>
                        )}
                        {row.body_fat_pct != null && (
                          <span className="text-white">{fmtNum(row.body_fat_pct)}% G</span>
                        )}
                        {leanMass != null && (
                          <span className="text-zinc-400 font-normal text-[12px]">
                            {tr('trainer:assessments.kgMagra', { num: fmtNum(leanMass) })}
                          </span>
                        )}
                      </p>
                      {(bfDelta != null || weightDelta != null) && (
                        <p className="text-[12px] text-zinc-400 tabular-nums mt-0.5 flex items-center gap-2">
                          {bfDelta != null && (
                            <span className={bfDelta <= 0 ? 'text-emerald-400' : 'text-zinc-300'}>
                              {bfDelta > 0 ? `+${fmtNum(bfDelta)}` : fmtNum(bfDelta)}% G
                            </span>
                          )}
                          {weightDelta != null && (
                            <span>
                              {tr('trainer:assessments.kgPeso', { value: weightDelta > 0 ? `+${fmtNum(weightDelta)}` : fmtNum(weightDelta) })}
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      strokeWidth={1.75}
                    />
                  </button>

                  {isOpen && (
                    <div className="pt-1 pl-3 border-l-2 border-white/[0.12] space-y-3 text-[12px]">
                      <div className="flex flex-wrap items-center gap-3 text-zinc-400 tabular-nums">
                        <span className="inline-flex items-center gap-1 text-zinc-200 font-medium">
                          <Activity className="w-3.5 h-3.5 text-zinc-400" strokeWidth={1.75} />
                          {PROTOCOLS[row.protocol]?.label || tr('trainer:assessments.pesoEPerimetros')}
                        </span>
                        {bmi != null && <span>{tr('trainer:assessments.imc2', { num: fmtNum(bmi) })}</span>}
                        {whr != null && <span>{tr('trainer:assessments.rcq2', { num: fmtNum(whr, 2) })}</span>}
                      </div>

                      {skinfoldEntries.length > 0 && (
                        <div className="space-y-1">
                          <span className="text-[12px] text-zinc-400 block">{tr('trainer:assessments.dobrasCutaneas')}</span>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-zinc-200 tabular-nums">
                            {skinfoldEntries.map(([k, v]) => (
                              <span key={k}>
                                <Trans i18nKey="trainer:assessments.c0C0Mm" values={{ value: SKINFOLD_SITES[k] || k, num: fmtNum(v) }} components={{ c0: <span className="text-zinc-400" /> }} />
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {circEntries.length > 0 && (
                        <div className="space-y-1">
                          <span className="text-[12px] text-zinc-400 block">{tr('trainer:assessments.perimetros')}</span>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-zinc-200 tabular-nums">
                            {circEntries.map(([k, v]) => (
                              <span key={k}>
                                <Trans i18nKey="trainer:assessments.c0C0Cm" values={{ value: CIRCUMFERENCE_SITES[k] || k, num: fmtNum(v) }} components={{ c0: <span className="text-zinc-400" /> }} />
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {row.notes && (
                        <p className="text-zinc-300 leading-relaxed">{row.notes}</p>
                      )}

                      {photoEntries.length > 0 && (
                        <div className="grid grid-cols-3 gap-2 pt-1">
                          {photoEntries.map((view) => {
                            const url = photoUrls[row.photos[view]];
                            return (
                              <button
                                key={view}
                                type="button"
                                onClick={() => setLightboxPhoto({ url, label: `${PHOTO_SLOT_LABELS[view]} · ${fmtDate(row.assessed_at)}` })}
                                className="relative aspect-[3/4] rounded-xl overflow-hidden bg-zinc-950 cursor-pointer"
                              >
                                <img src={url} alt={PHOTO_SLOT_LABELS[view]} className="w-full h-full object-cover" />
                                <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[11px] text-white font-medium">
                                  {PHOTO_SLOT_LABELS[view]}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row)}
                          className={`min-h-[44px] px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            confirmDeleteId === row.id
                              ? 'bg-rose-500/20 border border-rose-400/40 text-rose-300'
                              : 'text-zinc-400 hover:text-rose-400'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>{confirmDeleteId === row.id ? tr('trainer:assessments.confirmarEliminacao') : tr('trainer:assessments.eliminar')}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {compareOpen && assessments.length >= 2 && (
        <AssessmentCompareSheet
          assessments={assessments}
          photoUrls={photoUrls}
          onClose={() => setCompareOpen(false)}
        />
      )}

      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr('trainer:assessments.fotoDaAvaliacaoFisica')}
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-[110] bg-black/92 backdrop-blur-md flex items-center justify-center px-4 pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-[calc(env(safe-area-inset-bottom,0px)+16px)] overflow-y-auto"
        >
          <div onClick={(e) => e.stopPropagation()} className="relative w-full max-w-md space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-300">
              <span>{lightboxPhoto.label}</span>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                aria-label={tr('trainer:assessments.fecharFoto')}
                className="min-w-[44px] min-h-[44px] rounded-full hover:bg-white/[0.1] text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="w-full aspect-[3/4] rounded-2xl overflow-hidden bg-zinc-950">
              <img src={lightboxPhoto.url} alt={lightboxPhoto.label} className="w-full h-full object-contain" />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
