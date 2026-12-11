/**
 * Último perfil social carregado (nome, foto, capa, números do cartão), guardado no aparelho.
 * O separador Perfil, o cabeçalho e o menu mostram-no logo ao abrir e quando não há rede, em vez de um cartão vazio.
 * A foto fica também guardada (data URL, até 200 kB) para aparecer sem rede.
 * A chave começa por "ab_", por isso sai do aparelho no logout (utils/userDataReset.js).
 */
export const PROFILE_CACHE_KEY = 'ab_profile_cache_v1';
export const AVATAR_MAX_BYTES = 200000;

const defaultStorage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

function readRaw(storage) {
  try {
    const raw = storage?.getItem(PROFILE_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeRaw(value, storage) {
  try {
    storage?.setItem(PROFILE_CACHE_KEY, JSON.stringify(value));
  } catch {}
}

export function writeProfileCache(userId, profile, stats = null, storage = defaultStorage()) {
  if (!userId || !profile) return;
  const prev = readRaw(storage);
  // A foto guardada só se mantém enquanto o endereço da foto não mudar
  const avatar = prev?.userId === userId && prev.avatar?.url && prev.avatar.url === profile.avatar_url ? prev.avatar : null;
  writeRaw({ userId, profile, stats: stats || null, avatar }, storage);
}

/** Guarda a foto (data URL) do perfil já guardado, se o endereço for o mesmo. */
export function writeCachedAvatar(userId, url, dataUrl, storage = defaultStorage()) {
  const prev = readRaw(storage);
  if (!prev || prev.userId !== userId || !url || prev.profile?.avatar_url !== url) return;
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/') || dataUrl.length > AVATAR_MAX_BYTES * 1.4) return;
  writeRaw({ ...prev, avatar: { url, data: dataUrl } }, storage);
}

/** A foto deste endereço já está guardada? */
export function hasCachedAvatar(userId, url, storage = defaultStorage()) {
  const prev = readRaw(storage);
  return Boolean(prev && prev.userId === userId && url && prev.avatar?.url === url);
}

/** Perfil guardado desta conta ({ profile, stats }) ou null. O avatar_url é sempre o endereço real (nunca a cópia). */
export function readProfileCache(userId, storage = defaultStorage()) {
  if (!userId) return null;
  const cached = readRaw(storage);
  if (!cached || cached.userId !== userId || !cached.profile) return null;
  return { profile: cached.profile, stats: cached.stats || null };
}

/** Foto para mostrar: a cópia guardada quando é a mesma foto (aparece sem rede), senão o endereço. Só para exibir. */
export function avatarForDisplay(userId, url, storage = defaultStorage()) {
  if (!userId || !url) return url || null;
  const cached = readRaw(storage);
  return cached?.userId === userId && cached.avatar?.url === url && cached.avatar.data ? cached.avatar.data : url;
}

/** Descarrega a foto do perfil e guarda-a para aparecer sem rede (falha em silêncio). */
export async function cacheAvatarImage(userId, url, { fetchImpl = globalThis.fetch, storage = defaultStorage() } = {}) {
  if (!userId || typeof url !== 'string' || !url.startsWith('https://') || typeof fetchImpl !== 'function' || hasCachedAvatar(userId, url, storage)) return;
  try {
    const res = await fetchImpl(url);
    if (!res.ok) return;
    const blob = await res.blob();
    if (!blob || blob.size > AVATAR_MAX_BYTES || !String(blob.type).startsWith('image/')) return;
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    writeCachedAvatar(userId, url, dataUrl, storage);
  } catch {}
}
