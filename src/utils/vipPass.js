export function normalizeVipCode(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 32);
}

export function isValidVipCodeFormat(code) {
  const normalized = normalizeVipCode(code);
  return /^[A-Z0-9-]{4,32}$/.test(normalized);
}

export function buildVipInviteUrl(code, origin = 'https://www.abfitness.app') {
  const normalized = normalizeVipCode(code);
  const cleanOrigin = String(origin || 'https://www.abfitness.app').replace(/\/+$/, '');
  if (!normalized) return cleanOrigin;
  return `${cleanOrigin}/?vip=${encodeURIComponent(normalized)}`;
}

export function buildVipShareMessage({ code, origin = 'https://www.abfitness.app', grantsCoach = false, label = '' } = {}) {
  const normalized = normalizeVipCode(code);
  const url = buildVipInviteUrl(normalized, origin);
  const tier = grantsCoach ? 'Personal Trainer PRO' : 'Atleta PRO';
  const cleanLabel = typeof label === 'string' && label.trim() ? ` (${label.trim()})` : '';
  return `Convite privado AB Fitness${cleanLabel}: acesso ${tier} liberado gratuitamente. Entra pelo link ${url} ou usa o código ${normalized}.`;
}

export function getVipPassStatus(pass, nowMs = Date.now()) {
  if (!pass) return 'revoked';
  if (pass.revoked_at) return 'revoked';
  if (pass.expires_at) {
    const expMs = new Date(pass.expires_at).getTime();
    if (Number.isFinite(expMs) && expMs < nowMs) return 'expired';
  }
  const uses = Number(pass.uses_count) || 0;
  const maxUses = Number(pass.max_uses) || 1;
  if (uses >= maxUses) return 'exhausted';
  return 'active';
}

export function isRepeatedSignupResponse(authData) {
  return Boolean(
    !authData?.session &&
      authData?.user &&
      Array.isArray(authData.user.identities) &&
      authData.user.identities.length === 0,
  );
}
