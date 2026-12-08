/**
 * Copy do AB Fitness PRO (PT-PT), fonte única para a apresentação e para a folha de upgrade.
 * Regras: nenhuma promessa sem código por trás, sem travessões, sem emojis.
 */

const GOAL_PHRASE = {
  hypertrophy: 'ganhar massa muscular',
  fat_loss: 'perder gordura sem perder força',
  strength: 'ficar mais forte',
  conditioning: 'ganhar resistência'
};

/** Primeiro nome a partir do nome completo (vazio quando não há). */
export function firstNameOf(fullName) {
  const first = String(fullName || '').trim().split(/\s+/)[0] || '';
  return first.length > 24 ? '' : first;
}

/** "ganhar massa muscular e correr melhor" a partir do perfil de treino. */
export function goalPhrase(profile) {
  const base = GOAL_PHRASE[profile?.primaryGoal] || 'treinar com consistência';
  const runs = Array.isArray(profile?.sports) && profile.sports.includes('corrida');
  return runs ? `${base} e correr melhor` : base;
}

/** Títulos da cena 1. */
export function openingCopy({ name, profile, isPro = false }) {
  const goal = goalPhrase(profile);
  if (isPro) {
    return {
      title: name ? `${name}, o teu PRO está a trabalhar contigo.` : 'O teu PRO está a trabalhar contigo.',
      subtitle: `O teu objetivo é ${goal}. Ajusto a carga, o volume e o descanso à semana que tiveste de facto.`
    };
  }
  return {
    title: name ? `${name}, o teu plano está feito. O PRO faz com que aprenda contigo.` : 'O teu plano está feito. O PRO faz com que aprenda contigo.',
    subtitle: `O teu objetivo é ${goal}. Ajusto a carga, o volume e o descanso à semana que tiveste de facto.`
  };
}

/** Os 5 pilares (nutrição entra na v1.2). */
export const PRO_PILLARS = [
  { id: 'plan', title: 'Plano que se ajusta a ti', short: 'Carga, volume e deload ajustados a ti', line: 'Mesociclo com deload, ajustes do dia com o porquê, coach por voz no descanso e regresso guiado depois de uma lesão.' },
  { id: 'progress', title: 'Evolução completa', short: 'Histórico sem limite e previsão do 1RM', line: 'Histórico sem limite, previsão do teu 1RM e do tempo de prova, relatórios semanais.' },
  { id: 'running', title: 'Corrida com plano', short: 'Planos de meia e maratona com voz', line: 'Meia e maratona com sessões por voz e ritmos que se ajustam às tuas corridas.' },
  { id: 'recovery', title: 'Recuperação de atleta', short: 'Prontidão e recuperação calibradas a ti', line: 'Prontidão calibrada a ti, diário de hábitos e previsão de recuperação muscular.' },
  { id: 'status', title: 'Estatuto e Clube', short: 'Selo PRO, 10 temas e AB Coach todos os dias', line: 'Selo PRO em tudo o que partilhas, dez temas exclusivos e AB Coach todos os dias.' }
];

/** O que fica no grátis, dito na folha para a escolha ser clara. */
export const FREE_KEEPS = 'Continua grátis: registo, plano semanal e Clube.';

/**
 * Cartões da comparação lateral (cena 4). As linhas estão espelhadas: a linha i do Grátis é a versão limitada da
 * linha i do PRO, para a diferença se ler ao deslizar. Cada frase do Grátis é verdadeira (proFeatures.js FREE_LIMITS,
 * FREE_RACE_DISTANCES, 6 temas base): contraste forte, nenhuma mentira (Guideline 2.3.1 da Apple).
 */
export const PRO_CARD = {
  title: 'PRO',
  tagline: 'Carga, deload e ajustes do dia.',
  rows: [
    'Treino ajustado à tua prontidão',
    'Platô apanhado em 3 sessões',
    'Previsão de 1RM e de prova',
    'Meia e maratona com voz',
    'Histórico completo, sem limite',
    'Selo PRO e 10 temas exclusivos'
  ],
  footer: 'Mais tudo o que o grátis tem.'
};

export const FREE_CARD = {
  title: 'Grátis',
  tagline: 'Registas e decides tu.',
  rows: [
    { label: 'Ajuste do dia manual: menos 1 série', kind: 'limit' },
    { label: 'Platô sem aviso', kind: 'no' },
    { label: 'Sem previsão de 1RM nem de prova', kind: 'no' },
    { label: 'Só planos de 5K e 10K', kind: 'limit' },
    { label: 'Só 3 meses de histórico', kind: 'limit' },
    { label: 'Sem selo, só os 6 temas base', kind: 'limit' }
  ],
  footer: 'Inclui registo, plano semanal e Clube.'
};

