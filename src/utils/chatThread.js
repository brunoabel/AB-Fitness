/**
 * Lógica pura das conversas diretas (testável): separadores de dia, grupos de bolhas e caixa de entrada.
 * Padrão iMessage/WhatsApp: mensagens seguidas do mesmo remetente com menos de GROUP_GAP_MS entre si formam um grupo;
 * só a última bolha do grupo leva cauda, hora e (do amigo) avatar.
 */
import { tr } from '../i18n/tr.js';


export const GROUP_GAP_MS = 5 * 60 * 1000;

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

/** "Hoje", "Ontem", "segunda-feira" (últimos 7 dias) ou "3 de dezembro" / "3 de dezembro de 2025". */
export function dayLabel(iso, now = new Date()) {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return '';
  const diffDays = Math.round((startOfDay(now) - startOfDay(t)) / 86400000);
  if (diffDays === 0) return tr('system:date.today');
  if (diffDays === 1) return tr('system:date.yesterday');
  if (diffDays > 1 && diffDays < 7) return t.toLocaleDateString(tr('common:localeTag'), { weekday: 'long' });
  const sameYear = t.getFullYear() === now.getFullYear();
  return t.toLocaleDateString(tr('common:localeTag'), sameYear ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' });
}

export function timeLabel(iso) {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return '';
  return t.toLocaleTimeString(tr('common:localeTag'), { hour: '2-digit', minute: '2-digit' });
}

/**
 * Lista plana para renderizar: [{ type: 'day', key, label } | { type: 'msg', key, msg, mine, first, last }].
 * `first`/`last`: posição da bolha no seu grupo.
 */
export function buildThread(messages, currentUserId, now = new Date()) {
  const list = Array.isArray(messages) ? messages : [];
  const out = [];
  let prevDay = null;
  for (let i = 0; i < list.length; i += 1) {
    const m = list[i];
    const t = new Date(m.created_at).getTime();
    const day = startOfDay(m.created_at);
    if (day !== prevDay) {
      out.push({ type: 'day', key: `day-${day}`, label: dayLabel(m.created_at, now) });
      prevDay = day;
    }
    const prev = list[i - 1];
    const next = list[i + 1];
    const sameAsPrev = prev && prev.sender_id === m.sender_id && startOfDay(prev.created_at) === day && t - new Date(prev.created_at).getTime() < GROUP_GAP_MS;
    const sameAsNext = next && next.sender_id === m.sender_id && startOfDay(next.created_at) === day && new Date(next.created_at).getTime() - t < GROUP_GAP_MS;
    out.push({ type: 'msg', key: String(m.id), msg: m, mine: m.sender_id === currentUserId, first: !sameAsPrev, last: !sameAsNext });
  }
  return out;
}

/** Id da última mensagem minha que o amigo já leu (para o "Visto" por baixo dela). */
export function lastSeenMineId(messages, currentUserId) {
  const list = Array.isArray(messages) ? messages : [];
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const m = list[i];
    if (m.sender_id !== currentUserId) return null; // o amigo respondeu depois: o "Visto" deixa de ser útil
    if (m.read_at) return m.id;
  }
  return null;
}

/**
 * Caixa de entrada a partir das mensagens recentes (mais recente primeiro) e dos amigos aceites.
 * Uma linha por amigo com: última mensagem, se foi minha e quantas por ler. Ordenada pela mais recente.
 */
export function buildConversations(messages, currentUserId, friends = []) {
  const byId = new Map((friends || []).map((f) => [f.friend_id, f]));
  const rows = new Map();
  for (const m of messages || []) {
    const other = m.sender_id === currentUserId ? m.receiver_id : m.sender_id;
    const friend = byId.get(other);
    if (!friend) continue;
    let row = rows.get(other);
    if (!row) {
      row = { friend, last: m, mine: m.sender_id === currentUserId, unread: 0 };
      rows.set(other, row);
    } else if (new Date(m.created_at) > new Date(row.last.created_at)) {
      row.last = m;
      row.mine = m.sender_id === currentUserId;
    }
    if (m.receiver_id === currentUserId && !m.read_at) row.unread += 1;
  }
  return [...rows.values()].sort((a, b) => new Date(b.last.created_at) - new Date(a.last.created_at));
}

/** "14:05", "Ontem", "seg." ou "03/12" para a linha da caixa de entrada. */
export function inboxTime(iso, now = new Date()) {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return '';
  const diffDays = Math.round((startOfDay(now) - startOfDay(t)) / 86400000);
  if (diffDays === 0) return timeLabel(iso);
  if (diffDays === 1) return tr('system:date.yesterday');
  if (diffDays < 7) return t.toLocaleDateString(tr('common:localeTag'), { weekday: 'short' });
  return t.toLocaleDateString(tr('common:localeTag'), { day: '2-digit', month: '2-digit' });
}
