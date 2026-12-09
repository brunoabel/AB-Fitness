/**
 * Trainer Hub: vínculo trainer<->atleta, templates e programas prescritos.
 * A maioria das mutações passa por RPC (supabase/migrations/20261113_trainer_hub.sql e
 * 20261114_trainer_hub_rpcs.sql), que já validam o vínculo ativo no servidor via RLS.
 */
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import { escapeHtml } from '../utils/ogAthleteHtml.js';
import { enqueueJob, flushQueue, readQueue, removeJobIfUnchanged } from '../utils/syncQueue.js';
import { isPermanentSyncError } from '../utils/syncErrors.js';
import { isNativeApp } from '../platform/native.js';
import {
  sanitizeScheduledDays,
  formatScheduledDays,
  getProgramExpiryStatus
} from '../components/trainer/trainerAnalytics.js';
import { normalizeBlockInput } from '../components/trainer/trainerPeriodization.js';
import { tr } from '../i18n/tr.js';

export const CHECKIN_SYNC_QUEUE_KEY = 'ab_fitness_checkin_sync_queue_v1';

const GUEST_ID = 'guest-local-user';
export const canUseTrainerHub = (userId, env = { configured: isSupabaseConfigured(), client: supabase }) =>
  Boolean(env.configured && env.client && (userId === undefined || (Boolean(userId) && userId !== GUEST_ID)));

const fail = (error) => ({ data: null, error: error?.message || String(error) });

// Colunas opcionais das migrations Trainer Hub v2 e v3 (periodizacao em blocos).
const PROGRAM_V2_COLUMNS = ['scheduled_days', 'expires_at', 'block_name', 'block_week', 'block_total_weeks', 'block_phase'];
const SESSION_V2_COLUMNS = ['coach_reply', 'coach_replied_at'];
const PROGRAM_COLUMNS = [
  'id',
  'title',
  'structure_json',
  'target_rpe',
  'rest_timer_seconds',
  'coach_notes',
  'scheduled_days',
  'expires_at',
  'block_name',
  'block_week',
  'block_total_weeks',
  'block_phase',
  'status',
  'assigned_at',
];

/** Coluna inexistente na BD (Postgres 42703 ou cache de schema do PostgREST PGRST204). */
export function isMissingColumnError(error) {
  if (!error || typeof error !== 'object') return false;
  const code = String(error.code || '');
  if (code === '42703' || code === 'PGRST204') return true;
  return /column .+ does not exist|could not find the .+ column/i.test(String(error.message || ''));
}

/** Corre a consulta com as colunas v2; se a BD ainda não as tiver, repete na forma antiga. */
async function withSchemaFallback(run) {
  const first = await run(true);
  if (first?.error && isMissingColumnError(first.error)) return run(false);
  return first;
}

const columnList = (columns, withV2, v2Columns) =>
  (withV2 ? columns : columns.filter((c) => !v2Columns.includes(c))).join(', ');

const programV2Fields = (program, withV2) =>
  withV2
    ? {
        scheduled_days: sanitizeScheduledDays(program.scheduledDays),
        expires_at: program.expiresAt || null,
        ...normalizeBlockInput({
          blockName: program.blockName ?? program.block_name,
          blockWeek: program.blockWeek ?? program.block_week,
          blockTotalWeeks: program.blockTotalWeeks ?? program.block_total_weeks,
          blockPhase: program.blockPhase ?? program.block_phase,
        }),
      }
    : {};

/**
 * Atleta troca o código de 6 dígitos do PT pelo vínculo (RPC redeem_trainer_invite_code).
 * A RPC devolve só { trainer_id, trainer_name } e, fora da app iOS, ativa 14 dias de PRO em profiles.trial_ends_at;
 * com userId, lê essa data da própria linha de profiles (melhor esforço).
 */
export async function redeemInviteCode(code, userId) {
  if (!canUseTrainerHub()) return fail(tr('trainer:service.semSessao'));
  const p_code = (code || '').trim();
  // App iOS: o código liga ao PT sem conceder o teste PRO (App Store 3.1.1; migration 20261225)
  let { data, error } = await supabase.rpc('redeem_trainer_invite_code', isNativeApp() ? { p_code, p_grant_trial: false } : { p_code });
  // Base ainda sem a 20261225 (função só com 1 argumento): o vínculo continua a funcionar
  if (error && isNativeApp() && /PGRST202|Could not find the function/i.test(`${error.code} ${error.message}`)) {
    ({ data, error } = await supabase.rpc('redeem_trainer_invite_code', { p_code }));
  }
  if (error) return fail(error.message?.includes('inválido') ? tr('trainer:service.codigoDeConviteInvalido') : error);
  const row = data?.[0] || null;
  if (!row || !canUseTrainerHub(userId)) return { data: row, error: null };
  const { data: profile } = await supabase.from('profiles').select('trial_ends_at').eq('id', userId).maybeSingle();
  return { data: { ...row, trial_ends_at: profile?.trial_ends_at || null }, error: null };
}

