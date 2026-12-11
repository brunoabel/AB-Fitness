# Product Marketing Context

**Document version:** v1
**Last updated:** 2026-12-10

> Fonte única de contexto de marca para `/marketing-man` e todas as skills de marketing. Tudo aqui foi tirado do código (`src/`, `api/`, `index.html`, `src/index.css`, `CLAUDE.md`, `STYLESEED.md`). O que o código não define está marcado **[NÃO DEFINIDO]**: nunca preencher com suposição em peça nenhuma.

## Product Overview
**One-liner:** App de treino de musculação, corrida e recuperação muscular, com AB Coach e um Trainer Hub para Personal Trainers acompanharem os seus alunos.
**What it does:** Regista cargas e séries com sobrecarga progressiva, mostra um mapa de recuperação por região muscular com protocolos de mobilidade, faz corrida com GPS e junta tudo num perfil de atleta com conquistas e comunidade. O Personal Trainer convida alunos por código, prescreve programas e vê aderência, esforço e dor reportada de cada um.
**Product category:** App de treino / registo de musculação e corrida (PWA instalável).
**Product type:** PWA (Vite + React) e app iOS nativo via Capacitor (`app.abfitness`, pasta `ios/`). O app iOS ainda não está na App Store (submissão em preparação); não dizer "baixe na App Store". Sem build Android.
**Business model:** Freemium com **AB Fitness PRO**. iOS: compra na App Store (RevenueCat). Web: Stripe. Preços base (docs/APP_STORE_FICHA.md): mensal 4,99 € (R$ 14,90, US$ 5,99) sem teste; anual 34,99 € (R$ 99,90, US$ 39,99) com 7 dias grátis para novos subscritores (`WEB_TRIAL_DAYS = 7` na web). Aluno que entra com o código de um PT recebe 14 dias de PRO (`TRIAL_DAYS = 14`). Só citar preço quando a peça for sobre o PRO e com o valor da loja certa.
**Regra do PRO:** o grátis regista, cria hábito e partilha; o PRO decide, ajusta e prevê (`src/utils/proFeatures.js`). Grátis: registo, plano semanal com cargas do próximo treino, Clube, planos de 5K e 10K, 3 conversas com o AB Coach por semana, 90 dias de evolução. PRO: mesociclo com semana leve, ajuste do dia, aviso de platô, previsão de força e de prova, meia e maratona com voz, prontidão calibrada, histórico sem limite, Selo PRO e temas, AB Coach até 30 por dia.
**Como vender o PRO (decisão do utilizador, 2026-12-10):** vender o resultado, não o mecanismo. A iniciantes e intermédios: "quanto pesar hoje, ajustado a como estás", "semana leve", "previsão da tua força". Mesociclo, deload, RIR e 1RM só para avançados ou depois da compra.
**Estado de lançamento:** `PRIVATE_LAUNCH_MODE = false` (app público). Antes de dizer "baixe na App Store", confirmar que a versão está aprovada e à venda.

## Target Audience
**Target companies:** B2B: Personal Trainers independentes que acompanham alunos à distância ou em presencial. B2C: atletas e alunos de musculação, híbridos e corredores.
**Decision-makers:** B2B: o próprio PT (papel `coach`). B2C: o atleta.
**Primary use case:** B2C: treinar com carga certa e saber quando um músculo está recuperado. B2B: acompanhar a carteira de alunos sem folhas de cálculo nem WhatsApp.
**Jobs to be done:**
- Registar a sessão rápido e ver se a carga está a subir.
- Saber que região muscular ainda não recuperou antes de treinar.
- (PT) Ver quem treinou, quem reportou dor e quem sumiu, e prescrever o próximo bloco.
**Use cases (objetivos do onboarding real):** Hipertrofia Muscular · Força & Powerlifting · Atleta Híbrido & Desportos · Corrida & Resistência GPS.

## Personas
| Persona | Cares about | Challenge | Value we promise |
|---------|-------------|-----------|------------------|
| Personal Trainer (`coach`) | Aderência e segurança dos alunos | Acompanhar vários alunos fora da sessão | Trainer Hub: atletas ativos, treinaram hoje, aderência 7d, alertas de dor/RPE/inatividade, prescrição e relatório PDF mensal |
| Aluno vinculado a PT | Seguir o plano do PT e dar feedback | Saber o que fazer hoje e comunicar dor | Programa "Prescrito pelo PT" no app + check-in pós-treino (esforço 1-10, dor) |
| Atleta autónomo | Progredir sem lesão | Escolher carga e gerir recuperação sozinho | Sobrecarga progressiva, mapa de recuperação, AB Coach, mesociclo PRO |
| Corredor / híbrido | Volume de corrida + força | Juntar corrida e ginásio num só sítio | Corrida com GPS, mapa e cartão de partilha no mesmo app |

