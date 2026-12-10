/**
 * Versões estáticas da página inicial para motores de busca e pré-visualizações: dist/en e dist/pt-br.
 * PT-PT é o index.html. Cada linha é [PT-PT, PT-BR, EN]; se um texto mudar no index.html sem mudar aqui, o build falha.
 */
export const HOME_LOCALES = [
  { locale: 'pt-BR', path: '/pt-br', og: 'pt_BR', column: 1 },
  { locale: 'en', path: '/en', og: 'en_US', column: 2 }
];

export const HOME_TEXTS = [
  ['AB Fitness: treino, corrida e recuperação muscular', 'AB Fitness: treino, corrida e recuperação muscular', 'AB Fitness: strength training, running and muscle recovery'],
  ['Registe treinos de musculação e corrida, acompanhe a sobrecarga progressiva e veja o mapa de recuperação muscular. Com AB Coach, assistente de IA, e planos de prevenção de lesões.', 'Registre treinos de musculação e corrida, acompanhe a sobrecarga progressiva e veja o mapa de recuperação muscular. Com AB Coach, assistente de IA, e planos de prevenção de lesões.', 'Log strength workouts and runs, track progressive overload and see your muscle recovery map. With AB Coach, an AI assistant, and injury prevention plans.'],
  ['app de treino, musculação, hipertrofia, sobrecarga progressiva, registo de treino, corrida GPS, mapa de recuperação muscular, prevenção de lesões, alongamentos, AB Fitness', 'app de treino, musculação, hipertrofia, sobrecarga progressiva, registro de treino, corrida GPS, mapa de recuperação muscular, prevenção de lesões, alongamentos, AB Fitness', 'workout app, strength training, hypertrophy, progressive overload, workout log, GPS running, muscle recovery map, injury prevention, stretching, AB Fitness'],
  ['Cargas, sobrecarga progressiva, corrida com GPS e mapa de recuperação muscular, com o AB Coach ao seu lado.', 'Cargas, sobrecarga progressiva, corrida com GPS e mapa de recuperação muscular, com o AB Coach ao seu lado.', 'Weights, progressive overload, GPS running and a muscle recovery map, with AB Coach by your side.'],
  ['AB Coach, o assistente do AB Fitness', 'AB Coach, o assistente do AB Fitness', 'AB Coach, the AB Fitness assistant'],
  // Dados estruturados
  ['Aplicação de treino de musculação, corrida e recuperação muscular: registo de cargas, sobrecarga progressiva, mapa de recuperação muscular, prevenção de lesões e AB Coach, assistente de IA.', 'Aplicativo de treino de musculação, corrida e recuperação muscular: registro de cargas, sobrecarga progressiva, mapa de recuperação muscular, prevenção de lesões e AB Coach, assistente de IA.', 'Strength training, running and muscle recovery app: weight logging, progressive overload, muscle recovery map, injury prevention and AB Coach, an AI assistant.'],
  ['Web, Android, iOS (PWA instalável)', 'Web, Android, iOS (PWA instalável)', 'Web, Android, iOS (installable PWA)'],
  ['Registo de treinos, cargas e repetições', 'Registro de treinos, cargas e repetições', 'Workout, weight and rep logging'],
  ['Sobrecarga progressiva e recordes pessoais', 'Sobrecarga progressiva e recordes pessoais', 'Progressive overload and personal records'],
  ['Alongamentos e prevenção de lesões', 'Alongamentos e prevenção de lesões', 'Stretching and injury prevention'],
  ['Corrida com percurso GPS', 'Corrida com percurso GPS', 'Running with GPS route'],
  ['AB Coach, assistente de inteligência artificial', 'AB Coach, assistente de inteligência artificial', 'AB Coach, an artificial intelligence assistant'],
  ['Amigos e comparação de resultados', 'Amigos e comparação de resultados', 'Friends and result comparison'],
  ['App de treino de musculação, corrida e recuperação muscular com o AB Coach, assistente de IA.', 'App de treino de musculação, corrida e recuperação muscular com o AB Coach, assistente de IA.', 'Strength training, running and muscle recovery app with AB Coach, an AI assistant.'],
  ['O que é o AB Fitness?', 'O que é o AB Fitness?', 'What is AB Fitness?'],
  ['O AB Fitness é uma aplicação web e PWA de treino de musculação e corrida focada em sobrecarga progressiva, mapa de recuperação muscular em tempo real e apoio biomecânico do AB Coach, o seu assistente de inteligência artificial.', 'O AB Fitness é um aplicativo web e PWA de treino de musculação e corrida focado em sobrecarga progressiva, mapa de recuperação muscular em tempo real e apoio biomecânico do AB Coach, o seu assistente de inteligência artificial.', 'AB Fitness is a web app and PWA for strength training and running, focused on progressive overload, a real-time muscle recovery map and biomechanics support from AB Coach, your artificial intelligence assistant.'],
  ['Como funciona o registo de sobrecarga progressiva no AB Fitness?', 'Como funciona o registro de sobrecarga progressiva no AB Fitness?', 'How does progressive overload tracking work in AB Fitness?'],
  ['A app permite registar séries, repetições, carga e RPE em apenas um toque, calculando automaticamente a estimativa de 1RM e o histórico de progressão por grupo muscular.', 'O app permite registrar séries, repetições, carga e RPE em apenas um toque, calculando automaticamente a estimativa de 1RM e o histórico de progressão por grupo muscular.', 'The app lets you log sets, reps, weight and RPE in a single tap, and automatically calculates your estimated 1RM and progression history by muscle group.'],
  ['O que é o Mapa de Recuperação Muscular?', 'O que é o Mapa de Recuperação Muscular?', 'What is the Muscle Recovery Map?'],
  ['É uma representação anatómica dinâmica que mostra o estado de fadiga e recuperação dos principais grupos musculares com base no volume e descanso dos últimos treinos, prevenindo o overtraining.', 'É uma representação anatômica dinâmica que mostra o estado de fadiga e recuperação dos principais grupos musculares com base no volume e descanso dos últimos treinos, prevenindo o overtraining.', 'It is a dynamic anatomical view that shows the fatigue and recovery of the main muscle groups based on the volume and rest of your latest workouts, helping prevent overtraining.'],
  ['O AB Fitness funciona offline no telemóvel?', 'O AB Fitness funciona offline no celular?', 'Does AB Fitness work offline on my phone?'],
  ['Sim. Como Progressive Web App (PWA), pode ser instalada diretamente no ecrã inicial de dispositivos iOS (iPhone) e Android, funcionando de forma 100% offline com sincronização automática quando a ligação à Internet for retomada.', 'Sim. Como Progressive Web App (PWA), pode ser instalado diretamente na tela inicial de dispositivos iOS (iPhone) e Android, funcionando de forma 100% offline com sincronização automática quando a conexão com a internet voltar.', 'Yes. As a Progressive Web App (PWA), it can be installed directly on the home screen of iOS (iPhone) and Android devices and works 100% offline, with automatic sync when the internet connection is back.'],
  ['O que faz o assistente inteligente AB Coach?', 'O que faz o assistente inteligente AB Coach?', 'What does the AB Coach smart assistant do?'],
  ['O AB Coach utiliza inteligência artificial com biomecânica verificada em mais de 340 exercícios para tirar dúvidas técnicas, sugerir substituições de movimentos e adaptar treinos às suas metas.', 'O AB Coach utiliza inteligência artificial com biomecânica verificada em mais de 340 exercícios para tirar dúvidas técnicas, sugerir substituições de movimentos e adaptar treinos às suas metas.', 'AB Coach uses artificial intelligence with verified biomechanics for more than 340 exercises to answer technique questions, suggest exercise swaps and adapt workouts to your goals.'],
  // Conteúdo visível sem JavaScript
  ['Treino, Corrida &amp; Recuperação', 'Treino, Corrida &amp; Recuperação', 'Training, Running &amp; Recovery'],
  ['>Termos<', '>Termos<', '>Terms<'],
  ['>Privacidade<', '>Privacidade<', '>Privacy<'],
  ['>Aviso Médico<', '>Aviso Médico<', '>Medical Notice<'],
  ['App de Treino de Musculação, Corrida e Recuperação Muscular', 'App de Treino de Musculação, Corrida e Recuperação Muscular', 'Strength Training, Running and Muscle Recovery App'],
  ['Registe cargas e séries em 1 toque, monitorize a sobrecarga progressiva, visualize o mapa de recuperação muscular em tempo real e treine com o AB Coach, o seu assistente de inteligência artificial.', 'Registre cargas e séries em 1 toque, monitore a sobrecarga progressiva, visualize o mapa de recuperação muscular em tempo real e treine com o AB Coach, o seu assistente de inteligência artificial.', 'Log weights and sets in 1 tap, monitor progressive overload, see your muscle recovery map in real time and train with AB Coach, your artificial intelligence assistant.'],
  ['Sobrecarga Progressiva &amp; Cargas', 'Sobrecarga Progressiva &amp; Cargas', 'Progressive Overload &amp; Weights'],
  ['Registo ultrarrápido de séries, repetições, carga e RPE. Calculadora de anilhas, histórico e estimativa de 1RM para hipertrofia sustentada.', 'Registro ultrarrápido de séries, repetições, carga e RPE. Calculadora de anilhas, histórico e estimativa de 1RM para hipertrofia sustentada.', 'Ultra-fast logging of sets, reps, weight and RPE. Plate calculator, history and estimated 1RM for sustained hypertrophy.'],
  ['Mapa de Recuperação Muscular', 'Mapa de Recuperação Muscular', 'Muscle Recovery Map'],
  ['Acompanha a fadiga e recuperação dos principais grupos musculares em tempo real para maximizar o descanso e evitar o overtraining.', 'Acompanha a fadiga e recuperação dos principais grupos musculares em tempo real para maximizar o descanso e evitar o overtraining.', 'Tracks the fatigue and recovery of the main muscle groups in real time to make the most of rest and avoid overtraining.'],
  ['AB Coach — Assistente de IA', 'AB Coach: Assistente de IA', 'AB Coach: AI Assistant'],
  ['Biomecânica verificada em mais de 340 exercícios, substituições inteligentes de exercícios e esclarecimento de dúvidas técnicas.', 'Biomecânica verificada em mais de 340 exercícios, substituições inteligentes de exercícios e esclarecimento de dúvidas técnicas.', 'Verified biomechanics for more than 340 exercises, smart exercise swaps and answers to technique questions.'],
  ['Corrida com GPS &amp; Elevação', 'Corrida com GPS &amp; Elevação', 'GPS Running &amp; Elevation'],
  ['Métricas de ritmo médio, distância, ganho de elevação, mapa interativo de percurso e exportação nativa em formato GPX.', 'Métricas de ritmo médio, distância, ganho de elevação, mapa interativo de percurso e exportação nativa em formato GPX.', 'Average pace, distance and elevation gain, an interactive route map and native GPX export.'],
  ['Prevenção de Lesões &amp; Mobilidade', 'Prevenção de Lesões &amp; Mobilidade', 'Injury Prevention &amp; Mobility'],
  ['Rotinas estruturadas de alongamento, ativação articular e planos específicos de reabilitação física.', 'Rotinas estruturadas de alongamento, ativação articular e planos específicos de reabilitação física.', 'Structured stretching routines, joint activation and specific physical rehabilitation plans.'],
  ['PWA Instalável &amp; 100% Offline', 'PWA Instalável &amp; 100% Offline', 'Installable PWA &amp; 100% Offline'],
  ['Instale no telemóvel (iOS ou Android) sem necessidade de lojas de apps, guardando treinos mesmo sem rede.', 'Instale no celular (iOS ou Android) sem precisar de lojas de apps, salvando treinos mesmo sem rede.', 'Install it on your phone (iOS or Android) without an app store and save workouts even with no signal.'],
  ['Perguntas Frequentes (FAQ)', 'Perguntas Frequentes (FAQ)', 'Frequently Asked Questions (FAQ)'],
  ['O AB Fitness é uma aplicação web progressiva desenvolvida para praticantes de musculação e corrida focados em consistência, progressão de carga e prevenção de lesões.', 'O AB Fitness é um aplicativo web progressivo desenvolvido para praticantes de musculação e corrida focados em consistência, progressão de carga e prevenção de lesões.', 'AB Fitness is a progressive web app built for lifters and runners focused on consistency, load progression and injury prevention.'],
  ['Como funciona a sobrecarga progressiva?', 'Como funciona a sobrecarga progressiva?', 'How does progressive overload work?'],
  ['Ao registar cada treino, o sistema calcula a evolução de volume, número de repetições e 1RM estimado, indicando o momento ideal para subir a carga com segurança.', 'Ao registrar cada treino, o sistema calcula a evolução de volume, número de repetições e 1RM estimado, indicando o momento ideal para subir a carga com segurança.', 'As you log each workout, the system calculates how your volume, reps and estimated 1RM evolve and shows the ideal moment to increase the weight safely.'],
  ['O AB Coach substitui um personal trainer?', 'O AB Coach substitui um personal trainer?', 'Does AB Coach replace a personal trainer?'],
  ['O AB Coach é uma ferramenta de apoio biomecânico e educacional baseada em IA, não substituindo o acompanhamento presencial de um profissional credenciado.', 'O AB Coach é uma ferramenta de apoio biomecânico e educacional baseada em IA e não substitui o acompanhamento presencial de um profissional credenciado.', 'AB Coach is an AI-based biomechanics and education support tool. It does not replace in-person guidance from a qualified professional.'],
  ['A aplicação funciona offline?', 'O aplicativo funciona offline?', 'Does the app work offline?'],
  ['Sim. O motor de sincronização offline guarda todos os treinos localmente no dispositivo e sincroniza com a nuvem logo que houver ligação à rede.', 'Sim. O motor de sincronização offline salva todos os treinos localmente no dispositivo e sincroniza com a nuvem assim que houver conexão com a rede.', 'Yes. The offline sync engine saves every workout locally on the device and syncs with the cloud as soon as there is a connection.'],
  ['Termos e Condições', 'Termos e Condições', 'Terms and Conditions'],
  ['Privacidade e Cookies', 'Privacidade e Cookies', 'Privacy and Cookies'],
  ['Aviso Médico e de IA', 'Aviso Médico e de IA', 'Medical and AI Notice'],
  ['AB Fitness precisa de JavaScript para funcionar. Termos, privacidade e aviso médico estão em /termos, /privacidade e /aviso-medico.', 'O AB Fitness precisa de JavaScript para funcionar. Termos, privacidade e aviso médico estão em /termos, /privacidade e /aviso-medico.', 'AB Fitness needs JavaScript to work. The terms, privacy policy and medical notice are at /termos, /privacidade and /aviso-medico.']
];

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function swap(html, re, value) {
  if (!re.test(html)) throw new Error(`Marcador não encontrado em index.html: ${re}`);
  return html.replace(re, value);
}

