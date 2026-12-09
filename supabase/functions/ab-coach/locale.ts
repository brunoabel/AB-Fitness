/**
 * locale.ts — idioma das respostas do AB Coach.
 * A app envia `locale` (pt-PT, pt-BR ou en) no corpo do pedido. Sem ele (versões antigas da app) fica PT-PT,
 * a língua de origem da app.
 */

export type CoachLocale = "pt-PT" | "pt-BR" | "en";

export function normalizeLocale(value: unknown): CoachLocale {
  const tag = String(value ?? "").trim().toLowerCase().replace("_", "-");
  if (tag === "pt-br" || tag.startsWith("pt-br-")) return "pt-BR";
  if (tag.startsWith("en")) return "en";
  return "pt-PT";
}

/** Regra de idioma no topo do prompt: a resposta (mensagem e textos do treino) sai na língua da pessoa. */
export const LANGUAGE_RULE: Record<CoachLocale, string> = {
  "pt-PT":
    "Fala sempre em português de Portugal (tratamento por tu, vocabulário de Portugal: ginásio, telemóvel, registo, anca, gémeos), com tom motivador, direto e didático, sem enrolação e sem ser robótico.",
  "pt-BR":
    "Fale sempre em português do Brasil (tratamento por você, vocabulário do Brasil: academia, celular, registro, quadril, panturrilha), com tom motivador, direto e didático, sem enrolação e sem ser robótico.",
  en:
    "Always reply in English (second person, plain everyday gym vocabulary), with a motivating, direct and clear tone, no fluff and never robotic. The exercise catalog below is in Portuguese: keep the exact ids, but write every text you produce (mensagem, foco, observacoes, notes) in English."
};

type MessageKey =
  | "payloadTooLarge"
  | "invalidRequest"
  | "noValidMessages"
  | "serviceUnavailable"
  | "consentCheckUnavailable"
  | "consentRequired"
  | "suspended"
  | "rateLimited"
  | "quotaUnavailable"
  | "timeout"
  | "providerBusy"
  | "providerError"
  | "emptyReply"
  | "badFormat"
  | "validationFailed"
  | "unexpected"
  | "engineNote"
  | "extraWorkoutsLimit"
  | "quotaNarrative"
  | "quotaProDaily"
  | "quotaFreeWeekly";

