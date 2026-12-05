/** Instante (ms) de uma sessão registada, sem dependências (o painel usa-o sem arrastar o catálogo de exercícios). */
export function parseSessionTime(s) {
  if (!s) return 0;
  if (typeof s.timestamp === 'number' && Number.isFinite(s.timestamp)) return s.timestamp;
  const iso = s.completedAt || s.created_at;
  if (iso) {
    const t = new Date(iso).getTime();
    if (Number.isFinite(t)) return t;
  }
  if (s.date) {
    const t = new Date(s.date).getTime();
    if (Number.isFinite(t)) return t;
  }
  return 0;
}
