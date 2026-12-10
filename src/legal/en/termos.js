import { BRAND, STUDIO, OWNER, CONTACT_EMAIL, LEGAL_ID, LEGAL_ADDRESS, LAST_UPDATED } from '../config.js';

const E = CONTACT_EMAIL;

export default {
  slug: 'termos',
  title: 'Terms and Conditions of Use',
  description: `Rules for using ${BRAND}: account, intellectual property, conduct when sharing with friends, cancellation and governing law.`,
  updated: LAST_UPDATED,
  intro: `These Terms govern the use of ${BRAND}, an installable web application (PWA) for logging training, running and recovery, developed by ${STUDIO}. By creating an account or using the app, the User accepts them. If you do not agree, you can continue in guest mode, without an account, or stop using the service.`,
  sections: [
    {
      id: 'quem-somos',
      title: '1. Who we are',
      blocks: [
        `${BRAND} is a service of **${STUDIO}**, a brand of **${OWNER}**, with tax address at ${LEGAL_ADDRESS}${LEGAL_ID ? `, tax identification number ${LEGAL_ID}` : ''}.`,
        `Contact for any matter related to these Terms: [${E}](mailto:${E}).`,
        'For the purposes of these Terms, "User" is the person who uses the app, with or without an account, and "Service" is the app, the website, the content and the associated features.'
      ]
    },
    {
      id: 'servico',
      title: '2. What the Service offers',
      blocks: [
        'Among other features, the Service lets you:',
        {
          ul: [
            'create and follow training plans, log sets, weights and reps, and track your progress;',
            'browse the exercise library, technique videos and exercise guides;',
            'record runs with GPS route, pace and distance (AB Running Club);',
            'view the Muscle Recovery Map and mobility and injury prevention plans;',
            'chat with AB Coach, an artificial intelligence assistant;',
            'create an athlete profile, add friends, share activity and compare results.'
          ]
        },
        'The Service is a training support tool. **It does not provide healthcare, does not make diagnoses and does not replace qualified doctors, physiotherapists or trainers.** Read the [Medical and AI Notice](/aviso-medico), which is an integral part of these Terms.',
        'We may add, change or remove features. When a change significantly harms the User\'s use of the Service, we give reasonable advance notice.'
      ]
    },
    {
      id: 'conta',
      title: '3. Account, age and guest mode',
      blocks: [
        'To use the Service with cloud sync and social features, you need to create an account with an email and password, with Google or, in the iOS app, with Apple.',
        {
          ul: [
            '**Minimum age:** 16. Between 14 and 15, only with the authorisation of the holder of parental responsibility, who must supervise the use. Accounts are not allowed for anyone under 14.',
            '**Accurate data:** the User agrees to provide correct information and keep it up to date, especially the information used to calculate weights and recommendations.',
            '**Security:** the password is personal. The User is responsible for the activity on their account and must tell us immediately if they suspect unauthorised access.',
            '**One person, one account:** sharing an account, creating fake accounts or impersonating another person is not allowed.'
          ]
        },
        '**Guest mode** lets you use much of the Service without an account. In that mode, data is stored only on the device and is lost if browser data is cleared or the app is uninstalled.'
      ]
    },
    {
      id: 'uso-aceitavel',
      title: '4. Acceptable use and conduct with friends',
      blocks: [
        'The User agrees to use the Service lawfully and respectfully. In particular, it is forbidden to:',
        {
          ul: [
            'harass, threaten, discriminate against or expose other users, including through the username, bio or profile photo;',
            'post photos of third parties, or content that is unlawful, offensive, sexually explicit or that infringes copyright or image rights;',
            'send mass friend requests, collect other athletes\' data or use athlete search for purposes other than training together;',
            'enter false data to gain an advantage in comparisons, records or rankings;',
            'try to access other users\' accounts or data, bypass security measures, reverse engineer, extract data in bulk (scraping) or overload the Service;',
            'use AB Coach to obtain unlawful content or to try to manipulate its behaviour (for example, prompt injection).'
          ]
        },
        'The information the User chooses to show friends (statistics, training streak, weights, history) is controlled in the profile\'s privacy settings and can be changed at any time.',
        'There is zero tolerance for offensive, abusive, discriminatory or unlawful content and for abusive users. Any user can report posts, profiles or messages and block other users directly in the app, without leaving the screen.',
        `All reports are reviewed in less than 24 hours and we may remove content and suspend or close offending accounts immediately. As an additional channel, you can also contact [${E}](mailto:${E}).`
      ]
    },
    {
      id: 'propriedade-intelectual',
      title: '5. Intellectual property',
      blocks: [
        `The source code, the design and interface, the ${BRAND} name and logo, the AB Coach avatar and character, the texts, the plans and other original content of the Service belong to ${STUDIO} or its licensors. Licensed third-party content (for example, certain exercise videos or images) remains the property of its owners and is used under the corresponding licence.`,
        '**Exercise animations.** The exercise demonstration animations come from the [Open Exercises Dataset](https://github.com/laurentwu/open-exercises-dataset), by Laurent Wu, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They were converted from GIF/WebP to MP4 video and a cover image was extracted from each; the content of the animations was not changed. The author does not sponsor or endorse the Service.',
        '**Anatomical model.** The human body drawing in the recovery map and strength progress was adapted from [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter), by ELABBASSI Hicham, licensed under the [MIT licence](https://opensource.org/licenses/MIT). The colours, the grouping by muscle region and the interaction are by AB Fitness.',
        'The User receives a personal, limited, revocable, non-exclusive and non-transferable licence to use the Service for their own training. They may not copy, sell, redistribute, bulk download or reuse videos, images, code or the AB Coach avatar outside normal use of the app, or use the brand without written permission. This restriction does not apply to third-party content published under an open licence, such as the animations mentioned above, which may be used under the terms of that licence.',
        '**User content.** The User keeps ownership of the content they create (photo, bio, notes and training logs). They grant ' + STUDIO + ' a non-exclusive, free licence, limited to the time they keep the account, solely to host, display and process that content in the Service, on the terms the User sets in the privacy settings. The User warrants that they have the right to publish it.',
        'If you believe that content infringes your copyright or other rights, tell us which content and which right you are invoking, and we will remove it promptly if the complaint is justified.'
      ]
    },
    {
      id: 'ia',
      title: '6. AB Coach and artificial intelligence',
      blocks: [
        'AB Coach is an artificial intelligence system. Replies are generated automatically and may contain errors, omissions or suggestions unsuited to the User\'s specific situation. Anyone chatting with AB Coach is interacting with a machine, not a person.',
        'Suggestions from AB Coach, the Muscle Recovery Map and the injury prevention plans are for **information and sport**. The User decides, at their own risk, whether to apply them, and must adapt them to their abilities and physical condition. Details are in the [Medical and AI Notice](/aviso-medico).'
      ]
    },
    {
      id: 'precos',
      title: '7. Price, subscriptions and cancellation',
      blocks: [
        `${BRAND} has a **free version** and an **optional PRO subscription**, monthly or annual, that unlocks additional features. There is also an optional paid plan for coaches (Personal Trainer), which includes PRO.`,
        '**Price and renewal.** Before any charge, the User sees the total price including taxes, the billing period, the length of the free trial, if there is one, and how to cancel. Nothing is charged without the User\'s express confirmation. The subscription renews automatically for equal periods until it is cancelled. If there is a free trial, the subscription becomes paid when the trial ends, unless it is cancelled before then.',
        '**Cancelling the subscription.** Subscriptions made in the iOS app are charged by Apple and cancelled in the Apple account settings, at least 24 hours before the end of the period. Subscriptions made on the website are charged through Stripe and cancelled under Manage subscription, in the Profile. The steps are on the [Support](/suporte) page.',
        '**Right of withdrawal.** Depending on the User\'s residence, the 14-day right of withdrawal under Decree-Law no. 24/2014 (Portugal) and the 7-day right of withdrawal under article 49 of the Consumer Protection Code (Brazil) apply, with the exceptions allowed by law.',
        '**Cancelling the account.** The User can delete the account and all associated data at any time, free of charge and without giving a reason, in Profile, Settings, Delete account. Deletion is immediate and irreversible. Deleting the account immediately cancels a subscription made on the website, but **does not cancel an App Store subscription**, which must be cancelled in the Apple account. The User may also stop using the Service at any time.'
      ]
    },
    {
      id: 'privacidade',
      title: '8. Privacy and personal data',
      blocks: [
        'The processing of personal data, including health data, is described in the [Privacy and Cookie Policy](/privacidade). Health data is only processed with the User\'s explicit consent, which can be withdrawn at any time.'
      ]
    },
    {
      id: 'disponibilidade',
      title: '9. Availability of the Service',
      blocks: [
        'We aim to keep the Service available and secure, but we do not guarantee uninterrupted or error-free operation. There may be interruptions for maintenance or due to failures of external providers, the network or the device. Some features depend on browser permissions (for example, location for runs) and on an adequate GPS signal, whose accuracy we do not control.',
        'We recommend that the User keeps a copy of any records they consider important, particularly before deleting the account.'
      ]
    },
    {
      id: 'responsabilidade',
      title: '10. Limitation of liability',
      blocks: [
        'Physical exercise involves inherent risks. To the maximum extent permitted by law, ' + STUDIO + ' is not liable for injuries, health problems or damage resulting from exercising, from applying the Service\'s suggestions or from decisions based on them, nor for indirect losses, loss of profit or loss of data not caused by our wilful misconduct or gross negligence.',
        'Nothing in these Terms excludes or limits liability that cannot be excluded by law, namely for wilful misconduct or gross negligence, or for harm to life, physical integrity or health caused by our fault, or the mandatory consumer rights under Portuguese law, European Union law or, for users in Brazil, the Consumer Protection Code.'
      ]
    },
    {
      id: 'suspensao',
      title: '11. Suspension and termination',
      blocks: [
        'We may suspend or close an account in the event of a serious or repeated breach of these Terms, fraudulent use or a risk to the security of the Service or other users. We notify the User, stating the reason, unless prevented by law or security, and give an opportunity to respond whenever possible.',
        'If the account is closed, the User can request a copy of their personal data, under the Privacy Policy. We may also delete accounts inactive for more than 24 months, with prior notice by email.'
      ]
    },
    {
      id: 'alteracoes',
      title: '12. Changes to the Terms',
      blocks: [
        'We may update these Terms to reflect changes in the Service or the law. Significant changes are communicated at least 15 days in advance, in the app or by email. If the User does not agree, they can delete the account before the changes take effect. Continued use after that date implies acceptance. The date of the last update is at the top of this page.'
      ]
    },
    {
      id: 'lei-foro',
      title: '13. Governing law, disputes and jurisdiction',
      blocks: [
        'These Terms are governed by Portuguese law. The courts of the district of Porto have jurisdiction over any dispute, **without prejudice to consumers\' rights** to use the courts of their place of residence and to benefit from the mandatory rules of their country, including, in Brazil, the Consumer Protection Code.',
        'Under article 18 of Law no. 144/2015, we inform you that in a consumer dispute the consumer can turn to an Alternative Dispute Resolution (ADR) entity: **CICAP – Centro de Informação de Consumo e Arbitragem do Porto**, at Rua Damião de Góis, 31, Loja 6, 4050-225 Porto ([www.cicap.pt](https://www.cicap.pt)), or consult the national list on the Consumer Portal ([www.consumidor.gov.pt](https://www.consumidor.gov.pt)).',
        'Consumers can also use the official [Electronic Complaints Book](https://www.livroreclamacoes.pt) platform. Complaints about privacy and data protection can be submitted to the [CNPD](https://www.cnpd.pt) (Portugal) or the [ANPD](https://www.gov.br/anpd) (Brazil).'
      ]
    },
    {
      id: 'disposicoes-finais',
      title: '14. Final provisions',
      blocks: [
        'If any clause of these Terms is found invalid, the rest remain in force. Tolerance in applying a clause does not imply waiving the right to enforce it. These Terms, the Privacy Policy and the Medical and AI Notice form the entire agreement between the User and ' + STUDIO + ' regarding the Service.'
      ]
    }
  ]
};
