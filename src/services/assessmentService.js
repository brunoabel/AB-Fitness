/**
 * Avaliação física e anamnese do Trainer Hub (migration 20261204).
 * Todas as funções devolvem { data, error } e nunca lançam; RLS garante que só o PT ativo e o próprio atleta acedem.
 */
import { supabase } from '../lib/supabase.js';
import { canUseTrainerHub } from './trainerService.js';
import { normalizeAnamnesisAnswers, sanitizeExtraQuestions } from '../data/anamnesisQuestions.js';
import { tr } from '../i18n/tr.js';

const fail = (error) => ({ data: null, error: error?.message || String(error) });
const PHOTO_BUCKET = 'assessment-photos';
export const PHOTO_VIEWS = ['front', 'side', 'back'];
const ASSESSMENT_COLUMNS =
  'id, athlete_id, trainer_id, assessed_at, equation_sex, age, weight_kg, height_cm, protocol, skinfolds, circumferences, body_fat_pct, photos, notes';

/** Limpa os números de dobras/perímetros (só valores positivos razoáveis, vírgula aceite). */
export function cleanMeasurements(obj = {}, max = 300) {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) {
    const n = Number(String(v ?? '').replace(',', '.'));
    if (Number.isFinite(n) && n > 0 && n <= max) out[k] = Math.round(n * 10) / 10;
  }
  return out;
}

export async function listAssessments(athleteId) {
  if (!canUseTrainerHub() || !athleteId) return { data: [], error: null };
  const { data, error } = await supabase
    .from('body_assessments')
    .select(ASSESSMENT_COLUMNS)
    .eq('athlete_id', athleteId)
    .order('assessed_at', { ascending: false })
    .limit(50);
  if (error) return { data: [], error: error.message };
  return { data: data || [], error: null };
}

export async function createAssessment(trainerId, athleteId, a) {
  if (!canUseTrainerHub(trainerId) || !athleteId) return fail(tr('trainer:assessmentService.semSessao'));
  const { data, error } = await supabase
    .from('body_assessments')
    .insert({
      athlete_id: athleteId,
      trainer_id: trainerId,
      assessed_at: a.assessedAt || new Date().toISOString(),
      equation_sex: a.equationSex || null,
      age: a.age ? Number(a.age) : null,
      weight_kg: a.weightKg ? Number(a.weightKg) : null,
      height_cm: a.heightCm ? Number(a.heightCm) : null,
      protocol: a.protocol || 'none',
      skinfolds: cleanMeasurements(a.skinfolds, 80),
      circumferences: cleanMeasurements(a.circumferences, 250),
      body_fat_pct: a.bodyFatPct ?? null,
      notes: (a.notes || '').trim().slice(0, 1000) || null
    })
    .select(ASSESSMENT_COLUMNS)
    .single();
  if (error) return fail(error);
  return { data, error: null };
}

