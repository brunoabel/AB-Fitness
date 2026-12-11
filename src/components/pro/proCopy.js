import { tr } from '../../i18n/tr.js';
/**
 * Copy do AB Fitness PRO (textos em src/i18n/locales/<idioma>/pro.json), fonte única para a apresentação e para a folha de upgrade.
 * Regras: nenhuma promessa sem código por trás, sem travessões, sem emojis.
 */

const GOAL_PHRASE = {
  hypertrophy: tr('pro:copy.ganharMassaMuscular'),
  fat_loss: tr('pro:copy.perderGorduraSemPerder'),
  strength: tr('pro:copy.ficarMaisForte'),
  conditioning: tr('pro:copy.ganharResistencia')
};

/** Primeiro nome a partir do nome completo (vazio quando não há). */
export function firstNameOf(fullName) {
  const first = String(fullName || '').trim().split(/\s+/)[0] || '';
  return first.length > 24 ? '' : first;
}

/** "ganhar massa muscular e correr melhor" a partir do perfil de treino. */
export function goalPhrase(profile) {
  const base = GOAL_PHRASE[profile?.primaryGoal] || tr('pro:copy.treinarComConsistencia');
  const runs = Array.isArray(profile?.sports) && profile.sports.includes('corrida');
  return runs ? tr('pro:copy.eCorrerMelhor', { base: base }) : base;
}

/** Títulos da cena 1. */
export function openingCopy({ name, profile, isPro = false }) {
  const goal = goalPhrase(profile);
  if (isPro) {
    return {
      title: name ? tr('pro:copy.oTeuProEsta', { name: name }) : tr('pro:copy.oTeuProEsta2'),
      subtitle: tr('pro:copy.oTeuObjetivoE', { goal: goal })
    };
  }
  return {
    title: name ? tr('pro:copy.oTeuPlanoEsta', { name: name }) : tr('pro:copy.oTeuPlanoEsta2'),
    subtitle: tr('pro:copy.oTeuObjetivoE', { goal: goal })
  };
}

/**
 * Vende o resultado, não o mecanismo: quem não é avançado lê "quanto pesar" e "semana leve";
 * o avançado lê mesociclo, deload e 1RM, que para ele são prova de método.
 */
export const isAdvancedProfile = (profile) => profile?.experienceLevel === 'advanced';
const byLevel = (profile, key) => tr(isAdvancedProfile(profile) ? `pro:copy.${key}` : `pro:copy.${key}Simples`);

/** Os 5 pilares (nutrição entra na v1.2). */
export function proPillars(profile = null) {
  return [
    { id: 'plan', title: tr('pro:copy.planoQueSeAjusta'), short: byLevel(profile, 'cargaVolumeEDeload'), line: byLevel(profile, 'mesocicloComDeloadAjustes') },
    { id: 'progress', title: tr('pro:copy.evolucaoCompleta'), short: byLevel(profile, 'historicoSemLimiteE'), line: byLevel(profile, 'historicoSemLimitePrevisao') },
    { id: 'running', title: tr('pro:copy.corridaComPlano'), short: tr('pro:copy.planosDeMeiaE'), line: tr('pro:copy.meiaEMaratonaCom') },
    { id: 'recovery', title: tr('pro:copy.recuperacaoDeAtleta'), short: tr('pro:copy.prontidaoERecuperacaoCalibradas'), line: tr('pro:copy.prontidaoCalibradaATi') },
    { id: 'status', title: tr('pro:copy.estatutoEClube'), short: tr('pro:copy.seloPro10Temas'), line: tr('pro:copy.seloProEmTudo') }
  ];
}
export const PRO_PILLARS = proPillars();

/** O que fica no grátis, dito na folha para a escolha ser clara. */
export const FREE_KEEPS = tr('pro:copy.continuaGratisRegistoPlano');

/**
 * Cartões da comparação lateral (cena 4). As linhas estão espelhadas: a linha i do Grátis é a versão limitada da
 * linha i do PRO, para a diferença se ler ao deslizar. Cada frase do Grátis é verdadeira (proFeatures.js FREE_LIMITS,
 * FREE_RACE_DISTANCES, 6 temas base): contraste forte, nenhuma mentira (Guideline 2.3.1 da Apple).
 */
export function proCard(profile = null) {
  return {
    title: tr('pro:copy.pro'),
    tagline: byLevel(profile, 'cargaDeloadEAjustes'),
    rows: [
      tr('pro:copy.treinoAjustadoATua'),
      byLevel(profile, 'platoApanhadoEm3'),
      byLevel(profile, 'previsaoDe1rmE'),
      tr('pro:copy.meiaEMaratonaCom2'),
      tr('pro:copy.historicoCompletoSemLimite'),
      tr('pro:copy.seloProE10')
    ],
    footer: tr('pro:copy.maisTudoOQue')
  };
}

export function freeCard(profile = null) {
  return {
    title: tr('pro:copy.gratis'),
    tagline: tr('pro:copy.registasEDecidesTu'),
    rows: [
      { label: tr('pro:copy.ajusteDoDiaManual'), kind: 'limit' },
      { label: byLevel(profile, 'platoSemAviso'), kind: 'no' },
      { label: byLevel(profile, 'semPrevisaoDe1rm'), kind: 'no' },
      { label: tr('pro:copy.soPlanosDe5k'), kind: 'limit' },
      { label: tr('pro:copy.so3MesesDe'), kind: 'limit' },
      { label: tr('pro:copy.semSeloSoOs'), kind: 'limit' }
    ],
    footer: tr('pro:copy.incluiRegistoPlanoSemanal')
  };
}

