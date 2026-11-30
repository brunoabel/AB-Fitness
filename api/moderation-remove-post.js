/**
 * Vercel Serverless Function: remove uma publicação denunciada (BD + ficheiro no Storage).
 * Apenas utilizadores com role IN ('admin', 'ceo') podem executar esta operação.
 */

import { createClient } from '@supabase/supabase-js';
import { requireSupabaseUser } from './_auth.js';
import { applyCors } from './_cors.js';
import { fetchWithTimeout } from './_fetch.js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function parseStorageObjectFromUrl(imageUrl) {
  if (typeof imageUrl !== 'string' || !imageUrl) return null;
  try {
    const pathname = new URL(imageUrl).pathname;
    const markers = [
      { prefix: '/storage/v1/object/public/posts/', bucket: 'posts' },
      { prefix: '/storage/v1/object/public/avatars/', bucket: 'avatars' }
    ];
    for (const m of markers) {
      const idx = pathname.indexOf(m.prefix);
      if (idx !== -1) {
        const objectPath = decodeURIComponent(pathname.slice(idx + m.prefix.length));
        if (objectPath && !objectPath.includes('..')) {
          return { bucket: m.bucket, path: objectPath };
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

export default async function handler(req, res) {
  if (applyCors(req, res, 'POST, OPTIONS')) return;

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const { user, error: authError } = await requireSupabaseUser(req);
  if (authError || !user) {
    return res.status(401).json({ error: authError || 'Autenticação necessária' });
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: 'Configuração do servidor incompleta.' });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  } catch {
    return res.status(400).json({ error: 'Corpo JSON inválido' });
  }

  const reportId = typeof body?.reportId === 'string' ? body.reportId.trim() : '';
  if (!/^[0-9a-f-]{36}$/i.test(reportId)) {
    return res.status(400).json({ error: 'Identificador de denúncia inválido.' });
  }

  const adminSupabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
    global: { fetch: fetchWithTimeout }
  });

  const { data: actorProfile, error: actorErr } = await adminSupabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (actorErr) {
    return res.status(500).json({ error: 'Não foi possível validar permissões de moderação.' });
  }
  if (!actorProfile || !['admin', 'ceo'].includes(actorProfile.role)) {
    return res.status(403).json({ error: 'Apenas administradores ou CEO podem remover publicações.' });
  }

  const { data: reportRow, error: reportErr } = await adminSupabase
    .from('content_reports')
    .select('id, target_type, target_id')
    .eq('id', reportId)
    .maybeSingle();

  if (reportErr) {
    return res.status(500).json({ error: 'Erro ao ler a denúncia.' });
  }
  if (!reportRow) {
    return res.status(404).json({ error: 'Denúncia não encontrada.' });
  }

  let storageTarget = null;
  if (reportRow.target_type === 'post') {
    const { data: postRow } = await adminSupabase
      .from('athlete_posts')
      .select('id, image_url')
      .eq('id', reportRow.target_id)
      .maybeSingle();
    if (postRow?.image_url) {
      storageTarget = parseStorageObjectFromUrl(postRow.image_url);
    }

    const { error: delPostErr } = await adminSupabase
      .from('athlete_posts')
      .delete()
      .eq('id', reportRow.target_id);
    if (delPostErr) {
      return res.status(500).json({ error: 'Não foi possível remover a publicação.' });
    }
  }

  const { error: updateReportErr } = await adminSupabase
    .from('content_reports')
    .update({ status: 'removed', resolved_at: new Date().toISOString() })
    .eq('target_type', reportRow.target_type)
    .eq('target_id', reportRow.target_id)
    .eq('status', 'open');

  if (updateReportErr) {
    return res.status(500).json({ error: 'Publicação removida, mas falhou ao atualizar a denúncia.' });
  }

  let storageRemoved = false;
  if (storageTarget) {
    try {
      const { error: storageErr } = await adminSupabase.storage
        .from(storageTarget.bucket)
        .remove([storageTarget.path]);
      storageRemoved = !storageErr;
      if (storageErr) {
        console.warn('Falha ao apagar ficheiro no Storage na moderação:', storageErr.message);
      }
    } catch (err) {
      console.warn('Exceção ao apagar ficheiro no Storage na moderação:', err?.message || err);
    }
  }

  return res.status(200).json({ ok: true, storageRemoved });
}
