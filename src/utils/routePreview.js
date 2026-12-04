/**
 * Converte o percurso de get_friend_runs ([[lat, lng], ...]) num path SVG que cabe no viewBox,
 * mantendo a proporção real (longitude corrigida pelo cosseno da latitude).
 */
export function buildRoutePath(route, width = 100, height = 56, pad = 4) {
  const pts = (Array.isArray(route) ? route : [])
    .map((p) => (Array.isArray(p) ? [Number(p[0]), Number(p[1])] : null))
    .filter((p) => p && Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (pts.length < 2) return '';

  const meanLat = pts.reduce((acc, p) => acc + p[0], 0) / pts.length;
  const kx = Math.cos((meanLat * Math.PI) / 180);
  const xs = pts.map((p) => p[1] * kx);
  const ys = pts.map((p) => -p[0]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(...xs) - minX;
  const spanY = Math.max(...ys) - minY;
  if (spanX === 0 && spanY === 0) return '';

  // Um eixo sem extensão (percurso reto) não limita a escala
  const scale = Math.min(
    spanX > 0 ? (width - pad * 2) / spanX : Infinity,
    spanY > 0 ? (height - pad * 2) / spanY : Infinity
  );
  const offX = (width - spanX * scale) / 2;
  const offY = (height - spanY * scale) / 2;

  return xs
    .map((x, i) => {
      const px = (offX + (x - minX) * scale).toFixed(1);
      const py = (offY + (ys[i] - minY) * scale).toFixed(1);
      return `${i === 0 ? 'M' : 'L'}${px} ${py}`;
    })
    .join(' ');
}
