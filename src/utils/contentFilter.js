/**
 * Filtro leve de conteúdo ofensivo para legendas, biografia, username e mensagens diretas.
 * Normaliza acentos/maiúsculas e evita falsos positivos em palavras normais de português e fitness.
 */

const OFFENSIVE_WHOLE_WORDS = [
  // Português (PT / BR)
  'caralho', 'caralhos', 'foda-se', 'fodase', 'foder', 'fodido', 'fodida', 'fdp',
  'puta', 'putas', 'putaria', 'puto', 'filho da puta', 'filha da puta',
  'merda', 'merdas', 'cabrao', 'cabra', 'corno', 'corna',
  'paneleiro', 'paneleiros', 'viado', 'viados', 'bicha', 'sapatão', 'sapatao',
  'preto de merda', 'macaco', 'crioulo', 'cigano de merda',
  'estupro', 'estuprar', 'violar', 'violacao', 'pedofilo', 'pedofilia',
  'nazi', 'nazista', 'hitler', 'suicidio', 'mata-te', 'matar-te', 'se mata',
  'cona', 'conas', 'pila', 'pilas', 'picha', 'broche', 'escroto', 'otario', 'otaria',
  'imbecil', 'retardado', 'retardada', 'mongoloide',
  // Inglês
  'fuck', 'fucking', 'fucker', 'motherfucker', 'bitch', 'bitches', 'whore', 'slut',
  'cunt', 'cock', 'dick', 'pussy', 'nigger', 'nigga', 'faggot', 'fag', 'kike',
  'chink', 'retard', 'retarded', 'rapist', 'rape', 'kill yourself', 'kys', 'porn', 'xxx'
];

const OFFENSIVE_USERNAME_TOKENS = [
  'caralho', 'fodase', 'foder', 'fdp', 'puta', 'putaria', 'cabrao',
  'paneleiro', 'viado', 'pedofilo', 'pedofilia', 'estupro', 'nazi', 'nazista', 'hitler',
  'fuck', 'motherfucker', 'bitch', 'whore', 'slut', 'cunt', 'nigger', 'nigga', 'faggot',
  'retard', 'rapist', 'porn'
];

function stripDiacritics(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const WORD_REGEX = new RegExp(
  `\\b(${OFFENSIVE_WHOLE_WORDS.map(escapeRegExp).join('|')})\\b`,
  'i'
);

/** Verifica se o texto contém termos ofensivos ou abusivos. */
export function containsOffensiveContent(text, { isUsername = false } = {}) {
  const normalized = stripDiacritics(text).trim();
  if (!normalized) return false;
  if (isUsername) {
    const compact = normalized.replace(/[^a-z0-9]/g, '');
    if (OFFENSIVE_USERNAME_TOKENS.some((tok) => compact.includes(tok))) return true;
    const spaced = normalized.replace(/[._-]+/g, ' ');
    return WORD_REGEX.test(spaced);
  }
  return WORD_REGEX.test(normalized);
}

/** Valida texto social, devolvendo `{ ok, error }` em português de Portugal. */
export function validateCleanText(text, { isUsername = false, label = 'O texto' } = {}) {
  if (containsOffensiveContent(text, { isUsername })) {
    return {
      ok: false,
      error: `${label} contém linguagem imprópria não permitida na comunidade AB Fitness.`
    };
  }
  return { ok: true, error: null };
}
