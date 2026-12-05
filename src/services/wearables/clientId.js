/**
 * Client IDs OAuth dos wearables vindos das variáveis de ambiente.
 * Um valor de exemplo copiado de um .env modelo (ex.: "your_strava_client_id") conta como não configurado:
 * sem isto o botão de ligar aparecia na app iOS e o OAuth falhava ao tocar.
 */
const PLACEHOLDER_RE = /your[_-]|client[_-]?id|placeholder|changeme|xxx|[<>]/i;

export function cleanClientId(value) {
  const v = typeof value === 'string' ? value.trim() : '';
  if (!v || PLACEHOLDER_RE.test(v)) return '';
  return v;
}
