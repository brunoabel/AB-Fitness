/**
 * Lógica pura da conversa PT-atleta (testável): respostas rápidas por papel, mensagens por enviar,
 * fusão com a sincronização e a primeira mensagem por ler.
 */
import { sanitizeVideoUrl } from './trainerPeriodization.js';

export const TEMP_PREFIX = 'temp_';

/** Respostas rápidas da conversa vazia: o que cada papel costuma escrever primeiro. */
export const quickReplyKeys = (isTrainer) =>
  isTrainer
    ? ['trainer:chat.qrComoCorreu', 'trainer:chat.qrDores', 'trainer:chat.qrBomTrabalho']
    : ['trainer:chat.qrDuvida', 'trainer:chat.qrDor', 'trainer:chat.qrFeito'];

export const isPending = (msg) => String(msg?.id || '').startsWith(TEMP_PREFIX);

/** Mensagem otimista, mostrada com "A enviar..." até o servidor responder. */
export function optimisticMessage({ trainerId, athleteId, senderId, body, videoUrl, now = Date.now() }) {
  return { id: `${TEMP_PREFIX}${now}`, trainer_id: trainerId, athlete_id: athleteId, sender_id: senderId, body, video_url: videoUrl || null, read_at: null, created_at: new Date(now).toISOString() };
}

const signature = (list) => list.map((m) => `${m.id}:${m.read_at ? 1 : 0}`).join('|');

/**
 * Junta a lista do servidor com as mensagens ainda a enviar. Devolve `prev` quando nada mudou,
 * para a sincronização periódica não redesenhar a conversa.
 */
export function mergeServerMessages(prev, serverList) {
  const server = Array.isArray(serverList) ? serverList : [];
  const pending = (prev || []).filter(isPending);
  const next = pending.length ? [...server, ...pending] : server;
  return signature(next) === signature(prev || []) ? prev : next;
}

/** Junta ou atualiza uma mensagem que chegou em tempo real (inserção ou leitura). */
export function upsertMessage(prev, msg) {
  if (!msg?.id) return prev;
  const i = prev.findIndex((m) => m.id === msg.id);
  if (i === -1) return [...prev, msg];
  if (prev[i].read_at === msg.read_at && prev[i].body === msg.body) return prev;
  const next = prev.slice();
  next[i] = { ...prev[i], ...msg };
  return next;
}

/** Id da primeira mensagem do outro ainda por ler, para o separador "Mensagens novas". */
export function firstUnreadId(messages, currentUserId) {
  const m = (messages || []).find((x) => x.sender_id !== currentUserId && !x.read_at);
  return m ? m.id : null;
}

/** Domínio do link de vídeo, sem "www.", para o atleta saber onde vai abrir. */
export function videoHost(url) {
  const safe = sanitizeVideoUrl(url);
  if (!safe) return '';
  try {
    return new URL(safe).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Valida o que vai ser enviado. Um vídeo sem texto leva `fallbackBody` como texto e um link sem protocolo leva https.
 * Devolve { body, videoUrl } ou { error: 'empty' | 'video' }.
 */
export function prepareOutgoing(text, rawVideo, fallbackBody) {
  const body = String(text || '').trim();
  const raw = String(rawVideo || '').trim();
  // "youtube.com/..." sem protocolo: assume https, como no Safari
  const withScheme = raw && !/^[a-z][a-z0-9+.-]*:/i.test(raw) && /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(raw) ? `https://${raw}` : raw;
  const videoUrl = withScheme ? sanitizeVideoUrl(withScheme) : null;
  if (raw && !videoUrl) return { error: 'video' };
  if (!body && !videoUrl) return { error: 'empty' };
  return { body: body || fallbackBody, videoUrl };
}
