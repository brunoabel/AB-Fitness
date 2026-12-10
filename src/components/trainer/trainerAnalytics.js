import { normalizeSearchText } from './trainerBuilderHelpers.js';
import { computeEffectiveBillingStatus } from './trainerBillingAndHabits.js';
import { localizedMap, tr } from '../../i18n/tr.js';
import { exerciseName } from '../../i18n/exerciseNames.js';

export const WEEKDAY_OPTIONS = [
  { id: 1, get short() { return tr('trainer:analytics.seg'); } },
  { id: 2, get short() { return tr('trainer:analytics.ter'); } },
  { id: 3, get short() { return tr('trainer:analytics.qua'); } },
  { id: 4, get short() { return tr('trainer:analytics.qui'); } },
  { id: 5, get short() { return tr('trainer:analytics.sex'); } },
  { id: 6, get short() { return tr('trainer:analytics.sab'); } },
  { id: 0, get short() { return tr('trainer:analytics.dom'); } }
];

export const EXPIRY_WEEKS_OPTIONS = [
  { weeks: 0, get label() { return tr('trainer:analytics.semPrazo'); } },
  { weeks: 4, get label() { return tr('trainer:analytics.t4Sem'); } },
  { weeks: 6, get label() { return tr('trainer:analytics.t6Sem'); } },
  { weeks: 8, get label() { return tr('trainer:analytics.t8Sem'); } }
];

const WEEKDAY_ORDER = new Map(WEEKDAY_OPTIONS.map((d, idx) => [d.id, idx]));
const WEEKDAY_BY_ID = new Map(WEEKDAY_OPTIONS.map((d) => [d.id, d]));

/** Normaliza dias da semana (0..6) únicos e ordenados de Segunda a Domingo. */
export function sanitizeScheduledDays(days) {
  if (!Array.isArray(days)) return [];
  const valid = new Set();
  for (const raw of days) {
    const num = Number(raw);
    if (Number.isInteger(num) && num >= 0 && num <= 6) {
      valid.add(num);
    }
  }
  return Array.from(valid).sort((a, b) => (WEEKDAY_ORDER.get(a) ?? 9) - (WEEKDAY_ORDER.get(b) ?? 9));
}

/** Formata dias da semana selecionados (ex: "Seg · Qua · Sex"). */
export function formatScheduledDays(days = []) {
  return sanitizeScheduledDays(days)
    .map((id) => WEEKDAY_BY_ID.get(id)?.short)
    .filter(Boolean)
    .join(' · ');
}

/** Calcula ISO de validade da ficha N semanas a partir de hoje (23:59:59 locais). */
export function computeExpiryIso(weeks, now = new Date()) {
  const w = Number(weeks);
  if (!Number.isFinite(w) || w <= 0) return null;
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + Math.round(w * 7), 23, 59, 59, 0);
  return target.toISOString();
}

/** Classifica o estado de validade de uma ficha prescrita (vencida, vence em breve ou futura). */
export function getProgramExpiryStatus(expiresAt, now = new Date()) {
  if (!expiresAt) return null;
  const expDate = new Date(expiresAt);
  const expMs = expDate.getTime();
  if (!Number.isFinite(expMs)) return null;
  if (expMs <= now.getTime()) {
    return { daysLeft: 0, expired: true, expiringSoon: false, label: tr('trainer:analytics.fichaVencida') };
  }
  // Dias de calendário (locais) e não horas arredondadas: a ficha que vence hoje às 23:59 é "hoje", não "amanhã"
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const daysLeft = Math.round((startOfDay(expDate) - startOfDay(now)) / DAY_MS);
  if (daysLeft <= 0) {
    return { daysLeft: 0, expired: false, expiringSoon: true, label: tr('trainer:analytics.venceHoje') };
  }
  if (daysLeft === 1) {
    return { daysLeft, expired: false, expiringSoon: true, label: tr('trainer:analytics.venceAmanha') };
  }
  if (daysLeft <= 7) {
    return { daysLeft, expired: false, expiringSoon: true, label: tr('trainer:analytics.venceEmD', { daysLeft: daysLeft }) };
  }
  return {
    daysLeft,
    expired: false,
    expiringSoon: false,
    label: tr('trainer:analytics.ate', { value: expDate.toLocaleDateString(tr('common:localeTag'), { day: '2-digit', month: '2-digit' }) })
  };
}