/** Topo da cena 4 (quem ainda não é PRO), com o primeiro nome quando existe. */
export function plansHeadline({ trialDays = 0, name = '' } = {}) {
  return {
    eyebrow: trialDays > 0 ? `${trialDays} dias grátis no plano anual` : 'AB Fitness PRO',
    // A promessa única do PRO, a mesma na apresentação, na folha e na loja
    // Espaço fixo em "O PRO": o "O" nunca fica sozinho no fim da linha
    title: name ? `${name}, o grátis regista. O\u00a0PRO decide.` : 'O grátis regista. O\u00a0PRO decide.',
    // Segunda linha em safira, fechada pelo ícone do Selo PRO: pertença e estatuto além do resultado
    belong: 'Evolui como membro PRO.'
  };
}

/**
 * Objeções respondidas por baixo do bloco de compra. Só afirma o que o código e as lojas garantem:
 * o aviso antes de cobrar é a notificação local do iOS (scheduleTrialReminder), por isso só aparece na Apple.
 * @param {{ trialDays?: number, store?: 'apple'|'web' }} p
 */
export function faqItems({ trialDays = 0, store = 'apple' } = {}) {
  const items = [];
  if (trialDays > 0) {
    const remind = Math.max(1, trialDays - 2);
    items.push({
      id: 'trial',
      q: `Como funcionam os ${trialDays} dias grátis?`,
      a: store === 'apple'
        ? `Tens o PRO completo desde hoje. No dia ${remind} avisamos-te por notificação. Se cancelares antes do dia ${trialDays}, não pagas nada.`
        : `Tens o PRO completo desde hoje. Se cancelares antes do dia ${trialDays}, não pagas nada.`
    });
  }
  items.push({
    id: 'cancel',
    q: 'Posso cancelar quando quiser?',
    a: store === 'apple'
      ? 'Sim. Nas Definições da conta Apple, até 24 horas antes da renovação. O PRO continua ativo até ao fim do período pago.'
      : 'Sim. Depois de assinares, abres esta página e tocas em Gerir subscrição. O PRO continua ativo até ao fim do período pago.'
  });
  items.push({
    id: 'why',
    q: 'O grátis já regista tudo. Porque pagar?',
    a: 'O PRO decide por ti quanto subir na carga, quando fazer deload e o que mudar no treino quando dormiste mal, correste ontem ou tens dores.'
  });
  items.push({
    id: 'downgrade',
    q: 'E se voltar ao grátis?',
    a: 'Nada do que registaste se apaga. Treinos, corridas e treinos personalizados ficam guardados; a evolução volta a mostrar os últimos 3 meses.'
  });
  return items;
}

/** Títulos da folha por contexto. */
export const REASON_TITLES = {
  default: 'O grátis regista. O\u00a0PRO decide.',
  mesocycles: 'O teu mesociclo está pronto',
  plan_adjusted: 'O teu plano pede um ajuste',
  today_adjusted: 'O teu treino de hoje, ajustado',
  forecast: 'Vê até onde chegas em 8 semanas',
  race_plan: 'Estás pronto para a meia',
  streak_shield: 'Protege a tua chama',
  coach_limit: 'Fala com o AB Coach todos os dias',
  custom_workouts: 'Cria todos os treinos que quiseres',
  extra_workouts: 'Gera treinos sempre que precisares',
  history: 'A tua evolução completa',
  weekly_report: 'O que fazer na próxima semana',
  card_themes: 'Dez temas exclusivos para o teu cartão',
  private_challenges: 'Cria desafios com os teus amigos',
  return_to_training: 'Volta a treinar com um plano de regresso',
  plan_regenerate: 'Refaz o plano quando mudas de objetivo',
  structured_voice: 'Sessões estruturadas por voz',
  readiness: 'A tua prontidão, calibrada a ti',
  recovery: 'Quando estás pronto outra vez',
  body_compare: 'Compara a tua evolução lado a lado',
  trial_ending: 'O teu teste PRO está a terminar',
  trial_ended: 'O teu teste PRO terminou'
};

/** Pilar a destacar primeiro em cada contexto. */
export const REASON_PILLAR = {
  plan_adjusted: 'plan', today_adjusted: 'plan', mesocycles: 'plan', return_to_training: 'plan', extra_workouts: 'plan', custom_workouts: 'plan', plan_regenerate: 'plan',
  forecast: 'progress', history: 'progress', weekly_report: 'progress', body_compare: 'progress',
  race_plan: 'running', structured_voice: 'running',
  readiness: 'recovery', recovery: 'recovery',
  streak_shield: 'status', coach_limit: 'status', card_themes: 'status', private_challenges: 'status'
};

export function pillarsFor(reason) {
  const first = REASON_PILLAR[reason];
  if (!first) return PRO_PILLARS;
  return [...PRO_PILLARS.filter((p) => p.id === first), ...PRO_PILLARS.filter((p) => p.id !== first)];
}

export function ctaLabel({ trialDays = 0, isTrainer = false } = {}) {
  if (isTrainer) return 'Assinar Personal Trainer';
  return trialDays > 0 ? `Começar ${trialDays} dias grátis` : 'Assinar PRO';
}