## Problems & Pain Points
**Core problem:** Treinar sem saber se a carga está a progredir nem se o músculo já recuperou; PT sem visibilidade do que o aluno faz entre sessões.
**Why alternatives fall short:** **[NÃO DEFINIDO]** no código. Não afirmar fraquezas de concorrentes sem pesquisa citada (skill `competitor-profiling`).
**What it costs them:** **[NÃO DEFINIDO]** (sem dados de utilizadores). Não inventar números.
**Emotional tension:** **[NÃO DEFINIDO]**. Validar com pesquisa ou comentários reais antes de usar.

## Competitive Landscape
*Pesquisa de 2026-12-02 (comparativos de terceiros, central de ajuda do MFIT e Reclame Aqui). Confirmar preços nos sites oficiais antes de citar.*
| Concorrente | Para quem | O que tem | Fraquezas documentadas |
|---|---|---|---|
| MFIT Personal (BR, também PT) | Gestão do PT | Anamnese personalizável, 11 protocolos de avaliação (Pollock 7, Petroski, Guedes, Siri), fotos posturais, agenda, cobrança no app (Carteira), mais de 1.800 vídeos. R$ 10,90 (3 alunos) a R$ 39,90 (ilimitado) | Quedas do app e perda de treinos, logoff, cobranças indevidas, sem verificação de CREF (Reclame Aqui); app do aluno secundário |
| Tecnofit Personal (BR) | Gestão do PT | Prescrição, feedback, cobrança, gráficos de peso e % de gordura. Grátis até 5 alunos | Não pesquisado em detalhe |
| Trainerize (global) | Gestão do PT | Chat, hábitos, nutrição (extra pago), pagamentos via Stripe | Preço sobe muito com o número de clientes; inglês |
| Hevy, Strong (global) | Atleta | Registo de treino e comunidade grande | Sem PT; sem recuperação ligada ao treino |
Fontes: mfitpersonal.com.br, ajuda.mfitpersonal.com.br, reclameaqui.com.br/empresa/mfit-personal, welltrainer.com.br, trainerize.com/blog.

## Differentiation (funcionalidades que existem no código)
**Key differentiators:**
- **Catálogo de exercícios com vídeo 3D anatómico:** 508 exercícios em `EXERCISE_CATALOG` (`src/data/exerciseMedia.js`), 478 com animação 3D (`EXERCISE_ANIMATIONS`), mais 26 drills de recuperação animados. Vídeos do Open Exercises Dataset (CC BY 4.0) servidos pelo app em `public/exercise-videos/`; **crédito obrigatório** em qualquer peça que os mostre. Avatar anatómico com o músculo trabalhado destacado. Manuais de atleta e biomecânica por exercício.
- **Mapa de recuperação muscular:** 13 regiões musculares, planos por região (13) e 39 drills de recuperação/mobilidade.
- **Sobrecarga progressiva e mesociclo:** registo de séries/cargas, gráficos de progressão, calculadora de discos, timer de descanso. PRO: mesociclo de 5 semanas com RIR alvo por semana e deload planeado.
- **AB Coach:** assistente no app. Grátis: 3 conversas por semana. PRO: até 30 por dia (`src/utils/proFeatures.js`).
- **Trainer Hub (B2B):** código de convite, roster com notas e etiquetas, construtor de programas (carga, descanso, superséries/bi-sets), alertas (Dor reportada, RPE alto, Sem treinar há +4d), contexto do atleta (sessões e volume 7d, recuperação, restrições articulares, wearable), relatório mensal em PDF. Aluno que se vincula a um PT recebe 14 dias de PRO.
- **Corrida com GPS:** HUD ao vivo, mapa, resumo e cartão de partilha.
- **iOS nativo (Live Activity e Dynamic Island):** o descanso entre séries aparece no ecrã bloqueado e na Dynamic Island (compacta, mínima, expandida), com logo AB, próximo exercício e botões "+15s" e "Saltar" que funcionam sem abrir o app; "Pronto" no fim do descanso. Também uma Live Activity de sequência ("Acaba à meia-noite") e lembretes de água e de sequência. Fonte: `ios/App/RestTimerWidget/`.
- **Wearables:** Whoop, Garmin, Fitbit e Strava alimentam um índice de prontidão.
- **Comunidade:** feed do clube, ranking de squad, head-to-head, mensagens diretas, Athlete Pass com 14 temas, 16 badges, marcos de sequência.
**How we do it differently:** Treino, corrida, recuperação e acompanhamento do PT no mesmo app, com a mesma base de dados do atleta.
**Positioning (decisão do utilizador, 2026-12-02):** o app onde o treino do aluno e o acompanhamento do PT são a mesma coisa. Contra apps de atleta (Hevy, Strong): ganhamos pelo PT e pela recuperação. Contra apps de gestão de PT (MFIT, Trainerize): ganhamos pela experiência do aluno e pelos alertas automáticos (dor, RPE, inatividade, prescrito vs. realizado). Objetivo: superar o MFIT para PTs e alunos mudarem.
**Why customers choose us:** **[NÃO DEFINIDO]** (sem entrevistas ou reviews ainda). Usar o posicionamento acima como hipótese, nunca como depoimento.

