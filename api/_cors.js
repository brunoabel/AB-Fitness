/**
 * CORS das APIs: responde com a origem do pedido quando é conhecida (site, previews da Vercel, localhost e a app
 * nativa Capacitor, cuja origem é capacitor://localhost no iOS e http://localhost no Android).
 * Devolve true quando era um preflight OPTIONS (já respondido).
 */
const ALLOWED_ORIGINS = [
  /^https:\/\/([a-z0-9-]+\.)?abfitness\.app$/,
  // Só as previews deste projeto: qualquer *.vercel.app podia ser de terceiros
  /^https:\/\/bafitness-[a-z0-9-]+-brunoabels-projects\.vercel\.app$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
  /^capacitor:\/\/localhost$/,
  /^ionic:\/\/localhost$/
];

export function isAllowedOrigin(origin) {
  return typeof origin === 'string' && ALLOWED_ORIGINS.some((re) => re.test(origin));
}

export function applyCors(req, res, methods = 'POST, OPTIONS') {
  const origin = req.headers?.origin;
  res.setHeader('Vary', 'Origin');
  if (isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', methods);
    res.setHeader('Access-Control-Allow-Headers', 'X-Requested-With, Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }
  return false;
}