const MESSAGES: Record<CoachLocale, Record<MessageKey, string>> = {
  "pt-PT": {
    payloadTooLarge: "Pedido demasiado grande.",
    invalidRequest: "Formato de pedido inválido. 'messages' é obrigatório.",
    noValidMessages: "Nenhuma mensagem válida fornecida.",
    serviceUnavailable: "O serviço de IA está temporariamente indisponível (chave não configurada).",
    consentCheckUnavailable: "Não foi possível validar o consentimento de IA neste momento. Tenta novamente.",
    consentRequired: "Autoriza o envio dos teus dados ao AB Coach para continuar.",
    suspended: "A tua conta encontra-se suspensa e não pode utilizar o AB Coach.",
    rateLimited: "Atingiste o limite de pedidos. O AB Coach permite até 20 interações por hora.",
    quotaUnavailable: "O AB Coach está indisponível por instantes. Tenta de novo daqui a pouco.",
    timeout: "O AB Coach demorou demasiado a responder. Tenta de novo; esta mensagem não conta para o teu limite.",
    providerBusy: "O AB Coach está com elevada procura neste momento. Aguarda alguns segundos e tenta novamente.",
    providerError: "Não foi possível ligar ao motor de IA neste momento. Tenta novamente daqui a instantes.",
    emptyReply: "Desculpa, não consegui estruturar uma resposta neste momento. Podes reformular a tua dúvida?",
    badFormat: "Recebi a resposta, mas o formato veio inconsistente. Tenta novamente.",
    validationFailed: "Não foi possível validar o treino com precisão biomecânica. Tenta novamente; esta mensagem não conta para o teu limite.",
    unexpected: "Ocorreu um erro inesperado ao processar o teu pedido.",
    engineNote: "Ajustes do motor AB Fitness: {list}.",
    extraWorkoutsLimit: "Já geraste os {limit} treinos extra deste mês no plano gratuito. O teu plano semanal continua disponível; com PRO geras treinos sempre que precisares.",
    quotaNarrative: "A análise por IA depois do treino faz parte do PRO.",
    quotaProDaily: "Chegaste ao limite diário de {limit} conversas com o AB Coach. Volta amanhã.",
    quotaFreeWeekly: "Já usaste as {limit} conversas desta semana no plano gratuito. Com PRO falas com o AB Coach todos os dias."
  },
  "pt-BR": {
    payloadTooLarge: "Pedido grande demais.",
    invalidRequest: "Formato de requisição inválido. 'messages' é obrigatório.",
    noValidMessages: "Nenhuma mensagem válida enviada.",
    serviceUnavailable: "O serviço de IA está temporariamente indisponível (chave não configurada).",
    consentCheckUnavailable: "Não foi possível validar o consentimento de IA agora. Tente novamente.",
    consentRequired: "Autorize o envio dos seus dados ao AB Coach para continuar.",
    suspended: "Sua conta está suspensa e não pode usar o AB Coach.",
    rateLimited: "Você atingiu o limite de pedidos. O AB Coach permite até 20 interações por hora.",
    quotaUnavailable: "O AB Coach está indisponível no momento. Tente de novo daqui a pouco.",
    timeout: "O AB Coach demorou demais para responder. Tente de novo; esta mensagem não conta para o seu limite.",
    providerBusy: "O AB Coach está com muita procura agora. Aguarde alguns segundos e tente novamente.",
    providerError: "Não foi possível conectar ao motor de IA no momento. Tente novamente em instantes.",
    emptyReply: "Desculpe, não consegui estruturar uma resposta agora. Pode reformular sua dúvida?",
    badFormat: "Recebi a resposta, mas o formato veio inconsistente. Tente novamente.",
    validationFailed: "Não foi possível validar o treino com precisão biomecânica. Tente novamente; esta mensagem não conta para o seu limite.",
    unexpected: "Ocorreu um erro inesperado ao processar sua solicitação.",
    engineNote: "Ajustes do motor AB Fitness: {list}.",
    extraWorkoutsLimit: "Você já gerou os {limit} treinos extras deste mês no plano gratuito. Seu plano semanal continua disponível; com o PRO você gera treinos sempre que precisar.",
    quotaNarrative: "A análise por IA depois do treino faz parte do PRO.",
    quotaProDaily: "Você chegou ao limite diário de {limit} conversas com o AB Coach. Volte amanhã.",
    quotaFreeWeekly: "Você já usou as {limit} conversas desta semana no plano gratuito. Com o PRO você fala com o AB Coach todos os dias."
  },
  en: {
    payloadTooLarge: "Request too large.",
    invalidRequest: "Invalid request format. 'messages' is required.",
    noValidMessages: "No valid message provided.",
    serviceUnavailable: "The AI service is temporarily unavailable (key not configured).",
    consentCheckUnavailable: "We couldn't check your AI consent right now. Please try again.",
    consentRequired: "Allow your data to be sent to AB Coach to continue.",
    suspended: "Your account is suspended and can't use AB Coach.",
    rateLimited: "You've hit the request limit. AB Coach allows up to 20 interactions per hour.",
    quotaUnavailable: "AB Coach is unavailable for a moment. Try again shortly.",
    timeout: "AB Coach took too long to reply. Try again; this message doesn't count toward your limit.",
    providerBusy: "AB Coach is very busy right now. Wait a few seconds and try again.",
    providerError: "Couldn't reach the AI engine right now. Try again in a moment.",
    emptyReply: "Sorry, I couldn't put together a reply right now. Could you rephrase your question?",
    badFormat: "I got a reply, but its format was inconsistent. Please try again.",
    validationFailed: "Couldn't validate the workout with biomechanical precision. Try again; this message doesn't count toward your limit.",
    unexpected: "Something unexpected went wrong while processing your request.",
    engineNote: "AB Fitness engine adjustments: {list}.",
    extraWorkoutsLimit: "You've already generated this month's {limit} extra workouts on the free plan. Your weekly plan is still available; with PRO you can generate workouts whenever you need.",
    quotaNarrative: "AI analysis after your workout is part of PRO.",
    quotaProDaily: "You've reached the daily limit of {limit} chats with AB Coach. Come back tomorrow.",
    quotaFreeWeekly: "You've used this week's {limit} chats on the free plan. With PRO you can talk to AB Coach every day."
  }
};

export function msg(locale: CoachLocale, key: MessageKey, vars: Record<string, string | number> = {}): string {
  const template = MESSAGES[locale]?.[key] ?? MESSAGES["pt-PT"][key];
  return template.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? String(vars[name]) : `{${name}}`));
}