export const PRO_CARD = proCard();
export const FREE_CARD = freeCard();

/** Topo da cena 4 (quem ainda não é PRO), com o primeiro nome quando existe. */
export function plansHeadline({ trialDays = 0, name = '' } = {}) {
  return {
    eyebrow: trialDays > 0 ? tr('pro:copy.diasGratisNoPlano', { trialDays: trialDays }) : tr('pro:copy.abFitnessPro'),
    // A promessa única do PRO, a mesma na apresentação, na folha e na loja
    // Espaço fixo em "O PRO": o "O" nunca fica sozinho no fim da linha
    title: name ? tr('pro:copy.oGratisRegistaO', { name: name }) : tr('pro:copy.oGratisRegistaO2'),
    // Segunda linha em safira, fechada pelo ícone do Selo PRO: pertença e estatuto além do resultado
    belong: tr('pro:copy.evoluiComoMembroPro')
  };
}

/**
 * Objeções respondidas por baixo do bloco de compra. Só afirma o que o código e as lojas garantem:
 * o aviso antes de cobrar é a notificação local do iOS (scheduleTrialReminder), por isso só aparece na Apple.
 * @param {{ trialDays?: number, store?: 'apple'|'web' }} p
 */
export function faqItems({ trialDays = 0, store = 'apple', profile = null } = {}) {
  const items = [];
  if (trialDays > 0) {
    const remind = Math.max(1, trialDays - 2);
    items.push({
      id: 'trial',
      q: tr('pro:copy.comoFuncionamOsDias', { trialDays: trialDays }),
      a: store === 'apple'
        ? tr('pro:copy.tensOProCompleto', { remind: remind, trialDays: trialDays })
        : tr('pro:copy.tensOProCompleto2', { trialDays: trialDays })
    });
  }
  items.push({
    id: 'cancel',
    q: tr('pro:copy.possoCancelarQuandoQuiser'),
    a: store === 'apple'
      ? tr('pro:copy.simNasDefinicoesDa')
      : tr('pro:copy.simDepoisDeAssinares')
  });
  items.push({
    id: 'why',
    q: tr('pro:copy.oGratisJaRegista'),
    a: byLevel(profile, 'oProDecidePor')
  });
  items.push({
    id: 'downgrade',
    q: tr('pro:copy.eSeVoltarAo'),
    a: tr('pro:copy.nadaDoQueRegistaste')
  });
  return items;
}

/** Títulos da folha por contexto. */
export const REASON_TITLES = {
  default: tr('pro:copy.oGratisRegistaO2'),
  mesocycles: tr('pro:copy.oTeuMesocicloEstaSimples'),
  plan_adjusted: tr('pro:copy.oTeuPlanoPede'),
  today_adjusted: tr('pro:copy.oTeuTreinoDe'),
  forecast: tr('pro:copy.veAteOndeChegas'),
  race_plan: tr('pro:copy.estasProntoParaA'),
  streak_shield: tr('pro:copy.protegeATuaChama'),
  daily_reminders: tr('pro:copy.lembretesDiarios'),
  coach_limit: tr('pro:copy.falaComOAb'),
  custom_workouts: tr('pro:copy.criaTodosOsTreinos'),
  extra_workouts: tr('pro:copy.geraTreinosSempreQue'),
  history: tr('pro:copy.aTuaEvolucaoCompleta'),
  weekly_report: tr('pro:copy.oQueFazerNa'),
  card_themes: tr('pro:copy.dezTemasExclusivosPara'),
  private_challenges: tr('pro:copy.criaDesafiosComOs'),
  return_to_training: tr('pro:copy.voltaATreinarCom'),
  plan_regenerate: tr('pro:copy.refazOPlanoQuando'),
  structured_voice: tr('pro:copy.sessoesEstruturadasPorVoz'),
  readiness: tr('pro:copy.aTuaProntidaoCalibrada'),
  recovery: tr('pro:copy.quandoEstasProntoOutra'),
  body_compare: tr('pro:copy.comparaATuaEvolucao'),
  trial_ending: tr('pro:copy.oTeuTestePro'),
  trial_ended: tr('pro:copy.oTeuTestePro2')
};

/** Título da folha para o contexto, com o termo técnico só para o avançado. */
export function reasonTitle(reason, profile = null) {
  if (reason === 'mesocycles') return byLevel(profile, 'oTeuMesocicloEsta');
  return REASON_TITLES[reason] || REASON_TITLES.default;
}

/** Pilar a destacar primeiro em cada contexto. */
export const REASON_PILLAR = {
  plan_adjusted: 'plan', today_adjusted: 'plan', mesocycles: 'plan', return_to_training: 'plan', extra_workouts: 'plan', custom_workouts: 'plan', plan_regenerate: 'plan',
  forecast: 'progress', history: 'progress', weekly_report: 'progress', body_compare: 'progress',
  race_plan: 'running', structured_voice: 'running',
  readiness: 'recovery', recovery: 'recovery',
  streak_shield: 'status', daily_reminders: 'status', coach_limit: 'status', card_themes: 'status', private_challenges: 'status'
};

export function pillarsFor(reason, profile = null) {
  const pillars = proPillars(profile);
  const first = REASON_PILLAR[reason];
  if (!first) return pillars;
  return [...pillars.filter((p) => p.id === first), ...pillars.filter((p) => p.id !== first)];
}

export function ctaLabel({ trialDays = 0, isTrainer = false } = {}) {
  if (isTrainer) return tr('pro:copy.assinarPersonalTrainer');
  return trialDays > 0 ? tr('pro:copy.comecarDiasGratis', { trialDays: trialDays }) : tr('pro:copy.assinarPro');
}
