import { BRAND, CONTACT_EMAIL, LAST_UPDATED } from './config.js';

export default {
  slug: 'suporte',
  title: 'Suporte e Contacto',
  description: `Centro de ajuda e contacto oficial do ${BRAND} para suporte técnico, conta, subscrições, segurança no Clube e proteção de dados.`,
  updated: LAST_UPDATED,
  intro: `Precisas de ajuda com o ${BRAND}, com a tua conta ou com uma subscrição? Usa os canais abaixo para falar diretamente com a nossa equipa.`,
  sections: [
    {
      id: 'contacto',
      title: '1. Contacto direto',
      blocks: [
        `Para apoio técnico, dúvidas sobre treinos, pedidos de privacidade ou moderação de conteúdos, escreve para **${CONTACT_EMAIL}**.`,
        'Respondemos em português (Portugal) e inglês, habitualmente num prazo de 24 a 48 horas úteis. Para acelerar o atendimento, indica o endereço de e-mail da tua conta, o modelo do dispositivo e uma descrição breve do problema.'
      ]
    },
    {
      id: 'conta',
      title: '2. Gestão e eliminação de conta',
      blocks: [
        'Podes atualizar os teus dados de perfil, alterar o consentimento de partilha do Apple Health com o AB Coach ou desligar wearables diretamente no ecrã **Perfil**.',
        'Para eliminar definitivamente a tua conta e os dados associados (treinos, corridas, histórico de biomarcadores e publicações no Clube), acede dentro da app a **Perfil -> Definições da conta -> Eliminar conta**. Se perderes o acesso ao dispositivo, podes pedir a eliminação por e-mail através do endereço de contacto acima.'
      ]
    },
    {
      id: 'subscricoes',
      title: '3. Subscrições e cancelamentos',
      blocks: [
        {
          ul: [
            '**Subscrições na App Store (iOS):** geridas e canceladas nas **Definições do iPhone -> o teu nome -> Subscrições**. Os pedidos de reembolso seguem o processo oficial da Apple em reportaproblem.apple.com.',
            '**Subscrições na Web (Stripe):** geridas e canceladas diretamente no botão **Gerir subscrição** dentro do teu Perfil na versão web.'
          ]
        },
        'Atenção: apagar a conta na aplicação não cancela automaticamente uma subscrição ativa na App Store; cancela primeiro nas Definições da tua conta Apple.'
      ]
    },
    {
      id: 'seguranca-clube',
      title: '4. Segurança no Clube e denúncias',
      blocks: [
        'O Clube segue uma política de **tolerância zero** para assédio, discurso de ódio ou conteúdo abusivo. Podes denunciar qualquer publicação ou utilizador e bloquear qualquer pessoa diretamente no menu de opções (...) do feed ou do perfil.',
        'Os bloqueios produzem efeito imediato no teu feed e pedidos de amizade. As denúncias são revistas pela equipa de moderação em menos de 24 horas.'
      ]
    },
    {
      id: 'saude-documentos',
      title: '5. Saúde e documentação legal',
      blocks: [
        'O AB Fitness é uma ferramenta desportiva e informativa e não substitui acompanhamento médico. Consulta os documentos completos sempre que precisares:',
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