/** Trainer ativo do atleta logado (ou null se não tiver nenhum). */
export async function getMyTrainer() {
  if (!canUseTrainerHub()) return { data: null, error: null };
  const { data, error } = await supabase.rpc('get_my_trainer');
  if (error) return fail(error);
  return { data: data?.[0] || null, error: null };
}

/** Código de convite do próprio trainer (lido diretamente de profiles, já que é a própria linha). */
export async function getMyInviteCode(userId) {
  if (!canUseTrainerHub(userId)) return fail(tr('trainer:service.semSessao'));
  const { data, error } = await supabase.from('profiles').select('trainer_invite_code').eq('id', userId).maybeSingle();
  if (error) return fail(error);
  return { data: data?.trainer_invite_code || null, error: null };
}

/** Calcula a aderência média 7d do plantel usando o objetivo real (days_per_week, resguardo 4). */
export function computeRosterAdherence(roster = []) {
  if (!Array.isArray(roster) || roster.length === 0) return 0;
  const sum = roster.reduce((acc, ath) => {
    const rawDays = Number(ath?.days_per_week);
    const target = Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 7 ? rawDays : 4;
    return acc + Math.min(1, (Number(ath?.workouts_7d) || 0) / target);
  }, 0);
  return Math.round((sum / roster.length) * 100);
}

/** Visão do Command Center: um registo por atleta ativo, já com aderência de 7 dias, dias/semana e validade de ficha. */
export async function getRosterOverview() {
  if (!canUseTrainerHub()) return { data: [], error: null };
  const { data, error } = await supabase.rpc('get_roster_overview');
  if (error) return { data: [], error: error.message };
  const rows = data || [];
  if (rows.length === 0) return { data: [], error: null };

  try {
    const athleteIds = rows.map((r) => r.athlete_id).filter(Boolean);
    if (athleteIds.length > 0) {
      const [profilesRes, programsRes] = await Promise.all([
        supabase
          .from('user_fitness_profiles')
          .select('user_id, days_per_week')
          .in('user_id', athleteIds),
        supabase
          .from('assigned_programs')
          .select('athlete_id, expires_at')
          .in('athlete_id', athleteIds)
          .eq('status', 'active')
          .not('expires_at', 'is', null)
      ]);
      const daysMap = new Map(
        Array.isArray(profilesRes?.data)
          ? profilesRes.data.map((p) => [p.user_id, p.days_per_week])
          : []
      );
      const expiryMap = new Map();
      if (Array.isArray(programsRes?.data)) {
        for (const p of programsRes.data) {
          if (!p?.athlete_id || !p?.expires_at) continue;
          const prev = expiryMap.get(p.athlete_id);
          if (!prev || new Date(p.expires_at).getTime() < new Date(prev).getTime()) {
            expiryMap.set(p.athlete_id, p.expires_at);
          }
        }
      }
      return {
        data: rows.map((r) => ({
          ...r,
          days_per_week: daysMap.has(r.athlete_id) ? daysMap.get(r.athlete_id) : null,
          nearest_program_expires_at: expiryMap.get(r.athlete_id) || null
        })),
        error: null
      };
    }
  } catch {
    // fallback silencioso para aderência base 4x/semana e sem validade
  }
  return { data: rows, error: null };
}

/** Nota privada do trainer sobre o atleta (RPC: só o próprio trainer escreve, coluna fora do GRANT direto). */
export async function setRosterNote(athleteId, note) {
  if (!canUseTrainerHub()) return fail(tr('trainer:service.semSessao'));
  const { error } = await supabase.rpc('set_roster_note', { p_athlete_id: athleteId, p_note: note || null });
  if (error) return fail(error);
  return { data: true, error: null };
}

/** Arquiva o vínculo com um atleta (soft-unlink, qualquer uma das partes pode fazer). */
export async function archiveRosterLink(trainerId, athleteId) {
  if (!canUseTrainerHub(trainerId)) return fail(tr('trainer:service.semSessao'));
  const { error } = await supabase.from('trainer_rosters').update({ status: 'archived' }).eq('trainer_id', trainerId).eq('athlete_id', athleteId);
  if (error) return fail(error);
  return { data: true, error: null };
}