export function localizeHome(template, { locale, path, og, column }, site) {
  const missing = HOME_TEXTS.filter(([pt]) => !template.includes(pt)).map(([pt]) => pt);
  if (missing.length) throw new Error(`Textos de scripts/home_locales.mjs que já não estão no index.html:\n${missing.join('\n')}`);
  // Uma só passagem, do texto mais longo para o mais curto: nunca traduz um pedaço de outro texto
  const map = new Map(HOME_TEXTS.map((row) => [row[0], row[column]]));
  const keys = [...map.keys()].sort((a, b) => b.length - a.length).map(escapeRe);
  let html = template.replace(new RegExp(keys.join('|'), 'g'), (m) => map.get(m));
  html = swap(html, /<html lang="[^"]*"/, `<html lang="${locale}"`);
  html = swap(html, /(<link rel="canonical" href=")[^"]*/, `$1${site}${path}`);
  html = swap(html, /(<meta property="og:url" content=")[^"]*/, `$1${site}${path}`);
  html = swap(html, /\s*<meta property="og:locale:alternate" content="[^"]*" \/>/g, '');
  const others = ['pt_PT', 'pt_BR', 'en_US'].filter((l) => l !== og).map((l) => `\n    <meta property="og:locale:alternate" content="${l}" />`).join('');
  html = swap(html, /<meta property="og:locale" content="[^"]*" \/>/, `<meta property="og:locale" content="${og}" />${others}`);
  return swap(html, /href="\/manifest\.json"/, `href="/manifest.${locale}.json"`);
}
