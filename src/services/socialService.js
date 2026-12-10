/**
 * Perfil de atleta + sistema social (amigos, feed, respect, head-to-head).
 * Dados de amigos vêm só de RPCs SECURITY DEFINER (supabase/migrations/20261109_social_profiles.sql),
 * que verificam amizade e privacidade no servidor.
 */
import { supabase, isSupabaseConfigured } from '../lib/supabase';

import { publicOrigin } from '../platform/native.js';
import { validateCleanText } from '../utils/contentFilter.js';
import { currentLocale, tr } from '../i18n/tr.js';
const GUEST_ID = 'guest-local-user';
export const canUseSocial = (userId) => Boolean(isSupabaseConfigured() && supabase && userId && userId !== GUEST_ID);

export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;
export const BIO_MAX = 160;
export const ATHLETE_TAGS = ['Hipertrofia', 'Força', 'Híbrido', 'Powerlifting', 'Recomposição', 'Corrida'];
// O valor guardado na base de dados fica em português; só o texto mostrado muda de idioma
const ATHLETE_TAG_KEYS = { Hipertrofia: 'hipertrofia', Força: 'forca', Híbrido: 'hibrido', Powerlifting: 'powerlifting', Recomposição: 'recomposicao', Corrida: 'corrida' };
export const athleteTagLabel = (tag) => (ATHLETE_TAG_KEYS[tag] ? tr(`social:tags.${ATHLETE_TAG_KEYS[tag]}`) : tag);
export const COVER_STYLES = [
  { id: 'midnight', label: tr('social:service.midnight'), className: 'bg-gradient-to-r from-zinc-900 via-zinc-800 to-zinc-900' },
  { id: 'carbon', label: tr('social:service.carbono'), className: 'bg-[radial-gradient(#3f3f46_1px,transparent_1px)] [background-size:8px_8px] bg-zinc-950' },
  { id: 'abyss', label: tr('social:service.abismo'), className: 'bg-gradient-to-r from-slate-950 via-accent-strong/60 to-slate-950' },
  { id: 'gold', label: tr('social:service.ouro24k'), className: 'bg-gradient-to-r from-amber-950 via-yellow-700/50 to-amber-900 border-amber-500/30', badge: tr('social:service.pro') },
  { id: 'titanium', label: tr('social:service.titanio'), className: 'bg-gradient-to-r from-neutral-800 via-stone-700 to-neutral-900 border-white/20', badge: tr('social:service.pro') },
  { id: 'cyberpunk', label: tr('social:service.pulsoEletrico'), className: 'bg-gradient-to-r from-slate-950 via-accent/90 to-accent-strong border-accent-hover/40', badge: tr('social:service.pro') },
  { id: 'aurora', label: tr('social:service.aurora'), className: 'bg-gradient-to-r from-emerald-950 via-emerald-900/70 to-slate-950 border-emerald-500/30', badge: tr('social:service.pro') },
  { id: 'crimson', label: tr('social:service.crimson'), className: 'bg-gradient-to-r from-rose-950 via-red-950/80 to-zinc-950 border-rose-500/25', badge: tr('social:service.pro') },
  { id: 'emerald', label: tr('social:service.esmeraldaReal'), className: 'bg-gradient-to-r from-emerald-950 via-emerald-800/60 to-emerald-950 border-emerald-400/30', badge: tr('social:service.pro') },
  { id: 'amethyst', label: tr('social:service.ametistaReal'), className: 'bg-gradient-to-r from-violet-950 via-violet-900/60 to-zinc-950 border-violet-500/30', badge: tr('social:service.pro') },
  { id: 'sunset', label: tr('social:service.solarFlare'), className: 'bg-gradient-to-r from-amber-950 via-amber-600/60 to-amber-900 border-amber-400/30', badge: tr('social:service.pro') },
  { id: 'electric_blue', label: tr('social:service.azulEletrico'), className: 'bg-gradient-to-r from-surface-2 via-accent-hover/70 to-surface-3 border-accent-hover/30', badge: tr('social:service.pro') },
  { id: 'magma', label: tr('social:service.magmaVulcanico'), className: 'bg-gradient-to-r from-red-950 via-rose-700/60 to-red-900 border-rose-500/30', badge: tr('social:service.pro') },
  { id: 'monochrome_luxury', label: tr('social:service.platinaStealth'), className: 'bg-gradient-to-r from-zinc-950 via-zinc-700/40 to-black border-zinc-500/30', badge: tr('social:service.pro') }
];
export const FEATURED_STATS = [
  { id: 'total_workouts', label: tr('social:service.totalDeTreinos') },
  { id: 'streak', label: tr('social:service.streakAtual') },
  { id: 'monthly_volume', label: tr('social:service.volumeMensal') }
];
export const PRIVACY_FIELDS = [
  { id: 'public_profile', label: tr('social:service.perfilEncontravel'), hint: tr('social:service.outrosAtletasPodemEncontrar') },
  { id: 'show_history', label: tr('social:service.historicoDeTreinos'), hint: tr('social:service.amigosVeemOsTreinos') },
  { id: 'show_weights', label: tr('social:service.cargasEVolume'), hint: tr('social:service.amigosVeemKgExatos') },
  { id: 'show_streak', label: tr('social:service.streak'), hint: tr('social:service.amigosVeemOsDias') },
  { id: 'show_biometrics', label: tr('social:service.biometria'), hint: tr('social:service.pesoEMedidasVisiveis') }
];
export const DEFAULT_PRIVACY = { public_profile: true, show_history: true, show_weights: true, show_streak: true, show_biometrics: false };

