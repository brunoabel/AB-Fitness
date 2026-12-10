import { BRAND, CONTACT_EMAIL, LAST_UPDATED } from '../config.js';

export default {
  slug: 'suporte',
  title: 'Suporte e Contato',
  description: `Centro de ajuda e contato oficial do ${BRAND} para suporte técnico, conta, assinaturas, segurança no Clube e proteção de dados.`,
  updated: LAST_UPDATED,
  intro: `Precisa de ajuda com o ${BRAND}, com sua conta ou com uma assinatura? Use os canais abaixo para falar diretamente com nossa equipe.`,
  sections: [
    {
      id: 'contacto',
      title: '1. Contato direto',
      blocks: [
        `Para suporte técnico, dúvidas sobre treinos, pedidos de privacidade ou moderação de conteúdos, escreva para **${CONTACT_EMAIL}**.`,
        'Respondemos em português e inglês, normalmente em um prazo de 24 a 48 horas úteis. Para acelerar o atendimento, informe o endereço de e-mail da sua conta, o modelo do dispositivo e uma descrição breve do problema.'
      ]
    },
    {
      id: 'conta',
      title: '2. Gerenciamento e exclusão de conta',
      blocks: [
        'Você pode atualizar seus dados de perfil, alterar o consentimento de compartilhamento do Apple Health com o AB Coach ou desconectar wearables diretamente na tela **Perfil**.',
        'Para excluir definitivamente sua conta e os dados associados (treinos, corridas, histórico de biomarcadores e publicações no Clube), acesse dentro do app a **Perfil -> Configurações da conta -> Excluir conta**. Se você perder o acesso ao dispositivo, você pode pedir a exclusão por e-mail através do endereço de contato acima.'
      ]
    },
    {
      id: 'subscricoes',
      title: '3. Assinaturas e cancelamentos',
      blocks: [
        {
          ul: [
            '**Assinaturas na App Store (iOS):** gerenciadas e canceladas nos **Ajustes do iPhone -> seu nome -> Assinaturas**. Os pedidos de reembolso seguem o processo oficial da Apple em reportaproblem.apple.com.',
            '**Assinaturas na Web (Stripe):** gerenciadas e canceladas diretamente no botão **Gerenciar assinatura** dentro do seu Perfil na versão web.'
          ]
        },
        'Atenção: apagar a conta na aplicação não cancela automaticamente uma assinatura ativa na App Store; cancele primeiro nos Ajustes da sua conta Apple.'
      ]
    },
    {
      id: 'seguranca-clube',
      title: '4. Segurança no Clube e denúncias',
      blocks: [
        'O Clube segue uma política de **tolerância zero** para assédio, discurso de ódio ou conteúdo abusivo. Você pode denunciar qualquer publicação ou usuário e bloquear qualquer pessoa diretamente no menu de opções (...) do feed ou do perfil.',
        'Os bloqueios produzem efeito imediato no seu feed e pedidos de amizade. As denúncias são revistas pela equipe de moderação em menos de 24 horas.'
      ]
    },
    {
      id: 'saude-documentos',
      title: '5. Saúde e documentação legal',
      blocks: [
        'O AB Fitness é uma ferramenta esportiva e informativa e não substitui acompanhamento médico. Consulte os documentos completos sempre que precisar:',
        {
          ul: [
            '[Termos e Condições](/termos)',
            '[Política de Privacidade e Cookies](/privacidade)',
            '[Aviso Médico e de Inteligência Artificial](/aviso-medico)'
          ]
        }
      ]
    }
  ]
};