## Objections
| Objection | Response |
|-----------|----------|
| "Quanto custa?" | O grátis fica grátis. PRO anual com 7 dias grátis para novos subscritores; preço da loja do país. |
| "O grátis já regista, porque pagar?" | O PRO ajusta a carga a como estás, dá a semana leve antes do cansaço, avisa quando estagnas e prevê a tua força. |

**Anti-persona:** **[NÃO DEFINIDO]**.

## Switching Dynamics
**[NÃO DEFINIDO]**. Preencher após pesquisa ou entrevistas.

## Customer Language
**How they describe the problem / us:** **[NÃO DEFINIDO]**. Nenhuma citação real recolhida. Proibido inventar depoimentos.
**Words to use (vocabulário real do app):** sobrecarga progressiva, carga, série, RIR, RPE, deload, mesociclo, recuperação muscular, região muscular, drill, Trainer Hub, prescrever, aderência, check-in, AB Coach, Athlete Pass, squad.
**Words to avoid:** "IA"/"inteligência artificial" em legenda de Instagram (regra do `/marketing-man`); "transforme sua vida", "seja sua melhor versão", "revolucionário", "game changer", "desbloqueie seu potencial"; qualquer número de utilizadores, resultados ou preço.
**Glossary:**
| Term | Meaning |
|------|---------|
| PT | Personal Trainer (papel `coach` no app) |
| RIR | Reps in reserve, alvo semanal do mesociclo |
| RPE | Esforço percebido 1-10, recolhido no check-in pós-treino |
| Athlete Pass | Cartão de identidade do atleta, partilhável, 14 temas |
| AB Coach | Assistente do app (mascote em `public/coach/`) |

## Brand Voice
| Attribute | Means | Doesn't mean | Example line (código) |
|-----------|-------|--------------|------------------------|
| Direto | Frase curta, verbo à frente | Seco ou rude | "Como foi a sessão?" |
| Técnico | Usa o termo certo (RIR, deload, RPE) com contexto | Jargão para impressionar | "Mesociclo de 5 semanas com RIR alvo por semana e deload planeado" |
| Honesto | Só promete o que já existe | Prometer feature por lançar | "Só o que o PRO desbloqueia hoje no app" (comentário em `ProUpgradeSheet.jsx`) |
| Editorial | Pouco texto, hierarquia forte, tom de revista de desporto | Texto decorativo ou slogan vazio | "Sobrecarga Progressiva" / "Motor Biomecânico" |

**Tone by context:**
- Social: atlético, de quem treina de verdade, gancho concreto nos primeiros 125 caracteres.
- Launch: factual, mostra a interface real, um benefício por cena.
- Errors/Support: calmo e prático ("Tenta novamente").
- Sales (B2B): fala de aderência, alertas e tempo do PT, sem métricas inventadas.
**Zero clichê de IA:** nada de "não é X, é Y", listas "sem X, sem Y, sem Z", frases que terminam em cadeia de vírgulas, emojis em excesso, travessões.

### Idioma (regra fixa)
- **Peças brasileiras (`@abfitness_app` padrão): 100% PT-BR** ("você", "celular", "tela", "treino", "baixar").
- **Peças globais: 100% EN.**
- Nunca misturar variantes nem idiomas na mesma peça.
- **Atenção:** a UI e o site estão em **PT-PT** ("Registe", "Tenta novamente", "Inicia sessão", "ecrã"; `og:locale` pt_PT). Numa peça PT-BR, texto de interface reconstruída em vídeo/carrossel deve evitar telas com marcas de PT-PT visíveis em destaque; se a tela for indispensável, avisar o utilizador antes em vez de "traduzir" a UI em silêncio.