/** Constrói o URL direto de WhatsApp com o código e link do Personal Trainer. */
export function buildTrainerWhatsAppUrl(code, link) {
  const safeCode = String(code || '').trim();
  const safeLink = String(link || '').trim();
  const message = tr('trainer:analytics.whatsappConvite', { code: safeCode, link: safeLink });
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

const EXPERIENCE_LABELS = localizedMap('trainer:labels.experience', {
  beginner: 'Iniciante',
  intermediate: 'Intermédio',
  advanced: 'Avançado'
});

const GOAL_LABELS = localizedMap('trainer:labels.goal', {
  hypertrophy: 'Hipertrofia',
  fat_loss: 'Definição',
  strength: 'Força',
  conditioning: 'Condicionamento'
});

const LOCATION_LABELS = localizedMap('trainer:labels.location', {
  gym: 'Ginásio',
  home_gym: 'Casa c/ equipamento',
  bodyweight: 'Peso corporal'
});

const DAY_MS = 86_400_000;

/** Estima 1RM (fórmula de Epley limitada a 15 reps para evitar distorção em séries altas). */
export function estimateE1rm(weightKg, reps) {
  const w = Number(weightKg);
  const r = Number(reps);
  if (!Number.isFinite(w) || !Number.isFinite(r) || w <= 0 || r <= 0) return 0;
  if (r === 1) return Math.round(w * 10) / 10;
  return Math.round(w * (1 + Math.min(r, 15) / 30) * 10) / 10;
}

/** Formata rótulos clínicos e métricas corporais do atleta em PT-PT. */
export function formatFitnessLabels(fitness) {
  if (!fitness || typeof fitness !== 'object') {
    return {
      levelLabel: '',
      goalLabel: '',
      locationLabel: '',
      summaryLine: '',
      metricsLine: ''
    };
  }
  const levelLabel = EXPERIENCE_LABELS[fitness.experience_level] || fitness.experience_level || '';
  const goalLabel = GOAL_LABELS[fitness.primary_goal] || fitness.primary_goal || '';
  const locationLabel = LOCATION_LABELS[fitness.training_location] || fitness.training_location || '';

  const summaryLine = [levelLabel, goalLabel].filter(Boolean).join(' · ');
  const weightVal = Number(fitness.weight_kg);
  const heightVal = Number(fitness.height_cm);
  const ageVal = Number(fitness.age);
  const daysVal = Number(fitness.days_per_week);
  const minsVal = Number(fitness.session_minutes);

  const metricsLine = [
    Number.isFinite(weightVal) && weightVal > 0 ? `${weightVal} kg` : null,
    Number.isFinite(heightVal) && heightVal > 0 ? `${heightVal} cm` : null,
    Number.isFinite(ageVal) && ageVal > 0 ? tr('system:trainer.age', { a: ageVal }) : null,
    locationLabel || null,
    Number.isFinite(daysVal) && daysVal > 0 ? tr('system:trainer.perWeek', { a: daysVal }) : null,
    Number.isFinite(minsVal) && minsVal > 0 ? `${minsVal} min` : null
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    levelLabel,
    goalLabel,
    locationLabel,
    summaryLine,
    metricsLine
  };
}

/** Converte um slug técnico (ex: supino-reto-barra) num rótulo legível de resguardo. */
export function prettifyExerciseCode(code) {
  const raw = String(code || '').trim();
  if (!raw) return tr('trainer:labels.exercicio');
  const cleaned = raw.replace(/^assigned_[^_]+_\d+$/, '').replace(/[_-]+/g, ' ').trim();
  if (!cleaned) return tr('trainer:labels.exercicio');
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/** Agrupa logs de uma sessão por exercício e compara contra a ficha prescrita pelo PT. */
export function groupSessionLogsForReview(logs = [], assignedProgram = null, catalogMap = {}) {
  const structure = Array.isArray(assignedProgram?.structure_json) ? assignedProgram.structure_json : [];
  const prescribedByCode = new Map();
  const prescribedByName = new Map();
  for (const item of structure) {
    if (item?.exerciseCode) prescribedByCode.set(item.exerciseCode, item);
    if (item?.name) prescribedByName.set(normalizeSearchText(item.name), item);
  }

  const order = [];
  const groups = new Map();

  for (const row of Array.isArray(logs) ? logs : []) {
    const code = row?.exercise_code || 'unknown';
    let group = groups.get(code);
    if (!group) {
      const cat = catalogMap?.[code] || null;
      const prescribed =
        prescribedByCode.get(code) ||
        (cat?.name ? prescribedByName.get(normalizeSearchText(cat.name)) : null) ||
        prescribedByName.get(normalizeSearchText(prettifyExerciseCode(code))) ||
        null;

      group = {
        exerciseCode: code,
        name: exerciseName(prescribed?.name || cat?.name) || prettifyExerciseCode(code),
        prescribed: prescribed
          ? {
              sets: Number(prescribed.sets) || 3,
              repsRange: prescribed.repsRange || prescribed.reps || '',
              targetWeight:
                prescribed.targetWeight !== undefined &&
                prescribed.targetWeight !== null &&
                prescribed.targetWeight !== ''
                  ? Number(prescribed.targetWeight)
                  : null
            }
          : null,
        sets: []
      };
      groups.set(code, group);
      order.push(group);
    }

    group.sets.push({
      setNumber: Number(row?.set_number) || group.sets.length + 1,
      weightKg: Number(row?.weight_kg) || 0,
      reps: Number(row?.reps_completed) || 0,
      completed: row?.completed !== false,
      setType: String(row?.set_type || 'N').toUpperCase(),
      rpe: row?.rpe != null && row?.rpe !== '' ? Number(row.rpe) : null,
      durationSeconds:
        row?.duration_seconds != null && row?.duration_seconds !== '' ? Number(row.duration_seconds) : null
    });
  }

  let totalVolumeKg = 0;
  let totalCompletedSets = 0;

  const exercises = order.map((g) => {
    g.sets.sort((a, b) => a.setNumber - b.setNumber);
    const workingSets = g.sets.filter((s) => s.completed !== false && s.setType !== 'W');
    const completedSets = workingSets.length;
    const volumeKg = Math.round(workingSets.reduce((sum, s) => sum + s.weightKg * s.reps, 0));

    let topSet = null;
    for (const s of workingSets) {
      if (s.weightKg > 0 && s.reps > 0) {
        const e1rm = estimateE1rm(s.weightKg, s.reps);
        if (!topSet || e1rm > (topSet.e1rm || 0)) {
          topSet = { ...s, e1rm };
        }
      } else if ((s.durationSeconds || 0) > 0) {
        if (!topSet || (s.durationSeconds || 0) > (topSet.durationSeconds || 0)) {
          topSet = { ...s, e1rm: 0 };
        }
      }
    }

    let adherenceStatus = 'unplanned';
    if (g.prescribed) {
      const targetSets = Math.max(1, g.prescribed.sets || 1);
      const targetW = g.prescribed.targetWeight;
      const setsMet = completedSets >= targetSets;
      const weightMet =
        !targetW || !Number.isFinite(targetW) || Boolean(topSet && topSet.weightKg >= targetW);
      adherenceStatus = setsMet && weightMet ? 'hit' : 'under';
    }

    totalVolumeKg += volumeKg;
    totalCompletedSets += completedSets;

    return {
      ...g,
      completedSets,
      totalVolumeKg: volumeKg,
      topSet,
      adherenceStatus
    };
  });

  return {
    exercises,
    totalVolumeKg: Math.round(totalVolumeKg),
    totalCompletedSets
  };
}

/** Calcula volume e frequência em 4 janelas de 7 dias até hoje (Sem -3 .. Esta sem.). */
export function computeFourWeekVolumeTrend(sessions = [], logs = [], now = new Date()) {
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
  const labels = [tr('trainer:analytics.sem3'), tr('trainer:analytics.sem2'), tr('trainer:analytics.sem1'), tr('trainer:analytics.estaSem')];
  const buckets = labels.map((label) => ({ label, sessionsCount: 0, volumeKg: 0 }));

  const bucketIndexForTime = (iso) => {
    if (!iso) return -1;
    const ts = new Date(iso).getTime();
    if (!Number.isFinite(ts) || ts > endOfToday) return -1;
    const daysAgo = Math.floor((endOfToday - ts) / DAY_MS);
    if (daysAgo < 0 || daysAgo >= 28) return -1;
    return 3 - Math.floor(daysAgo / 7);
  };

  const sessionBucket = new Map();
  for (const s of Array.isArray(sessions) ? sessions : []) {
    const idx = bucketIndexForTime(s?.completed_at);
    if (idx !== -1) {
      buckets[idx].sessionsCount += 1;
      if (s?.id) sessionBucket.set(s.id, idx);
    }
  }

  for (const l of Array.isArray(logs) ? logs : []) {
    if (l?.completed === false) continue;
    if (String(l?.set_type || 'N').toUpperCase() === 'W') continue;
    const w = Number(l?.weight_kg);
    const r = Number(l?.reps_completed);
    if (!Number.isFinite(w) || !Number.isFinite(r) || w <= 0 || r <= 0) continue;
    const idx = l?.session_id && sessionBucket.has(l.session_id)
      ? sessionBucket.get(l.session_id)
      : bucketIndexForTime(l?.created_at);
    if (idx !== -1) {
      buckets[idx].volumeKg += w * r;
    }
  }

  for (const b of buckets) {
    b.volumeKg = Math.round(b.volumeKg);
  }

  const prevVol = buckets[2].volumeKg;
  const currVol = buckets[3].volumeKg;
  const deltaPct = prevVol > 0 ? Math.round(((currVol - prevVol) / prevVol) * 100) : null;

  return {
    buckets,
    totalSessions28d: buckets.reduce((acc, b) => acc + b.sessionsCount, 0),
    totalVolume28d: buckets.reduce((acc, b) => acc + b.volumeKg, 0),
    deltaPct
  };
}

/** Formata uma série de volumes na mesma unidade: tudo em toneladas se algum chegar a 1000 kg, senão tudo em kg. */
export function formatVolumes(values = []) {
  const tons = values.some((v) => v >= 1000);
  const tag = tr('common:localeTag');
  return values.map((v) => (tons && v > 0
    ? `${(v / 1000).toLocaleString(tag, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} t`
    : `${Math.round(v).toLocaleString(tag)} ${tons ? 't' : 'kg'}`));
}

/** Extrai Top PRs estimados (e1RM) e última carga real por exercício a partir de logs de trabalho. */
export function extractTopPrsAndLatestWeights(logs = [], catalogMap = {}, limit = 4) {
  const bestByCode = new Map();
  const latestSessionByCode = new Map();
  const workingByCodeAndSession = new Map();

  for (const l of Array.isArray(logs) ? logs : []) {
    if (l?.completed === false) continue;
    if (String(l?.set_type || 'N').toUpperCase() === 'W') continue;
    const code = l?.exercise_code;
    if (!code) continue;
    const weightKg = Number(l?.weight_kg);
    const reps = Number(l?.reps_completed);
    if (!Number.isFinite(weightKg) || !Number.isFinite(reps) || weightKg <= 0 || reps <= 0) continue;

    const createdMs = l?.created_at ? new Date(l.created_at).getTime() : 0;
    const safeMs = Number.isFinite(createdMs) ? createdMs : 0;
    const e1rm = estimateE1rm(weightKg, reps);
    const name = exerciseName(catalogMap?.[code]?.name) || prettifyExerciseCode(code);

    const prevBest = bestByCode.get(code);
    if (
      !prevBest ||
      e1rm > prevBest.e1rm ||
      (e1rm === prevBest.e1rm && weightKg > prevBest.weightKg) ||
      (e1rm === prevBest.e1rm && weightKg === prevBest.weightKg && safeMs > prevBest.createdMs)
    ) {
      bestByCode.set(code, {
        exerciseCode: code,
        name,
        weightKg,
        reps,
        e1rm,
        createdAt: l?.created_at || null,
        createdMs: safeMs
      });
    }

    const sessKey = l?.session_id || `t_${safeMs}`;
    const prevLatestSess = latestSessionByCode.get(code);
    if (!prevLatestSess || safeMs > prevLatestSess.createdMs) {
      latestSessionByCode.set(code, { sessionKey: sessKey, createdMs: safeMs });
    }

    const codeSessKey = `${code}::${sessKey}`;
    const prevSetInSess = workingByCodeAndSession.get(codeSessKey);
    if (
      !prevSetInSess ||
      weightKg > prevSetInSess.weightKg ||
      (weightKg === prevSetInSess.weightKg && reps > prevSetInSess.reps)
    ) {
      workingByCodeAndSession.set(codeSessKey, {
        weightKg,
        reps,
        createdAt: l?.created_at || null
      });
    }
  }

  const latestWeightsByCode = {};
  for (const [code, info] of latestSessionByCode.entries()) {
    const topInLatest = workingByCodeAndSession.get(`${code}::${info.sessionKey}`);
    if (topInLatest) {
      latestWeightsByCode[code] = topInLatest;
    }
  }

  const topPrs = Array.from(bestByCode.values())
    .sort((a, b) => b.e1rm - a.e1rm || b.weightKg - a.weightKg)
    .slice(0, Math.max(0, limit))
    .map(({ createdMs: _ms, ...rest }) => rest);

  return { topPrs, latestWeightsByCode };
}

const PRIORITY_RANK = { urgent: 0, attention: 1, quiet: 2, ok: 3 };
const STALE_DAYS = 4;

/** Dias de calendário (locais) desde uma data: 0 = hoje, 1 = ontem. Null sem data válida. */
export function calendarDaysSince(iso, now = new Date()) {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.max(0, Math.round((dayStart(now) - dayStart(date)) / DAY_MS));
}

const whenLabel = (days) => {
  if (days === 0) return tr('trainer:priority.hoje');
  if (days === 1) return tr('trainer:priority.ontem');
  return tr('trainer:priority.haDias', { days });
};

const dueLabel = (days) => {
  if (days === 0) return tr('trainer:priority.hoje');
  if (days === 1) return tr('trainer:priority.amanha');
  return tr('trainer:priority.emDias', { days });
};

/**
 * Quem precisa do PT e porquê, numa regra só para toda a app:
 * urgent = dor ou esforço no limite; attention = treino expirado, mensalidade em atraso ou 7 treinos em 7 dias;
 * quiet = sem treinar há 4 dias ou mais, treino a expirar ou mensalidade a vencer; ok = o resto.
 * `kind` diz de que trata o motivo (pain, load, program, billing, inactive, ok), para a ficha oferecer a ação certa.
 */
export function getAthletePriority(ath, now = new Date()) {
  const days = calendarDaysSince(ath?.last_session_at, now);
  const expiry = getProgramExpiryStatus(ath?.nearest_program_expires_at, now);
  const billing = computeEffectiveBillingStatus(ath, now);

  if (ath?.last_pain_flag) {
    return { level: 'urgent', reason: tr('trainer:priority.dor', { when: days == null ? '' : whenLabel(days) }).trim(), tone: 'danger', kind: 'pain' };
  }
  if (Number(ath?.last_actual_rpe) >= 9.5) {
    return { level: 'urgent', reason: tr('trainer:priority.noLimite'), tone: 'danger', kind: 'load' };
  }
  if (expiry?.expired) return { level: 'attention', reason: tr('trainer:priority.treinoExpirado'), tone: 'warning', kind: 'program' };
  if (billing.status === 'overdue') return { level: 'attention', reason: tr('trainer:priority.mensalidadeEmAtraso'), tone: 'warning', kind: 'billing' };
  if (Number(ath?.workouts_7d) >= 7) {
    return { level: 'attention', reason: tr('trainer:priority.muitosTreinos', { count: Number(ath.workouts_7d) }), tone: 'warning', kind: 'load' };
  }
  if (days == null) return { level: 'quiet', reason: tr('trainer:priority.semTreinos'), tone: 'muted', kind: 'inactive' };
  if (days >= STALE_DAYS) return { level: 'quiet', reason: tr('trainer:priority.semTreinar', { days }), tone: 'muted', kind: 'inactive' };
  if (expiry?.expiringSoon) return { level: 'quiet', reason: tr('trainer:priority.treinoAExpirar', { when: dueLabel(expiry.daysLeft) }), tone: 'muted', kind: 'program' };
  if (billing.status === 'due_soon') {
    return {
      level: 'quiet',
      reason: billing.daysUntilDue == null
        ? tr('trainer:priority.mensalidadeAVencerSemData')
        : tr('trainer:priority.mensalidadeAVencer', { when: dueLabel(billing.daysUntilDue) }),
      tone: 'muted',
      kind: 'billing'
    };
  }
  return { level: 'ok', reason: tr('trainer:priority.treinou', { when: whenLabel(days) }), tone: 'ok', kind: 'ok' };
}

/** O atleta precisa do PT hoje (dor, limite, expirado, atraso ou excesso de treino). */
export const needsTrainer = (priority) => priority.level === 'urgent' || priority.level === 'attention';

/** Ordena por prioridade; no mesmo nível, primeiro quem não treina há mais tempo. */
export function comparePriority(a, b, now = new Date()) {
  const diff = PRIORITY_RANK[getAthletePriority(a, now).level] - PRIORITY_RANK[getAthletePriority(b, now).level];
  if (diff !== 0) return diff;
  return (new Date(a?.last_session_at || 0).getTime() || 0) - (new Date(b?.last_session_at || 0).getTime() || 0);
}

/** Dor do último treino, para o topo da prescrição: { text } com a frase do atleta (pode vir vazia), ou null. */
export function painReportOf(athlete, feedback) {
  if (!athlete?.last_pain_flag) return null;
  return { text: (feedback || []).find((s) => s.pain_flag)?.athlete_feedback?.trim() || '' };
}
