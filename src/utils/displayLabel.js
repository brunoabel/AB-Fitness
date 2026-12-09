import { muscleName } from '../i18n/exerciseNames.js';

/**
 * Rótulos de grupo muscular para o ecrã, no idioma da app.
 * Os dados usam 'Abdômen' como identificador de grupo (motor, catálogo do AB Coach e planos já guardados),
 * por isso a grafia só muda na apresentação (PT-PT mostra 'Abdómen').
 */
export function displayLabel(value) {
  return typeof value === 'string' ? muscleName(value) : value;
}