## Brand & Visual Constraints (Luxury Performance Dark Mode)
- **Paleta (tokens de `src/index.css`):** canvas `#000000` (`bg-app`), superfície `#070709` (`bg-surface`), Deep Midnight Navy `#0A1128` (`bg-surface-2`), `#0F172A` (`bg-surface-3`), `#1D3557` (`accent`), `#2B4A7A` (`accent-hover`). CTA branco (`bg-primary text-app`). Progresso, ativo e PR em branco.
- **Exceções de cor já usadas no app (só com significado):** violeta = drop-set, emerald = sucesso, rosa/vermelho = perigo/dor.
- **Tipografia real do app:** Plus Jakarta Sans (títulos e métricas, `font-heading`/`font-display`) e Inter (corpo). **Barlow Condensed não existe no repositório**: só usar em vídeo/carrossel se o `.woff2` for adicionado localmente e aprovado.
- **Layout:** suíço/editorial, grelha precisa, texto centrado nos vídeos, uma caixa só quando é unidade tocável ou o container único da secção.
- **Logo oficial:** `public/ab-logo.png` (PNG) ou `public/pwa-icon.svg` (SVG). `ab-logo-white.png` foi removida.
- **Vídeos 3D:** originais com fundo branco 1920x1080; em peças, sempre recoloridos para fundo preto e corpo marinho (`tools/marketing/grade-3d.mjs`), sem cartão nem moldura.
- **Proibições absolutas:**
  - laranja, âmbar e ciano (inclusive em realces de músculo e sinais de alerta em peças de marketing);
  - cartão branco solto sobre o Dark Mode, e cartão branco que cresce e vira fundo de cena;
  - stick figures e ilustrações desenhadas de corpo;
  - gradientes genéricos de IA, mesh, grain, vinheta, partículas, confete, sombra colorida;
  - dados reais de utilizadores (nomes, fotos, cargas, mensagens); usar perfis fictícios;
  - números de utilizadores, resultados ou preços não confirmados.

## Proof Points
**Metrics:** **[NÃO DEFINIDO]**. Só são citáveis contagens de produto verificadas no código: 508 exercícios no catálogo, 478 com vídeo 3D, 13 regiões musculares, 39 drills de recuperação, 16 badges, 14 temas do Athlete Pass, 4 integrações de wearable.
**Customers:** **[NÃO DEFINIDO]**.
**Testimonials:** nenhum. Proibido inventar.
**Value themes:**
| Theme | Proof |
|-------|-------|
| Técnica de execução | Vídeo 3D real do catálogo (conferido por frame) |
| Recuperação | Tela real do mapa de recuperação |
| Progressão | Tela real de gráficos de progressão / mesociclo |
| Acompanhamento PT | Tela real do Trainer Hub com dados fictícios |

## Goals
**Business goal:** Crescer a lista de acesso antecipado e trazer Personal Trainers para o Trainer Hub durante o lançamento privado.
**Conversion action:** Entrar na lista VIP (link na bio) / PT pedir acesso.
**Current metrics:** `@abfitness_app` sem insights disponíveis (Graph API erro 10, falta permissão). **[NÃO DEFINIDO]**.

## Paid Ads (optional)
Não há campanhas pagas configuradas. **Agent may not (without approval):** gastar créditos, lançar, pausar ou publicar anúncios.

## Learnings
*Decisions and tested lessons. Newest first.*
| Date | Learning | Evidence | Applies to | Status |
|------|----------|----------|------------|--------|
| 2026-11-22 | Reel rejeitado por stick figure, cartão branco em volta do vídeo 3D, realce laranja, headline que repete a legenda, caixa escura de legenda, cortes secos, end card estático e TTS robótico | 3 rodadas rejeitadas do Reel da puxada | Vídeo, Reels | active |
| 2026-11-14 | Zero ciano e zero laranja, sem exceção | Decisão do utilizador (redesign) | Todas as peças | active |

## Changelog
*Newest first.*
- v1.2 (2026-12-02) — Posicionamento contra MFIT/Hevy e tabela de concorrência com fontes.
- v1.1 (2026-12-01) — App iOS nativo (Capacitor), Live Activity e Dynamic Island do descanso e da sequência; catálogo 508/478 e vídeos do Open Exercises Dataset (CC BY 4.0) em vez do R2.
- v1 (2026-11-23) — Initial context, auto-draft do código para unificar as skills do `/marketing-man`.
