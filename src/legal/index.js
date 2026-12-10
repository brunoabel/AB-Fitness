import termos from './termos.js';
import privacidade from './privacidade.js';
import avisoMedico from './avisoMedico.js';
import suporte from './suporte.js';

export const LEGAL_DOCS = {
  '/termos': termos,
  '/privacidade': privacidade,
  '/aviso-medico': avisoMedico,
  '/suporte': suporte
};

/** Documentos no idioma da app. PT-PT é o original (e o HTML pré-gerado); as traduções só carregam quando são precisas. */
export async function loadLegalDocs(locale) {
  if (locale === 'en') return (await import('./en/index.js')).LEGAL_DOCS;
  if (locale === 'pt-BR') return (await import('./pt-BR/index.js')).LEGAL_DOCS;
  return LEGAL_DOCS;
}
