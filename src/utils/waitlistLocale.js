/**
 * Variante de português da página da lista de acesso antecipado (Brasil e Portugal).
 * Ordem: utm_term do link rastreado (br | pt) > primeiro idioma "pt" do aparelho > PT-PT (padrão).
 */
export function detectWaitlistLocale({ attribution = null, languages = [] } = {}) {
  const term = String(attribution?.utm_term || '').toLowerCase();
  if (term === 'br') return 'pt-BR';
  if (term === 'pt') return 'pt-PT';
  const firstPt = (languages || []).map((l) => String(l || '').toLowerCase()).find((l) => l === 'pt' || l.startsWith('pt-'));
  if (firstPt === 'pt-br') return 'pt-BR';
  return 'pt-PT';
}

const PT_PT = {
  heroText:
    'Estamos em fase final de lançamento fechado. O acesso imediato à plataforma está temporariamente restrito enquanto preparamos os servidores.',
  restrictedTitle: 'Acesso Restrito ao Lançamento',
  restrictedBefore: 'A tua conta (',
  restrictedAfter: ') não possui permissões de Administrador nesta fase de testes fechados.',
  signOut: 'Terminar Sessão',
  successTitle: 'Vaga Reservada com Sucesso',
  pendingTitle: 'Pedido registado, a confirmar ligação',
  successText: 'Adicionámos o teu e-mail à lista de acesso antecipado. Os convites saem por ordem da fila.',
  pendingText:
    'Guardámos os teus dados neste dispositivo. Mantém a página aberta ou volta quando tiveres ligação estável para confirmar o envio automático para a equipa.',
  referralText: 'Cada amigo que se inscrever pelo teu link sobe-te na fila.',
  referralCount: (n) => ` Já entraram ${n} pelo teu link.`,
  shareButton: 'Partilhar o meu link',
  shareText: 'Entra na lista de acesso antecipado do AB Fitness.',
  pendingBadge: 'Guardado no dispositivo · será sincronizado automaticamente assim que houver rede',
  formSubtitle: 'Entra na lista prioritária para receber convite de membro fundador.',
  nameLabel: 'O teu nome (opcional)',
  emailPlaceholder: 'o-teu-email@exemplo.com',
  goalLabel: 'Principal foco desportivo',
  goalHybrid: 'Atleta Híbrido & Desportos',
  submitting: 'A registar...',
  founderLink: 'És membro fundador ou admin? Entrar aqui',
  invalidEmail: 'Por favor, indica um e-mail válido.',
  genericError: 'Não foi possível registar o e-mail no momento. Tenta novamente.'
};

const PT_BR = {
  heroText:
    'Estamos na fase final do lançamento fechado. O acesso imediato à plataforma está temporariamente restrito enquanto preparamos os servidores.',
  restrictedTitle: 'Acesso Restrito ao Lançamento',
  restrictedBefore: 'Sua conta (',
  restrictedAfter: ') não tem permissão de administrador nesta fase de testes fechados.',
  signOut: 'Sair da conta',
  successTitle: 'Vaga Reservada com Sucesso',
  pendingTitle: 'Pedido registrado, confirmando conexão',
  successText: 'Adicionamos seu e-mail à lista de acesso antecipado. Os convites saem por ordem da fila.',
  pendingText:
    'Salvamos seus dados neste aparelho. Mantenha a página aberta ou volte quando tiver uma conexão estável para confirmar o envio automático para a equipe.',
  referralText: 'Cada amigo que se inscrever pelo seu link faz você subir na fila.',
  referralCount: (n) => ` ${n} ${n === 1 ? 'pessoa já entrou' : 'pessoas já entraram'} pelo seu link.`,
  shareButton: 'Compartilhar meu link',
  shareText: 'Entre na lista de acesso antecipado do AB Fitness.',
  pendingBadge: 'Salvo no aparelho · será sincronizado automaticamente assim que houver internet',
  formSubtitle: 'Entre na lista prioritária para receber o convite de membro fundador.',
  nameLabel: 'Seu nome (opcional)',
  emailPlaceholder: 'seu-email@exemplo.com',
  goalLabel: 'Principal foco esportivo',
  goalHybrid: 'Atleta Híbrido & Esportes',
  submitting: 'Registrando...',
  founderLink: 'É membro fundador ou admin? Entre aqui',
  invalidEmail: 'Por favor, informe um e-mail válido.',
  genericError: 'Não foi possível registrar o e-mail agora. Tente novamente.'
};

export function waitlistCopy(locale) {
  return locale === 'pt-BR' ? PT_BR : PT_PT;
}