/** Arquiva o vínculo ativo do próprio atleta com o seu PT (soft-unlink pelo atleta). */
export async function unlinkMyTrainer(athleteId) {
  if (!canUseTrainerHub(athleteId)) return fail(tr('trainer:service.semSessao'));
  const { error } = await supabase
    .from('trainer_rosters')
    .update({ status: 'archived' })
    .eq('athlete_id', athleteId)
    .eq('status', 'active');
  if (error) return fail(error);
  return { data: true, error: null };
}

/** Tags livres do trainer sobre o atleta (ex: "iniciante", "VIP", "lesão no joelho"). */
export async function setRosterTags(athleteId, tags) {
  if (!canUseTrainerHub()) return fail(tr('trainer:service.semSessao'));
  const { error } = await supabase.rpc('set_roster_tags', { p_athlete_id: athleteId, p_tags: tags || [] });
  if (error) return fail(error);
  return { data: true, error: null };
}

/** Últimas sessões do atleta com o feedback pós-treino (RPE, dor, nota e resposta do PT). */
export async function listAthleteFeedback(athleteId, limit = 10) {
  if (!canUseTrainerHub()) return { data: [], error: null };
  const columns = ['id', 'workout_title', 'completed_at', 'duration_seconds', 'actual_rpe', 'pain_flag', 'athlete_feedback', 'assigned_program_id', 'coach_reply', 'coach_replied_at'];
  const { data, error } = await withSchemaFallback((withV2) =>
    supabase
      .from('workout_sessions')
      .select(columnList(columns, withV2, SESSION_V2_COLUMNS))
      .eq('user_id', athleteId)
      .order('completed_at', { ascending: false })
      .limit(limit)
  );
  if (error) return { data: [], error: error.message };
  return { data: data || [], error: null };
}

/** Grava ou limpa a resposta do Personal Trainer numa sessão concluída pelo atleta (RPC). */
export async function replyToAthleteSession(sessionId, reply) {
  if (!canUseTrainerHub() || !sessionId) return fail(tr('trainer:service.semSessao'));
  const { error } = await supabase.rpc('reply_to_athlete_session', {
    p_session_id: sessionId,
    p_reply: (reply || '').trim()
  });
  if (error) return fail(error);
  return { data: true, error: null };
}

/** Última resposta publicada pelo PT para mostrar no próximo treino do atleta. */
export async function getLatestCoachReplyForAthlete(athleteId) {
  if (!canUseTrainerHub(athleteId)) return { data: null, error: null };
  const { data, error } = await supabase
    .from('workout_sessions')
    .select('id, workout_title, coach_reply, coach_replied_at')
    .eq('user_id', athleteId)
    .not('coach_reply', 'is', null)
    .order('coach_replied_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  // BD sem a migration 20261202: ainda não há respostas do PT, não é erro para o atleta
  if (error) return isMissingColumnError(error) ? { data: null, error: null } : { data: null, error: error.message };
  return { data: data || null, error: null };
}

/** Séries executadas numa sessão específica do atleta (para comparação Prescrito vs. Realizado). */
export async function listAthleteSessionLogs(athleteId, sessionId) {
  if (!canUseTrainerHub() || !athleteId || !sessionId) return { data: [], error: null };
  const { data, error } = await supabase
    .from('exercise_logs')
    .select('id, session_id, exercise_code, set_number, weight_kg, reps_completed, completed, set_type, rpe, duration_seconds, created_at')
    .eq('user_id', athleteId)
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true })
    .order('set_number', { ascending: true });
  if (error) return { data: [], error: error.message };
  return { data: data || [], error: null };
}

/** Histórico de sessões e logs dos últimos dias (padrão 28d) para tendência de volume e PRs. */
export async function getAthleteStrengthSnapshot(athleteId, days = 28) {
  if (!canUseTrainerHub() || !athleteId) return { data: null, error: null };
  const sinceIso = new Date(Date.now() - Math.max(7, days) * 86400000).toISOString();
  const [sessionsRes, logsRes] = await Promise.all([
    supabase
      .from('workout_sessions')
      .select('id, workout_title, completed_at, assigned_program_id')
      .eq('user_id', athleteId)
      .gte('completed_at', sinceIso)
      .order('completed_at', { ascending: false })
      .limit(80),
    supabase
      .from('exercise_logs')
      .select('session_id, exercise_code, set_number, weight_kg, reps_completed, completed, set_type, rpe, duration_seconds, created_at')
      .eq('user_id', athleteId)
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .limit(800)
  ]);

  if (sessionsRes.error && logsRes.error) {
    return { data: null, error: sessionsRes.error.message || logsRes.error.message };
  }
  return {
    data: {
      sessions: sessionsRes.data || [],
      logs: logsRes.data || []
    },
    error: null
  };
}

