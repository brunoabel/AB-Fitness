import { BRAND, STUDIO, CONTACT_EMAIL, LAST_UPDATED } from '../config.js';

export default {
  slug: 'aviso-medico',
  title: 'Medical and Artificial Intelligence Notice',
  description: `AB Coach, the Muscle Recovery Map and the injury prevention plans in ${BRAND} are for information and sport. They are not diagnosis, treatment, or medical or physiotherapy advice.`,
  updated: LAST_UPDATED,
  intro: `${BRAND} helps you train, but it is not a health service. Read this notice before following any plan, stretch or suggestion in the app. If you have any doubt about your health, talk to a qualified professional first.`,
  sections: [
    {
      id: 'natureza',
      title: '1. For information and sport only',
      blocks: [
        'All content in the Service, including training plans, suggested weights, exercise videos and guides, **AB Coach**, the **Muscle Recovery Map** and the **mobility and injury prevention** plans, is provided solely for **information and sport**.',
        'It is not a medical or physiotherapy diagnosis, prescription, treatment or rehabilitation, nor clinical, nutritional or psychological advice, and it does not create any relationship between the User and a health professional.',
        `${STUDIO} is not a healthcare provider and its content does not replace an assessment by a doctor, physiotherapist, nutritionist or exercise professional.`
      ]
    },
    {
      id: 'antes-de-comecar',
      title: '2. Before you start training',
      blocks: [
        'See a doctor before starting or changing an exercise programme if you:',
        {
          ul: [
            'have or have had cardiovascular, respiratory or metabolic disease (such as diabetes) or high blood pressure;',
            'have injuries or persistent joint or muscle pain, or have had recent surgery;',
            'are pregnant or postpartum, or have a condition that affects exercise;',
            'are under 18, or over 40 with a sedentary lifestyle;',
            'take medication that affects your heart rate, balance or perception of effort;',
            'have ever felt chest pain, dizziness or shortness of breath on exertion.'
          ]
        },
        'Between the ages of 14 and 17, training should be supervised by a responsible adult.'
      ]
    },
    {
      id: 'sinais-de-alerta',
      title: '3. Stop and get help',
      blocks: [
        'Stop exercising immediately if you feel sharp pain, chest pain, pressure or tightness in the chest, unusual shortness of breath, dizziness, nausea, blurred vision, palpitations, numbness or tingling, or a "pop" in a joint. Persistent pain, swelling or loss of strength should be assessed by a professional.',
        {
          note: 'In an emergency, call **112** (Portugal) or **192 SAMU** (Brazil). Elsewhere, call your local emergency number. In Portugal, for non-urgent health advice, call **SNS 24: 808 24 24 24**.'
        }
      ]
    },
    {
      id: 'ab-coach',
      title: '4. AB Coach and artificial intelligence',
      blocks: [
        'AB Coach is an artificial intelligence system and its replies are generated automatically. When you use it, you are talking to a machine.',
        {
          ul: [
            '**It can be wrong.** Replies may contain information that is incorrect, incomplete, out of date or unsuitable for you, even when they sound convincing.',
            '**It does not know your real state of health.** It only takes into account what you have logged in the app, and it cannot examine or assess your body.',
            '**It does not diagnose.** If you describe pain or symptoms, AB Coach may suggest caution or rest, but it does not identify the cause or recommend treatment.',
            '**It does not replace a trainer who is with you,** who can correct your movement in real time.',
            'Decisions you make based on its replies are your responsibility. Check important information with a professional.'
          ]
        },
        'Messages are processed by an external AI provider, as described in the [Privacy Policy](/privacidade). Do not share data you do not want to disclose.'
      ]
    },
    {
      id: 'mapa-recuperacao',
      title: '5. Muscle Recovery Map',
      blocks: [
        'The Muscle Recovery Map **estimates** the fatigue of each muscle group from the volume of sets you logged in the last 72 hours, using a simplified mathematical decay model. It is a reference for planning your training, not a physiological measurement.',
        {
          ul: [
            'It does not measure injuries, inflammation or muscle damage, and it does not detect disease;',
            'it does not consider sleep, nutrition, stress, age, medication, training outside the app or individual differences in recovery;',
            'a muscle marked as "fresh" may still be injured or sore, and one marked as "fatigued" may be fit to train;',
            'how your body feels takes priority over the map. If you feel pain, rest, whatever the colour.'
          ]
        }
      ]
    },
    {
      id: 'prevencao',
      title: '6. Injury prevention, stretching and mobility',
      blocks: [
        'The injury prevention, stretching and mobility plans bring together exercises commonly used in sport. They **do not treat or rehabilitate injuries** and do not guarantee that you will not get injured. In particular:',
        {
          ul: [
            'do the exercises within a comfortable range, without sharp pain;',
            'discomfort when stretching is normal, but pain, tingling or loss of strength is not;',
            'do not stretch an injured or inflamed area intensely;',
            'reduce the load and see a professional if discomfort lasts more than a few days.'
          ]
        },
        'If you have a diagnosed injury, follow the guidance of your doctor or physiotherapist, which takes priority over any plan in the app.'
      ]
    },
    {
      id: 'corrida',
      title: '7. Running and outdoor activity',
      blocks: [
        'When running with the app, pay attention to traffic, the ground and the weather, and use the app safely (ideally with the screen locked). Distances, paces, calories and elevation depend on GPS accuracy and are **estimates**. Follow traffic rules and choose safe, well-lit places.'
      ]
    },
    {
      id: 'tecnica',
      title: '8. Technique, load and gym safety',
      blocks: [
        'Videos and technique tips do not replace supervision. Start with weights you can control, always use suitable equipment in good condition, ask for help or a spotter on risky exercises (for example, heavy bench presses or squats) and respect your limit. Suggested weights and reps are starting points, not mandatory targets.'
      ]
    },
    {
      id: 'responsabilidade',
      title: '9. Limitation of liability',
      blocks: [
        `By using ${BRAND}, the User acknowledges that physical exercise involves risks and that they decide, at their own risk, whether to follow the information and suggestions in the app. To the maximum extent permitted by law, ${STUDIO} is not liable for injuries or damage resulting from that use.`,
        'This limitation does not exclude liability that cannot be excluded by law, namely for wilful misconduct or gross negligence, or the mandatory rights of consumers. It applies together with the [Terms and Conditions](/termos).'
      ]
    },
    {
      id: 'contacto',
      title: '10. Questions and content errors',
      blocks: [
        `If you find a suggestion, exercise or reply that seems incorrect or dangerous, tell us at [${CONTACT_EMAIL}](mailto:${CONTACT_EMAIL}). We will review and correct the content.`
      ]
    }
  ]
};
