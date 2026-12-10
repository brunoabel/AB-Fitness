import { comparePriority, getAthletePriority, needsTrainer } from './trainerAnalytics.js';

/** A pesquisa só aparece a partir deste número de atletas. */
export const SEARCH_FROM = 8;

const fold = (text) => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const time = (iso) => new Date(iso || 0).getTime() || 0;

export const trainedToday = (ath, now = new Date()) =>
  Boolean(ath?.last_session_at) && new Date(ath.last_session_at).toDateString() === now.toDateString();

const SORTS = {
  recent: (a, b) => time(b.last_session_at) - time(a.last_session_at),
  adherence: (a, b) => (b.workouts_7d || 0) - (a.workouts_7d || 0),
  name: (a, b) => String(a.full_name || '').localeCompare(String(b.full_name || ''))
};

const groupOf = (priority) => (needsTrainer(priority) ? 'needs' : priority.level);

/**
 * Lista do Hub. Por prioridade devolve os grupos needs, quiet e ok (só os que têm gente); nas outras ordenações
 * devolve um grupo único, porque quem pede A-Z procura um nome e não uma prioridade.
 */
export function groupRoster(roster, { search = '', filter = 'all', sort = 'priority' } = {}, now = new Date()) {
  const query = fold(search.trim());
  const rows = roster
    .filter((ath) => {
      if (query && !fold(ath.full_name).includes(query)) return false;
      if (filter === 'today') return trainedToday(ath, now);
      if (filter.startsWith('tag:')) return (ath.tags || []).includes(filter.slice(4));
      return true;
    })
    .sort(SORTS[sort] || ((a, b) => comparePriority(a, b, now)))
    .map((ath) => ({ ath, priority: getAthletePriority(ath, now) }));
  if (SORTS[sort]) return rows.length ? [{ id: 'all', rows }] : [];
  return ['needs', 'quiet', 'ok']
    .map((id) => ({ id, rows: rows.filter((r) => groupOf(r.priority) === id) }))
    .filter((g) => g.rows.length);
}