/** Templates reutilizáveis do trainer. */
export async function listTemplates(trainerId) {
  if (!canUseTrainerHub(trainerId)) return { data: [], error: null };
  const { data, error } = await supabase
    .from('trainer_templates')
    .select('id, title, category, structure_json, created_at')
    .eq('trainer_id', trainerId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return { data: [], error: error.message };
  return { data: data || [], error: null };
}

export async function createTemplate(trainerId, { title, category, structure }) {
  if (!canUseTrainerHub(trainerId)) return fail(tr('trainer:service.semSessao'));
  const { data, error } = await supabase
    .from('trainer_templates')
    .insert({ trainer_id: trainerId, title, category: category || null, structure_json: structure || [] })
    .select('id, title, category, structure_json, created_at')
    .single();
  if (error) return fail(error);
  return { data, error: null };
}

export async function updateTemplate(templateId, { title, category, structure }) {
  if (!canUseTrainerHub() || !templateId) return fail(tr('trainer:service.semSessao'));
  const { data, error } = await supabase
    .from('trainer_templates')
    .update({ title, category: category || null, structure_json: structure || [] })
    .eq('id', templateId)
    .select('id, title, category, structure_json, created_at')
    .single();
  if (error) return fail(error);
  return { data, error: null };
}

export async function deleteTemplate(templateId) {
  if (!canUseTrainerHub()) return fail(tr('trainer:service.semSessao'));
  const { error } = await supabase.from('trainer_templates').delete().eq('id', templateId);
  if (error) return fail(error);
  return { data: true, error: null };
}

/** Dados de contexto do atleta (lesões + ficha completa + nota privada) visíveis ao trainer via RLS (is_active_trainer_of). */
export async function getAthleteContext(athleteId) {
  if (!canUseTrainerHub()) return { data: null, error: null };
  const [profileRes, fitnessRes, rosterRes, recoveryRes] = await Promise.all([
    supabase.from('profiles').select('id, full_name, avatar_url, created_at, is_verified, is_pro, trial_ends_at, role').eq('id', athleteId).maybeSingle(),
    supabase
      .from('user_fitness_profiles')
      .select('injuries, priority_muscles, experience_level, primary_goal, weight_kg, height_cm, age, training_location, days_per_week, session_minutes, equipment')
      .eq('user_id', athleteId)
      .maybeSingle(),
    supabase.from('trainer_rosters').select('private_notes, tags').eq('athlete_id', athleteId).eq('status', 'active').maybeSingle(),
    Promise.resolve(supabase.rpc('get_athlete_recovery_for_trainer', { p_athlete_id: athleteId })).catch(() => ({ data: null }))
  ]);
  const criticalErr = profileRes.error || rosterRes.error;
  if (criticalErr) {
    return { data: null, error: criticalErr.message || tr('trainer:service.erroAoCarregarDados') };
  }
  return {
    data: {
      profile: profileRes.data || null,
      fitness: fitnessRes?.data || null,
      privateNote: rosterRes?.data?.private_notes ?? null,
      tags: rosterRes?.data?.tags ?? null,
      recovery: recoveryRes?.data || null
    },
    error: null,
  };
}

/**
 * Gera e dispara impressão PDF do Dossier Mensal do Atleta (B2B2C Trainer Hub).
 */
export function exportAthleteMonthlyPdf(athleteContext, programs = [], feedback = [], extras = {}) {
  if (typeof window === 'undefined') return false;
  // Só o texto passa pelo i18n; a marcação e o CSS ficam aqui
  const t = (key, opts) => tr(`trainer:report.${key}`, opts);
  const safeName = escapeHtml(athleteContext?.profile?.full_name || tr('profile:card.atletaAbFitness'));
  const trainerName = typeof extras?.trainerName === 'string' && extras.trainerName.trim()
    ? escapeHtml(extras.trainerName.trim())
    : '';
  const localeTag = tr('common:localeTag');
  const dateStr = escapeHtml(new Date().toLocaleDateString(localeTag, { month: 'long', year: 'numeric' }));
  const bio = athleteContext?.recovery?.biometrics;
  const fatigueList = Array.isArray(athleteContext?.recovery?.fatigue) ? athleteContext.recovery.fatigue : [];
  const volumeTrend = extras?.volumeTrend || null;
  const topPrs = Array.isArray(extras?.topPrs) ? extras.topPrs : [];

  const programsHtml = (programs || [])
    .slice(0, 8)
    .map((p) => {
      const title = escapeHtml(p.title || t('programa'));
      const statusLabel = p.status === 'active' ? t('ativo') : t('historico');
      const rpe = escapeHtml(p.target_rpe ?? 8);
      const daysLabel = formatScheduledDays(p.scheduled_days);
      const exp = getProgramExpiryStatus(p.expires_at);
      const metaParts = [statusLabel, t('rpeAlvo', { rpe }), daysLabel || null, exp?.label || null].filter(Boolean);
      return `<li><strong>${title}</strong> (${escapeHtml(metaParts.join(' · '))})</li>`;
    })
    .join('');

  const feedbackHtml = (feedback || [])
    .slice(0, 10)
    .map((f) => {
      const rawDate = f.completed_at || f.created_at;
      const dateLabel = rawDate && !Number.isNaN(new Date(rawDate).getTime())
        ? escapeHtml(new Date(rawDate).toLocaleDateString(localeTag))
        : '-';
      const sessionTitle = escapeHtml(f.workout_title || t('sessao'));
      const rpeVal = escapeHtml(f.actual_rpe ?? f.session_rpe ?? '-');
      const painVal = f.pain_flag
        ? t('dorReportada')
        : (f.joint_comfort != null ? escapeHtml(`${f.joint_comfort}/5`) : t('semDor'));
      const notesVal = escapeHtml(f.athlete_feedback || f.notes || '-');
      return `<tr><td>${dateLabel}</td><td>${sessionTitle}</td><td>${rpeVal}</td><td>${painVal}</td><td>${notesVal}</td></tr>`;
    })
    .join('');

  const fatigueHtml = fatigueList
    .map((m) => `<span style="display:inline-block;margin:2px 6px 2px 0;padding:2px 6px;border:1px solid #ccc;border-radius:4px;font-size:11px;">${escapeHtml(m.muscle_id)}: ${escapeHtml(m.recovery)}% ${t('rec')}</span>`)
    .join('');

  const bioSummary = bio
    ? `${t('fornecedor')}: <strong>${escapeHtml((bio.provider || 'wearable').toUpperCase())}</strong> · ${t('recuperacao')}: <strong>${escapeHtml(bio.recovery_score ?? bio.sleep_score ?? '--')}%</strong> · HRV: <strong>${escapeHtml(bio.hrv_ms ?? '--')} ms</strong> · ${t('fcRepouso')}: <strong>${escapeHtml(bio.resting_hr_bpm ?? '--')} bpm</strong>`
    : escapeHtml(t('semLeituraWearable'));

  const volKg = Number(volumeTrend?.totalVolume28d) || 0;
  const volLabel = volKg >= 1000
    ? `${(volKg / 1000).toLocaleString(localeTag, { maximumFractionDigits: 1 })} t`
    : `${Math.round(volKg)} kg`;
  const deltaStr = volumeTrend?.deltaPct != null
    ? ` · ${t('variacaoSemanal')}: <strong>${volumeTrend.deltaPct >= 0 ? `+${volumeTrend.deltaPct}` : volumeTrend.deltaPct}%</strong>`
    : '';
  const prsRowsHtml = topPrs
    .slice(0, 6)
    .map((pr) => `<tr><td>${escapeHtml(pr.name)}</td><td>${escapeHtml(`${pr.weightKg} kg × ${pr.reps}`)}</td><td>${escapeHtml(`${pr.e1rm} kg`)}</td></tr>`)
    .join('');
  const strengthSectionHtml = (volumeTrend?.totalSessions28d > 0 || topPrs.length > 0)
    ? `<h2>2. ${t('evolucaoCarga')}</h2>
       <p style="font-size:13px;">${t('sessoesConcluidas')}: <strong>${escapeHtml(volumeTrend?.totalSessions28d ?? 0)}</strong> · ${t('tonelagemTotal')}: <strong>${escapeHtml(volLabel)}</strong>${deltaStr}</p>
       ${prsRowsHtml ? `<table><thead><tr><th>${t('exercicio')}</th><th>${t('melhorSerie')}</th><th>${t('rmEst')}</th></tr></thead><tbody>${prsRowsHtml}</tbody></table>` : ''}`
    : '';

  const html = `<!DOCTYPE html>
<html lang="${escapeHtml(localeTag)}">
<head>
  <meta charset="utf-8" />
  <title>${t('titulo')} - ${safeName}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #070709; padding: 32px; max-width: 800px; margin: 0 auto; }
    h1 { font-size: 22px; margin: 0 0 4px; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.06em; border-bottom: 1px solid #ddd; padding-bottom: 6px; margin-top: 24px; }
    .meta { color: #555; font-size: 12px; margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
    th, td { border-bottom: 1px solid #eee; text-align: left; padding: 6px 8px; }
    @media print { body { padding: 12px; } }
  </style>
</head>
<body>
  <h1>AB FITNESS · ${t('cabecalho')}</h1>
  <div class="meta">${t('atleta')}: <strong>${safeName}</strong>${trainerName ? ` · ${t('treinador')}: <strong>${trainerName}</strong>` : ''} · ${t('periodo')}: ${dateStr}</div>
  <h2>1. ${t('biometria')}</h2>
  <p style="font-size:13px;">${bioSummary}</p>
  <div>${fatigueHtml}</div>
  ${strengthSectionHtml}
  <h2>${strengthSectionHtml ? '3' : '2'}. ${t('programas')}</h2>
  <ul style="font-size:13px;">${programsHtml || `<li>${t('nenhumPrograma')}</li>`}</ul>
  <h2>${strengthSectionHtml ? '4' : '3'}. ${t('checkins')}</h2>
  <table>
    <thead><tr><th>${t('data')}</th><th>${t('sessao')}</th><th>RPE</th><th>${t('confortoDor')}</th><th>${t('notas')}</th></tr></thead>
    <tbody>${feedbackHtml || `<tr><td colspan="5">${t('semCheckins')}</td></tr>`}</tbody>
  </table>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`;

  const w = window.open('', '_blank', 'width=840,height=900');
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}

/** Programas que o trainer já atribuiu a um atleta (histórico + ativo). */
export async function listAssignedProgramsForAthlete(athleteId) {
  if (!canUseTrainerHub()) return { data: [], error: null };
  const { data, error } = await withSchemaFallback((withV2) =>
    supabase
      .from('assigned_programs')
      .select(columnList(PROGRAM_COLUMNS, withV2, PROGRAM_V2_COLUMNS))
      .eq('athlete_id', athleteId)
      .order('assigned_at', { ascending: false })
      .limit(100)
  );
  if (error) return { data: [], error: error.message };
  return { data: data || [], error: null };
}

export async function createAssignedProgram(trainerId, athleteId, program) {
  if (!canUseTrainerHub(trainerId)) return fail(tr('trainer:service.semSessao'));
  const { data, error } = await withSchemaFallback((withV2) =>
    supabase
      .from('assigned_programs')
      .insert({
        trainer_id: trainerId,
        athlete_id: athleteId,
        template_id: program.templateId || null,
        title: program.title,
        structure_json: program.structure || [],
        target_rpe: program.targetRpe ?? null,
        rest_timer_seconds: program.restTimerSeconds ?? null,
        coach_notes: program.coachNotes || null,
        ...programV2Fields(program, withV2)
      })
      .select(columnList(PROGRAM_COLUMNS, withV2, PROGRAM_V2_COLUMNS))
      .single()
  );
  if (error) return fail(error);
  return { data, error: null };
}

/** Atribui um modelo/programa em lote para vários atletas ativos do trainer num único INSERT. */
export async function assignTemplateToAthletes(trainerId, athleteIds = [], program = {}) {
  if (!canUseTrainerHub(trainerId)) return fail(tr('trainer:service.semSessao'));
  const uniqueIds = Array.from(new Set((Array.isArray(athleteIds) ? athleteIds : []).filter(Boolean)));
  if (uniqueIds.length === 0) return fail(tr('trainer:service.selecionaPeloMenosUm'));

  const rows = (withV2) =>
    uniqueIds.map((athleteId) => ({
      trainer_id: trainerId,
      athlete_id: athleteId,
      template_id: program.templateId || null,
      title: program.title,
      structure_json: program.structure || [],
      target_rpe: program.targetRpe ?? null,
      rest_timer_seconds: program.restTimerSeconds ?? null,
      coach_notes: program.coachNotes || null,
      ...programV2Fields(program, withV2)
    }));

  const { data, error } = await withSchemaFallback((withV2) =>
    supabase
      .from('assigned_programs')
      .insert(rows(withV2))
      .select('id, athlete_id, title')
  );
  if (error) return fail(error);
  return { data: data || [], count: (data || []).length, error: null };
}

export async function updateAssignedProgram(programId, program) {
  if (!canUseTrainerHub() || !programId) return fail(tr('trainer:service.semSessao'));
  const { data, error } = await withSchemaFallback((withV2) =>
    supabase
      .from('assigned_programs')
      .update({
        title: program.title,
        structure_json: program.structure || [],
        target_rpe: program.targetRpe ?? null,
        rest_timer_seconds: program.restTimerSeconds ?? null,
        coach_notes: program.coachNotes || null,
        ...programV2Fields(program, withV2)
      })
      .eq('id', programId)
      .select(columnList(PROGRAM_COLUMNS, withV2, PROGRAM_V2_COLUMNS))
      .single()
  );
  if (error) return fail(error);
  return { data, error: null };
}

export async function archiveAssignedProgram(programId) {
  if (!canUseTrainerHub()) return fail(tr('trainer:service.semSessao'));
  const { error } = await supabase.from('assigned_programs').update({ status: 'archived' }).eq('id', programId);
  if (error) return fail(error);
  return { data: true, error: null };
}

/** Programas ativos atribuídos ao próprio atleta logado ("Prescrito pelo teu PT"). */
export async function listMyAssignedPrograms(athleteId) {
  if (!canUseTrainerHub(athleteId)) return { data: [], error: null };
  const { data, error } = await withSchemaFallback((withV2) =>
    supabase
      .from('assigned_programs')
      .select(columnList(['trainer_id', ...PROGRAM_COLUMNS], withV2, PROGRAM_V2_COLUMNS))
      .eq('athlete_id', athleteId)
      .eq('status', 'active')
      .order('assigned_at', { ascending: false })
      .limit(100)
  );
  if (error) return { data: [], error: error.message };
  return { data: data || [], error: null };
}

/** Converte um assigned_program em objeto de treino compatível com ActiveWorkout. */
export function assignedProgramToWorkout(program, trainerName, options = {}) {
  const isBeginner = Boolean(options?.isBeginner);
  const exercises = (program.structure_json || []).map((ex, idx) => {
    const rpeVal = ex.targetRpe ?? program.target_rpe ?? null;
    const parsedWeight = ex.targetWeight !== undefined && ex.targetWeight !== '' && ex.targetWeight !== null
      ? Number(ex.targetWeight)
      : 10;
    return {
      id: ex.exerciseCode || ex.code || `assigned_${program.id}_${idx}`,
      name: ex.name,
      target: ex.targetMuscle || '',
      secondary: '',
      equipment: ex.equipment || '',
      suggestedWeight: Number.isFinite(parsedWeight) && parsedWeight >= 0 ? parsedWeight : 10,
      suggestedReps: ex.repsRange || ex.reps || '10-12',
      defaultSets: Number(ex.sets) || 3,
      restTime: Number(ex.restSeconds || program.rest_timer_seconds) || 60,
      badge: rpeVal ? (isBeginner ? tr('trainer:service.esforco10', { rpeVal: rpeVal }) : tr('trainer:service.rpe', { rpeVal: rpeVal })) : undefined,
      notes: ex.coachNote || '',
      supersetGroupId: ex.supersetGroupId || null,
      videoUrl: ex.customVideoUrl || null,
    };
  });
  return {
    dayId: options?.dayId ?? `assigned-${program.id}`,
    ...(options?.dayName ? { name: options.dayName } : {}),
    ...(options?.shortName ? { shortName: options.shortName } : {}),
    code: options?.code || `assigned-${program.id}`,
    title: program.title,
    focus: tr('trainer:service.prescritoPeloPt'),
    duration: `${Math.max(20, (exercises.length || 4) * 8)} min`,
    badge: tr('trainer:service.prescritoPeloPt'),
    isRestDay: false,
    exercises,
    assignedProgramId: program.id,
    isAssignedByTrainer: true,
    scheduledDays: sanitizeScheduledDays(program.scheduled_days),
    expiresAt: program.expires_at || null,
    blockName: program.block_name || null,
    blockWeek: program.block_week ?? null,
    blockTotalWeeks: program.block_total_weeks ?? null,
    blockPhase: program.block_phase || null,
    trainerName: trainerName || tr('trainer:service.oTeuPt'),
    coachNotes: program.coach_notes || '',
    latestCoachReply: options?.latestCoachReply || null,
  };
}

/** Integra prescrições com dias definidos na semana do atleta e devolve as avulsas para o cartão dedicado. */
export function mergeAssignedProgramsIntoSchedule(baseSchedule = [], assignedPrograms = [], trainerName = '', options = {}) {
  const list = Array.isArray(baseSchedule) ? baseSchedule : [];
  const active = (Array.isArray(assignedPrograms) ? assignedPrograms : []).filter((p) => p && p.status !== 'archived');
  if (active.length === 0) {
    return { schedule: list, unscheduledPrograms: [] };
  }

  const dayMap = new Map();
  const unscheduledPrograms = [];

  for (const prog of active) {
    const days = sanitizeScheduledDays(prog.scheduled_days);
    if (days.length === 0) {
      unscheduledPrograms.push(prog);
      continue;
    }
    for (const d of days) {
      if (!dayMap.has(d)) dayMap.set(d, prog);
    }
  }

  if (dayMap.size === 0) {
    return { schedule: list, unscheduledPrograms };
  }

  const merged = list.map((day) => {
    const prog = dayMap.get(day?.dayId);
    if (!prog) return day;
    return assignedProgramToWorkout(prog, trainerName, {
      ...options,
      dayId: day.dayId,
      dayName: day.name,
      shortName: day.shortName,
      code: day.code || `assigned-${prog.id}`
    });
  });

  return { schedule: merged, unscheduledPrograms };
}

/** Classifica a resposta de atualização do check-in pós-treino para fila/retry (lógica pura). */
export function classifyPostWorkoutCheckinResult({ data, error }) {
  if (error) {
    if (isPermanentSyncError(error)) {
      return { skip: true, error: error.message || error.code || 'erro_definitivo' };
    }
    return false;
  }
  if (!Array.isArray(data) || data.length === 0) {
    // Sessão ainda em fila offline ou inexistente no servidor: tenta novamente após sincronizar sessões
    return false;
  }
  return true;
}

async function sendPostWorkoutCheckinJob(job) {
  if (!canUseTrainerHub(job?.userId || undefined) || !job?.sessionId) return false;
  try {
    const { data, error } = await supabase
      .from('workout_sessions')
      .update({
        actual_rpe: job.actualRpe ?? null,
        pain_flag: Boolean(job.painFlag),
        athlete_feedback: job.athleteFeedback || null
      })
      .eq('id', job.sessionId)
      .select('id');
    return classifyPostWorkoutCheckinResult({ data, error });
  } catch {
    return false;
  }
}

/** Grava o check-in pós-treino (RPE percebido, dor, feedback) numa sessão prescrita, com fila offline. */
export async function submitPostWorkoutCheckin(sessionId, { actualRpe, painFlag, athleteFeedback, userId = null } = {}) {
  if (!canUseTrainerHub(userId || undefined) || !sessionId) return fail(tr('trainer:service.semSessao'));
  const job = {
    key: `checkin:${sessionId}`,
    sessionId,
    userId: userId || null,
    actualRpe: actualRpe ?? null,
    painFlag: Boolean(painFlag),
    athleteFeedback: athleteFeedback || null
  };
  enqueueJob(CHECKIN_SYNC_QUEUE_KEY, job);
  const queued = readQueue(CHECKIN_SYNC_QUEUE_KEY).find((j) => j.key === job.key) || job;
  const result = await sendPostWorkoutCheckinJob(queued);
  if (result === true) {
    try {
      if (typeof window !== 'undefined') {
        const nextList = removeJobIfUnchanged(readQueue(CHECKIN_SYNC_QUEUE_KEY), queued.key, queued.queuedAt);
        localStorage.setItem(CHECKIN_SYNC_QUEUE_KEY, JSON.stringify(nextList));
      }
    } catch {}
    return { data: true, queued: false, error: null };
  }
  if (result && typeof result === 'object' && result.skip) {
    try {
      if (typeof window !== 'undefined') {
        const nextList = removeJobIfUnchanged(readQueue(CHECKIN_SYNC_QUEUE_KEY), queued.key, queued.queuedAt);
        localStorage.setItem(CHECKIN_SYNC_QUEUE_KEY, JSON.stringify(nextList));
      }
    } catch {}
    return fail(result.error);
  }
  return { data: true, queued: true, error: null };
}

/** Reenvia check-ins pendentes depois da sincronização das sessões de treino. */
export async function flushPostWorkoutCheckinQueue(userId) {
  if (!canUseTrainerHub(userId)) return 0;
  return flushQueue(CHECKIN_SYNC_QUEUE_KEY, {
    filterFn: (job) => !job.userId || job.userId === userId,
    sendFn: sendPostWorkoutCheckinJob
  });
}

// ---------- Plano grátis do PT (migration 20261208): até 3 alunos ativos ----------

/** Passa o próprio utilizador a Personal Trainer no plano grátis. */
export async function startFreeTrainer() {
  if (!canUseTrainerHub()) return fail(tr('trainer:service.semSessao'));
  const { error } = await supabase.rpc('start_free_trainer');
  if (error) return fail(error);
  return { data: true, error: null };
}

/** { freeTier, limit, activeCount } do PT com sessão; `limit` null = sem limite. Null se a migration faltar. */
export async function getMyTrainerPlan() {
  if (!canUseTrainerHub()) return { data: null, error: null };
  try {
    const { data, error } = await supabase.rpc('get_my_trainer_plan');
    if (error) return { data: null, error: null };
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return { data: null, error: null };
    return {
      data: {
        freeTier: Boolean(row.free_tier),
        limit: row.athlete_limit == null ? null : Number(row.athlete_limit),
        activeCount: Number(row.active_count) || 0
      },
      error: null
    };
  } catch {
    return { data: null, error: null };
  }
}
