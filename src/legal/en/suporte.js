import { BRAND, CONTACT_EMAIL, LAST_UPDATED } from '../config.js';

export default {
  slug: 'suporte',
  title: 'Support and Contact',
  description: `Official ${BRAND} help and contact page for technical support, accounts, subscriptions, Club safety and data protection.`,
  updated: LAST_UPDATED,
  intro: `Need help with ${BRAND}, your account or a subscription? Use the channels below to talk directly to our team.`,
  sections: [
    {
      id: 'contacto',
      title: '1. Direct contact',
      blocks: [
        `For technical support, training questions, privacy requests or content moderation, write to **${CONTACT_EMAIL}**.`,
        'We reply in Portuguese (Portugal) and English, usually within 24 to 48 working hours. To speed things up, include your account email address, your device model and a short description of the problem.'
      ]
    },
    {
      id: 'conta',
      title: '2. Managing and deleting your account',
      blocks: [
        'You can update your profile details, change your consent to share Apple Health data with AB Coach or disconnect wearables directly on the **Profile** screen.',
        'To permanently delete your account and its data (workouts, runs, biomarker history and Club posts), go in the app to **Profile -> Account settings -> Delete account**. If you lose access to your device, you can request deletion by email at the contact address above.'
      ]
    },
    {
      id: 'subscricoes',
      title: '3. Subscriptions and cancellations',
      blocks: [
        {
          ul: [
            '**App Store subscriptions (iOS):** managed and cancelled in **iPhone Settings -> your name -> Subscriptions**. Refund requests follow Apple\'s official process at reportaproblem.apple.com.',
            '**Web subscriptions (Stripe):** managed and cancelled with the **Manage subscription** button in your Profile on the web version.'
          ]
        },
        'Please note: deleting your account in the app does not automatically cancel an active App Store subscription. Cancel it first in your Apple account Settings.'
      ]
    },
    {
      id: 'seguranca-clube',
      title: '4. Club safety and reports',
      blocks: [
        'The Club has a **zero tolerance** policy for harassment, hate speech and abusive content. You can report any post or user and block anyone directly from the options menu (...) in the feed or on the profile.',
        'Blocks take effect immediately in your feed and friend requests. Reports are reviewed by the moderation team in less than 24 hours.'
      ]
    },
    {
      id: 'saude-documentos',
      title: '5. Health and legal documents',
      blocks: [
        'AB Fitness is a sports and information tool and does not replace medical care. Read the full documents whenever you need them:',
        {
          ul: [
            '[Terms and Conditions](/termos)',
            '[Privacy and Cookie Policy](/privacidade)',
            '[Medical and Artificial Intelligence Notice](/aviso-medico)'
          ]
        }
      ]
    }
  ]
};