export async function deleteAssessment(assessment) {
  if (!canUseTrainerHub() || !assessment?.id) return fail(tr('trainer:assessmentService.semSessao'));
  const paths = Object.values(assessment.photos || {}).filter(Boolean);
  if (paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(paths).catch(() => {});
  const { error } = await supabase.from('body_assessments').delete().eq('id', assessment.id);
  if (error) return fail(error);
  return { data: true, error: null };
}

/** Comprime e envia a foto de uma vista (frente/lado/costas) e grava o caminho na avaliação. */
export async function uploadAssessmentPhoto(assessment, view, file) {
  if (!canUseTrainerHub() || !assessment?.id || !PHOTO_VIEWS.includes(view) || !file) return fail(tr('trainer:assessmentService.fotoInvalida'));
  try {
    // Import dinâmico: o compressor vive no serviço social e só é preciso quando há foto
    const { compressPostPhoto } = await import('./socialService.js');
    const blob = await compressPostPhoto(file, 1280);
    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${assessment.athlete_id}/${assessment.id}/${view}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(path, blob, { contentType: blob.type, upsert: true, cacheControl: '3600' });
    if (upErr) return fail(upErr);
    const photos = { ...(assessment.photos || {}), [view]: path };
    const { data, error } = await supabase
      .from('body_assessments')
      .update({ photos })
      .eq('id', assessment.id)
      .select(ASSESSMENT_COLUMNS)
      .single();
    if (error) return fail(error);
    return { data, error: null };
  } catch (e) {
    return fail(e);
  }
}

/** URLs assinadas (1 h) para as fotos privadas de várias avaliações: { [path]: url }. */
export async function getPhotoUrls(assessments = []) {
  const paths = Array.from(new Set(assessments.flatMap((a) => Object.values(a?.photos || {})).filter(Boolean)));
  if (!canUseTrainerHub() || paths.length === 0) return { data: {}, error: null };
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 3600);
  if (error) return { data: {}, error: error.message };
  const map = {};
  for (const row of data || []) if (row?.path && row?.signedUrl) map[row.path] = row.signedUrl;
  return { data: map, error: null };
}

// ---------- Anamnese ----------

export async function getLatestAnamnesis(athleteId) {
  if (!canUseTrainerHub() || !athleteId) return { data: null, error: null };
  const { data, error } = await supabase
    .from('athlete_anamnesis')
    .select('id, answers, submitted_at')
    .eq('athlete_id', athleteId)
    .order('submitted_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { data: null, error: error.message };
  return { data: data || null, error: null };
}

export async function requestAnamnesis(athleteId) {
  if (!canUseTrainerHub() || !athleteId) return fail(tr('trainer:assessmentService.semSessao'));
  const { error } = await supabase.rpc('request_athlete_anamnesis', { p_athlete_id: athleteId });
  if (error) return fail(error);
  return { data: true, error: null };
}

/** Pedido pendente do PT ativo do atleta logado ({ trainer_id, requested_at, extra_questions } ou null). */
export async function getMyAnamnesisRequest(userId) {
  if (!canUseTrainerHub(userId)) return { data: null, error: null };
  const { data, error } = await supabase.rpc('get_my_anamnesis_request');
  if (error) return { data: null, error: error.message };
  const row = Array.isArray(data) ? data[0] : data;
  return { data: row || null, error: null };
}

export async function submitAnamnesis(userId, rawAnswers, extraQuestions = []) {
  if (!canUseTrainerHub(userId)) return fail(tr('trainer:assessmentService.semSessao'));
  const { answers, missing } = normalizeAnamnesisAnswers(rawAnswers, extraQuestions);
  if (missing.length) return { data: null, error: tr('trainer:assessmentService.respondaATodasAs'), missing };
  const { data, error } = await supabase
    .from('athlete_anamnesis')
    .insert({ athlete_id: userId, answers })
    .select('id, answers, submitted_at')
    .single();
  if (error) return fail(error);
  return { data, error: null };
}

export async function getTrainerAnamnesisForm(trainerId) {
  if (!canUseTrainerHub(trainerId)) return { data: [], error: null };
  const { data, error } = await supabase
    .from('trainer_anamnesis_forms')
    .select('extra_questions')
    .eq('trainer_id', trainerId)
    .maybeSingle();
  if (error) return { data: [], error: error.message };
  return { data: Array.isArray(data?.extra_questions) ? data.extra_questions : [], error: null };
}

export async function saveTrainerAnamnesisForm(trainerId, questions) {
  if (!canUseTrainerHub(trainerId)) return fail(tr('trainer:assessmentService.semSessao'));
  const clean = sanitizeExtraQuestions(questions);
  const { error } = await supabase
    .from('trainer_anamnesis_forms')
    .upsert({ trainer_id: trainerId, extra_questions: clean, updated_at: new Date().toISOString() }, { onConflict: 'trainer_id' });
  if (error) return fail(error);
  return { data: clean, error: null };
}
