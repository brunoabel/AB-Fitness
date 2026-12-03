/**
 * Variante de português do Trainer Hub e dos ecrãs do aluno ligados ao PT (Brasil e Portugal).
 * Usa a mesma deteção da página da lista: primeiro idioma "pt" do aparelho; pt-BR → Brasil, resto → PT-PT.
 * Uso: L('Guardar nota', 'Salvar nota').
 */
import { detectWaitlistLocale } from './waitlistLocale.js';

let cached = null;

export function hubLocale(languages) {
  if (languages) return detectWaitlistLocale({ languages });
  if (cached) return cached;
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  cached = detectWaitlistLocale({ languages: nav ? nav.languages || [nav.language] : [] });
  return cached;
}

/** Texto na variante do aparelho: o primeiro argumento é PT-PT, o segundo PT-BR. */
export function L(ptPT, ptBR) {
  return hubLocale() === 'pt-BR' ? ptBR : ptPT;
}

/** Só para testes: esquece a variante em cache. */
export function resetHubLocaleCache() {
  cached = null;
}
