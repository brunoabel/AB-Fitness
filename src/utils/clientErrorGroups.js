/**
 * Agrupa linhas de public.client_errors pelo mesmo erro (lógica pura, partilhada pelo painel de admin).
 * Números, UUIDs e hashes de chunks são normalizados para que "aberta há 12 s" e "aberta há 40 s" contem juntos.
 */
export function errorGroupKey(message) {
  return String(message || '')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>')
    .replace(/-[A-Za-z0-9_]{8}\.js/g, '-<hash>.js')
    .replace(/\d+/g, '#')
    .trim();
}

export function groupClientErrors(rows = []) {
  const groups = new Map();
  for (const row of rows) {
    if (!row?.message) continue;
    const key = errorGroupKey(row.message);
    const at = new Date(row.created_at).getTime();
    let g = groups.get(key);
    if (!g) {
      g = { key, message: row.message, count: 0, users: new Set(), platforms: new Set(), versions: new Set(), firstAt: at, lastAt: at, sample: row };
      groups.set(key, g);
    }
    g.count += 1;
    if (row.user_id) g.users.add(row.user_id);
    if (row.platform) g.platforms.add(row.platform);
    if (row.app_version) g.versions.add(row.app_version);
    if (at < g.firstAt) g.firstAt = at;
    if (at >= g.lastAt) {
      g.lastAt = at;
      g.sample = row;
      g.message = row.message;
    }
  }
  return [...groups.values()]
    .map((g) => ({
      ...g,
      users: g.users.size,
      platforms: [...g.platforms].sort(),
      versions: [...g.versions].sort()
    }))
    .sort((a, b) => b.lastAt - a.lastAt);
}
