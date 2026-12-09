import { localized } from '../../i18n/tr.js';

/** Pedidos de exemplo mostrados na apresentação do AB Coach. */
export const SUGGESTION_CHIPS = localized('coach:chips', [
  { id: 'quads', label: 'Ênfase em quadríceps', prompt: 'Elabora um treino com ênfase total em quadríceps e vasto medial, priorizando agachamento e leg press com cadência controlada.' },
  { id: 'chest_low', label: 'Peito inferior e tríceps', prompt: 'Pretendo um treino focado em peitoral inferior (porção costal) e tríceps. Destaca variações declinadas e paralelas.' },
  { id: 'shoulder_pain', label: 'Ombro sensível: sem barra', prompt: 'Tenho desconforto no ombro ao fazer supino com barra. Elabora um treino de peito e ombros seguro com halteres e polias.' },
  { id: 'quick', label: 'Sessão rápida de 35 min', prompt: 'Tenho apenas 35 minutos disponíveis hoje. Elabora um treino altamente eficiente focado nos grandes exercícios compostos.' },
  { id: 'vtaper', label: 'Costas em V e posterior', prompt: 'Elabora um treino de costas focado na largura de grande dorsal (formato em V) e deltoide posterior.' },
  { id: 'glutes_hams', label: 'Glúteos e isquiotibiais', prompt: 'Elabora um treino focado na cadeia posterior e glúteos, com ênfase em elevação pélvica e variações de Romanian Deadlift.' }
], ['label', 'prompt']);