const PROFILE_COLUMNS = 'id, username, full_name, avatar_url, cover_style, bio, athlete_tag, home_gym, featured_stat, privacy_settings';

const fail = (error) => ({ data: null, error: error?.message || String(error) });

export async function getMyProfile(userId) {
  if (!canUseSocial(userId)) return { data: null, error: tr('social:service.semSessao') };
  const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle();
  if (error) return fail(error);
  if (data) {
    let coverStyle = data.cover_style;
    try {
      const savedCover = typeof window !== 'undefined' ? localStorage.getItem(`ab_cover_style_${userId}`) : null;
      if (savedCover) coverStyle = savedCover;
    } catch {}
    return {
      data: {
        ...data,
        cover_style: coverStyle || 'midnight',
        privacy_settings: { ...DEFAULT_PRIVACY, ...data.privacy_settings }
      },
      error: null
    };
  }
  const { data: authData } = await supabase.auth.getUser();
  const u = authData?.user;
  if (u && u.id === userId) {
    const seed = {
      id: userId,
      email: u.email || '',
      full_name: u.user_metadata?.full_name || u.email?.split('@')[0] || tr('social:common.atleta')
    };
    const { data: created, error: insertErr } = await supabase
      .from('profiles')
      .upsert(seed, { onConflict: 'id' })
      .select(PROFILE_COLUMNS)
      .maybeSingle();
    if (!insertErr && created) {
      let coverStyle = created.cover_style;
      try {
        const savedCover = typeof window !== 'undefined' ? localStorage.getItem(`ab_cover_style_${userId}`) : null;
        if (savedCover) coverStyle = savedCover;
      } catch {}
      return {
        data: {
          ...created,
          cover_style: coverStyle || 'midnight',
          privacy_settings: { ...DEFAULT_PRIVACY, ...created.privacy_settings }
        },
        error: null
      };
    }
  }
  return { data: null, error: null };
}

