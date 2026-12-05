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
  { id: 'plan', title: 'Plano que se ajusta a ti', line: 'Mesociclo com deload, ajustes do dia com o porquê e regresso guiado depois de uma lesão.' },
  { id: 'progress', title: 'Evolução completa', line: 'Histórico sem limite, previsão do teu 1RM e do tempo de prova, relatórios semanais.' },
  { id: 'running', title: 'Corrida com plano', line: 'Meia e maratona com sessões por voz e ritmos que se ajustam às tuas corridas.' },
  { id: 'recovery', title: 'Recuperação de atleta', line: 'Prontidão calibrada a ti, diário de hábitos e previsão de recuperação muscular.' },
  { id: 'status', title: 'Estatuto e Clube', line: 'Selo PRO em tudo o que partilhas, dez temas exclusivos e AB Coach todos os dias.' }
];

/** Comparação Grátis vs. PRO (cena 4). */
export const COMPARISON_ROWS = [
  { label: 'Registar treinos e corridas', free: true },
  { label: 'Plano semanal e progressão', free: true },
  { label: 'Clube, ranking e partilha', free: true },
  { label: 'Mesociclo e Hoje, ajustado', free: false },
  { label: 'Previsão de 1RM e de prova', free: false },
  { label: 'Meia e maratona com voz', free: false },
  { label: 'Evolução completa e relatórios', free: false },
  { label: 'Selo PRO e 10 temas', free: false }
];

/** Títulos da folha por contexto. */
export const REASON_TITLES = {
  default: 'Treina com um plano que se ajusta a ti',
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