export async function updateMyProfile(userId, patch) {
  if (!canUseSocial(userId)) return fail(tr('social:service.semSessao'));
  const allowed = ['username', 'full_name', 'avatar_url', 'cover_style', 'bio', 'athlete_tag', 'home_gym', 'featured_stat', 'privacy_settings'];
  const row = Object.fromEntries(Object.entries(patch).filter(([k]) => allowed.includes(k)));
  if (row.username) row.username = row.username.trim().toLowerCase();

  const cleanChecks = [
    row.username ? validateCleanText(row.username, { isUsername: true, label: tr('social:service.oNomeDeUtilizador') }) : { ok: true },
    row.full_name ? validateCleanText(row.full_name, { label: tr('social:service.oNome') }) : { ok: true },
    row.bio ? validateCleanText(row.bio, { label: tr('social:service.aBiografia') }) : { ok: true },
    row.home_gym ? validateCleanText(row.home_gym, { label: tr('social:service.oGinasio') }) : { ok: true }
  ];
  const failedClean = cleanChecks.find((c) => !c.ok);
  if (failedClean) return fail(failedClean.error);

  const desiredCoverStyle = row.cover_style;
  if (desiredCoverStyle) {
    try {
      localStorage.setItem(`ab_cover_style_${userId}`, desiredCoverStyle);
    } catch {}
  }

  let { data, error } = await supabase.from('profiles').update(row).eq('id', userId).select(PROFILE_COLUMNS).single();

  // Se o Supabase remoto falhar por violação de constraint de cover_style (ex: migration pendente na cloud)
  const isConstraintViolation = Boolean(
    error && (
      error.code === '23514' ||
      String(error.message || '').includes('profiles_cover_style_valid') ||
      String(error.details || '').includes('profiles_cover_style_valid') ||
      String(error.message || '').toLowerCase().includes('cover_style') ||
      String(error.details || '').toLowerCase().includes('cover_style') ||
      String(error.message || '').toLowerCase().includes('check constraint')
    )
  );
  if (isConstraintViolation && desiredCoverStyle) {
    console.warn('Constraint de cover_style restritiva no Supabase remoto. Salvando no banco com fallback "midnight" e preservando estilo escolhido na aplicação.');
    const safeRow = { ...row, cover_style: 'midnight' };
    const retry = await supabase.from('profiles').update(safeRow).eq('id', userId).select(PROFILE_COLUMNS).single();
    if (!retry.error && retry.data) {
      return {
        data: {
          ...retry.data,
          cover_style: desiredCoverStyle || retry.data.cover_style
        },
        error: null
      };
    }
  }

  if (error) return fail(error.code === '23505' ? tr('social:service.esseUsernameJaEsta') : error);

  if (data && desiredCoverStyle) {
    data.cover_style = desiredCoverStyle;
  }
  return { data, error: null };
}

export async function isUsernameAvailable(candidate) {
  const { data, error } = await supabase.rpc('username_available', { candidate });
  if (error) return null;
  return Boolean(data);
}

export async function getMyCardStats() {
  const { data, error } = await supabase.rpc('get_my_card_stats');
  if (error) return null;
  return data?.[0] || null;
}

/** Redimensiona para no máx. 500 px e exporta WebP (JPEG como fallback) antes do upload. */
export async function compressAvatar(file, max = 500) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const size = Math.min(max, side);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  // Recorte quadrado centrado (o círculo é feito no CSS)
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close?.();
  const toBlob = (type, q) => new Promise((r) => canvas.toBlob(r, type, q));
  let blob = await toBlob('image/webp', 0.82);
  if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg', 0.85);
  return blob;
}

export async function uploadAvatar(userId, blob) {
  if (!canUseSocial(userId)) return fail(tr('social:service.semSessao'));
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('avatars').upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
  if (error) return fail(error);
  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  return { data: data.publicUrl, error: null };
}

// ---------- Social ----------
export async function searchAthletes(q) {
  const { data, error } = await supabase.rpc('search_athletes', { q });
  return error ? fail(error) : { data: data || [], error: null };
}

export async function listFriendships() {
  const { data, error } = await supabase.rpc('list_friendships');
  return error ? fail(error) : { data: data || [], error: null };
}

export async function sendFriendRequest(userId, addresseeId) {
  const { error } = await supabase.from('friendships').insert({ requester_id: userId, addressee_id: addresseeId });
  if (error) return fail(error.code === '23505' ? tr('social:service.jaExisteUmPedido') : error);
  return { data: true, error: null };
}

export async function respondFriendRequest(friendshipId, accept) {
  const q = accept
    ? supabase.from('friendships').update({ status: 'accepted' }).eq('id', friendshipId)
    : supabase.from('friendships').delete().eq('id', friendshipId);
  const { error } = await q;
  return error ? fail(error) : { data: true, error: null };
}

export async function removeFriendship(friendshipId) {
  return respondFriendRequest(friendshipId, false);
}

export async function getFriendsWeeklySummary() {
  const { data, error } = await supabase.rpc('get_friends_weekly_summary');
  return error ? fail(error) : { data: data || [], error: null };
}

export async function getFriendFeed(maxItems = 30) {
  const { data, error } = await supabase.rpc('get_friend_feed', { max_items: maxItems });
  return error ? fail(error) : { data: data || [], error: null };
}

/** Corridas partilhadas pelos amigos (30 dias); o percurso já vem cortado 200 m nas pontas pelo servidor. */
export async function getFriendRuns(maxItems = 30) {
  const { data, error } = await supabase.rpc('get_friend_runs', { max_items: maxItems });
  return error ? fail(error) : { data: data || [], error: null };
}

/** Desafio mensal: os meus km, amigos (corridas partilhadas) e total anónimo da comunidade. */
export async function getRunChallenge(monthStartIso) {
  const { data, error } = await supabase.rpc('get_run_challenge', { p_month_start: monthStartIso });
  return error ? fail(error) : { data: data || null, error: null };
}

export async function toggleRunRespect(runId) {
  const { data, error } = await supabase.rpc('toggle_run_respect', { target_run: runId });
  return error ? fail(error) : { data, error: null };
}

export async function toggleRespect(sessionId) {
  const { data, error } = await supabase.rpc('toggle_respect', { target_session: sessionId });
  return error ? fail(error) : { data, error: null };
}

export async function getHeadToHead(friendId, days = 7) {
  const { data, error } = await supabase.rpc('get_head_to_head', { friend: friendId, days });
  if (error) return fail(error);
  const by = Object.fromEntries((data || []).map((r) => [r.who, r]));
  return { data: { me: by.me || null, friend: by.friend || null }, error: null };
}

const PENDING_INVITE_KEY = 'ab_pending_invite_username';

export function athleteLink(username) {
  const clean = String(username || '').trim().replace(/^@+/, '').toLowerCase();
  if (!clean) return publicOrigin();
  // `l`: a pré-visualização do link sai no idioma de quem convida
  const locale = currentLocale();
  return `${publicOrigin()}/?u=${encodeURIComponent(clean)}${locale === 'pt-PT' ? '' : `&l=${locale}`}`;
}

export function savePendingInviteUsername(username) {
  const clean = String(username || '').trim().replace(/^@+/, '').toLowerCase();
  if (!clean) return;
  try {
    localStorage.setItem(PENDING_INVITE_KEY, clean);
  } catch {}
}

export function readPendingInviteUsername() {
  try {
    return localStorage.getItem(PENDING_INVITE_KEY) || '';
  } catch {
    return '';
  }
}

export function clearPendingInviteUsername() {
  try {
    localStorage.removeItem(PENDING_INVITE_KEY);
  } catch {}
}

export async function getPublicAthletePass(username) {
  if (!isSupabaseConfigured() || !supabase) return { data: null, error: tr('social:service.semLigacao') };
  const clean = String(username || '').trim().replace(/^@+/, '').toLowerCase();
  if (clean.length < 3) return { data: null, error: null };
  const { data, error } = await supabase.rpc('get_public_athlete_pass', { p_username: clean });
  if (error) return fail(error);
  return { data: data?.[0] || null, error: null };
}

export async function shareAthleteLink(username) {
  const url = athleteLink(username);
  const clean = String(username || '').trim().replace(/^@+/, '');
  const payload = { title: tr('social:service.abFitness'), text: tr('social:service.treinaComigoNoAb', { clean: clean }), url };
  try {
    if (navigator.share) {
      await navigator.share(payload);
      return 'shared';
    }
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch (e) {
    if (e?.name === 'AbortError') return 'cancelled';
    try {
      await navigator.clipboard.writeText(url);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
}

// ---------- Publicação de Fotos no Perfil & Feed ----------

const POSTS_STORAGE_KEY = 'ab_athlete_posts';
const DM_STORAGE_PREFIX = 'ab_dm_';

/** Redimensiona fotos para publicação preservando a proporção de ecrã (máx 1280px) */
export async function compressPostPhoto(file, maxWidth = 1280) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const toBlob = (type, q) => new Promise((r) => canvas.toBlob(r, type, q));
  let blob = await toBlob('image/webp', 0.85);
  if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg', 0.88);
  return blob;
}

export async function uploadPostPhoto(userId, blob) {
  if (!canUseSocial(userId)) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve({ data: reader.result, error: null });
      reader.readAsDataURL(blob);
    });
  }
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const postPath = `${userId}/post-${Date.now()}.${ext}`;
  try {
    const { error: postsErr } = await supabase.storage.from('posts').upload(postPath, blob, {
      contentType: blob.type,
      cacheControl: '31536000',
      upsert: false
    });
    if (postsErr) throw postsErr;
    const { data } = supabase.storage.from('posts').getPublicUrl(postPath);
    return { data: data.publicUrl, error: null };
  } catch (err) {
    return { data: null, error: err?.message || tr('social:service.naoFoiPossivelEnviar') };
  }
}

export function getLocalPosts() {
  try {
    const raw = localStorage.getItem(POSTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveLocalPosts(posts) {
  try {
    localStorage.setItem(POSTS_STORAGE_KEY, JSON.stringify(posts));
  } catch (e) {
    console.warn('Não foi possível guardar posts localmente:', e);
  }
}

function parsePostStorageLocation(imageUrl, userId) {
  if (typeof imageUrl !== 'string' || !imageUrl) return null;
  try {
    const pathname = new URL(imageUrl).pathname;
    const checks = [
      { prefix: '/storage/v1/object/public/posts/', bucket: 'posts' },
      { prefix: '/storage/v1/object/public/avatars/', bucket: 'avatars' }
    ];
    for (const c of checks) {
      const idx = pathname.indexOf(c.prefix);
      if (idx !== -1) {
        const path = decodeURIComponent(pathname.slice(idx + c.prefix.length));
        if (path && (!userId || path.startsWith(`${userId}/`))) {
          return { bucket: c.bucket, path };
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

export async function createAthletePost(userId, { imageUrl, caption = '', profile = null }) {
  const cleanCaption = validateCleanText(caption, { label: tr('social:service.aLegenda') });
  if (!cleanCaption.ok) return { data: null, error: cleanCaption.error };

  const newPost = {
    id: `post_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    user_id: userId,
    image_url: imageUrl,
    caption: (caption || '').trim(),
    full_name: profile?.full_name || tr('profile:card.atletaAb'),
    username: profile?.username || null,
    avatar_url: profile?.avatar_url || null,
    is_verified: Boolean(profile?.is_verified),
    is_ceo: Boolean(profile?.is_ceo),
    is_pro: Boolean(profile?.is_pro),
    respect_count: 0,
    respected_by_me: false,
    created_at: new Date().toISOString()
  };

  const local = getLocalPosts();
  saveLocalPosts([newPost, ...local]);

  if (canUseSocial(userId) && typeof imageUrl === 'string' && /^https:\/\//i.test(imageUrl)) {
    try {
      const { data, error } = await supabase.from('athlete_posts').insert({
        user_id: userId,
        image_url: imageUrl,
        caption: (caption || '').trim()
      }).select().maybeSingle();

      if (!error && data) {
        newPost.id = data.id;
        const updated = getLocalPosts().map((p) => (p.image_url === imageUrl ? { ...p, id: data.id } : p));
        saveLocalPosts(updated);
      } else {
        throw error || new Error('insert sem dados');
      }
    } catch (err) {
      // O servidor recusou: não fingir sucesso (a foto ficaria só neste aparelho, invisível para os amigos)
      saveLocalPosts(getLocalPosts().filter((p) => p.id !== newPost.id));
      if (err?.code === '22023' || err?.code === '42501') {
        return { data: null, error: err.message || tr('social:service.conteudoOuContaNao') };
      }
      return { data: null, error: tr('social:service.naoFoiPossivelPublicar') };
    }
  }

  return { data: newPost, error: null };
}

/** Apaga uma publicação do próprio autor (BD, ficheiro no Storage e cópia local). */
export async function deleteAthletePost(userId, postId, imageUrl = null) {
  if (!userId || !postId) return { error: tr('social:service.publicacaoInvalida') };

  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (canUseSocial(userId) && uuidRe.test(String(postId))) {
    const { error } = await supabase
      .from('athlete_posts')
      .delete()
      .eq('id', postId)
      .eq('user_id', userId);
    if (error) {
      return { error: error.message || tr('social:service.naoFoiPossivelApagar') };
    }

    const loc = parsePostStorageLocation(imageUrl, userId);
    if (loc) {
      try {
        await supabase.storage.from(loc.bucket).remove([loc.path]);
      } catch {
        // Melhor esforço: linha já foi apagada
      }
    }
  }

  saveLocalPosts(getLocalPosts().filter((p) => p.id !== postId));
  return { error: null };
}

export async function listAthletePosts(targetUserId) {
  let posts = [];
  if (canUseSocial(targetUserId)) {
    try {
      const { data, error } = await supabase
        .from('athlete_posts')
        .select('*')
        .eq('user_id', targetUserId)
        .order('created_at', { ascending: false })
        .limit(50);
      if (!error && data) posts = data;
    } catch {}
  }

  const local = getLocalPosts().filter((p) => p.user_id === targetUserId);
  const mergedMap = new Map();
  [...local, ...posts].forEach((p) => {
    if (!mergedMap.has(p.id)) mergedMap.set(p.id, p);
  });
  const result = Array.from(mergedMap.values()).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return { data: result, error: null };
}

export async function listFeedPosts() {
  const local = getLocalPosts();
  let serverPosts = [];
  if (isSupabaseConfigured() && supabase) {
    try {
      const { data: rpcData, error: rpcErr } = await supabase.rpc('get_friend_posts', { max_items: 30 });
      if (!rpcErr && Array.isArray(rpcData)) {
        serverPosts = rpcData;
      } else {
        const { data } = await supabase
          .from('athlete_posts')
          .select('id, user_id, image_url, caption, respect_count, created_at')
          .order('created_at', { ascending: false })
          .limit(30);
        if (data) serverPosts = data;
      }
    } catch (err) {
      console.warn('Falha ao listar posts do feed:', err);
    }
  }

  const mergedMap = new Map();
  [...serverPosts, ...local].forEach((p) => {
    if (!mergedMap.has(p.id)) mergedMap.set(p.id, p);
  });
  const result = Array.from(mergedMap.values()).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return { data: result, error: null };
}

export async function togglePostRespect(postId, currentUserId) {
  const local = getLocalPosts();
  let updatedRespects = 0;
  const updated = local.map((p) => {
    if (p.id === postId) {
      const respected = !p.respected_by_me;
      const count = Math.max(0, (p.respect_count || 0) + (respected ? 1 : -1));
      updatedRespects = count;
      return { ...p, respected_by_me: respected, respect_count: count };
    }
    return p;
  });
  saveLocalPosts(updated);

  if (canUseSocial(currentUserId)) {
    try {
      await supabase.rpc('toggle_post_respect', { target_post: postId });
    } catch {}
  }
  return { data: updatedRespects, error: null };
}

// ---------- Conversas e Mensagens Diretas (DMs) ----------

function getDmKey(userA, userB) {
  const pair = [userA, userB].sort().join('_');
  return `${DM_STORAGE_PREFIX}${pair}`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listDirectMessages(currentUserId, friendId) {
  if (!currentUserId || !friendId) return { data: [], error: null };
  const key = getDmKey(currentUserId, friendId);
  let localMsgs = [];
  try {
    const raw = localStorage.getItem(key);
    if (raw) localMsgs = JSON.parse(raw);
  } catch {}

  if (canUseSocial(currentUserId) && UUID_RE.test(currentUserId) && UUID_RE.test(friendId)) {
    try {
      const { data, error } = await supabase
        .from('friend_messages')
        .select('id, sender_id, receiver_id, content, created_at, read_at')
        .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${currentUserId})`)
        // As 100 mais recentes (desc + limit); a ordem cronológica é reposta no sort abaixo.
        .order('created_at', { ascending: false })
        .limit(100);
      if (!error && Array.isArray(data)) {
        // Servidor é fonte de verdade: limpa eventuais IDs locais temporários (msg_*) para não duplicar mensagens
        const sorted = [...data].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        try {
          localStorage.setItem(key, JSON.stringify(sorted));
        } catch {}
        return { data: sorted, error: null };
      }
      if (error) return { data: localMsgs, error: error.message };
    } catch (err) {
      return { data: localMsgs, error: err?.message || tr('social:service.falhaAoCarregarMensagens') };
    }
  }

  return { data: localMsgs, error: null };
}

/**
 * Mensagens recentes de todas as conversas (minhas e para mim), mais recente primeiro, para a caixa de entrada.
 * A RLS (friend_messages_select) já limita às conversas onde sou remetente ou destinatário.
 */
export async function listRecentMessages(currentUserId, limit = 300) {
  if (!canUseSocial(currentUserId) || !UUID_RE.test(currentUserId)) return { data: [], error: null };
  try {
    const { data, error } = await supabase
      .from('friend_messages')
      .select('id, sender_id, receiver_id, content, created_at, read_at')
      .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) return { data: [], error: error.message };
    return { data: data || [], error: null };
  } catch (err) {
    return { data: [], error: err?.message || tr('social:service.falhaAoCarregarConversas') };
  }
}

/** Marca como lidas as mensagens do amigo para mim (a RLS só deixa o destinatário mexer em read_at). */
export async function markConversationRead(currentUserId, friendId) {
  if (!canUseSocial(currentUserId) || !UUID_RE.test(currentUserId) || !UUID_RE.test(friendId)) return { error: null };
  try {
    const { error } = await supabase
      .from('friend_messages')
      .update({ read_at: new Date().toISOString() })
      .eq('sender_id', friendId)
      .eq('receiver_id', currentUserId)
      .is('read_at', null);
    return { error: error?.message || null };
  } catch (err) {
    return { error: err?.message || tr('social:service.falhaAoMarcarComoLida') };
  }
}

export async function sendDirectMessage(currentUserId, friendId, content, senderProfile = null) {
  const trimmed = (content || '').trim();
  if (!trimmed) return { data: null, error: tr('social:service.mensagemVazia') };
  const cleanCheck = validateCleanText(trimmed, { label: tr('social:service.aMensagem') });
  if (!cleanCheck.ok) return { data: null, error: cleanCheck.error };
  const key = getDmKey(currentUserId, friendId);

  if (canUseSocial(currentUserId)) {
    try {
      const { data, error } = await supabase
        .from('friend_messages')
        .insert({
          sender_id: currentUserId,
          receiver_id: friendId,
          content: trimmed
        })
        .select('id, sender_id, receiver_id, content, created_at, read_at')
        .single();
      if (error || !data) {
        return { data: null, error: error?.message || tr('social:service.naoFoiPossivelEnviar2') };
      }
      const savedMsg = {
        ...data,
        sender_name: senderProfile?.full_name || tr('social:common.eu')
      };
      try {
        const raw = localStorage.getItem(key);
        const msgs = raw ? JSON.parse(raw) : [];
        const deduped = msgs.filter((m) => m.id !== savedMsg.id && !String(m.id || '').startsWith('msg_'));
        deduped.push(savedMsg);
        localStorage.setItem(key, JSON.stringify(deduped));
      } catch {}
      return { data: savedMsg, error: null };
    } catch (err) {
      return { data: null, error: err?.message || tr('social:service.erroDeLigacaoAo') };
    }
  }

  const localMsg = {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    sender_id: currentUserId,
    receiver_id: friendId,
    content: trimmed,
    created_at: new Date().toISOString(),
    sender_name: senderProfile?.full_name || tr('social:common.eu')
  };
  try {
    const raw = localStorage.getItem(key);
    const msgs = raw ? JSON.parse(raw) : [];
    msgs.push(localMsg);
    localStorage.setItem(key, JSON.stringify(msgs));
  } catch {}
  return { data: localMsg, error: null };
}
