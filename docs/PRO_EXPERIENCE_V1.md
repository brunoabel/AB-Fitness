# AB Fitness PRO v1.0: experiência, equilíbrio Free vs. PRO e apresentação cinemática

Data: 2026-12-05. Aprovado pelo dono. Estado de partida: `main` em `e3aa845`.

## Contexto

O PRO de hoje (HEAD `e3aa845`) vende quatro coisas, duas delas invisíveis, e quase ninguém sente motivo para pagar. O dono prefere atrasar a v1.0 e lançar um PRO de valor inquestionável, apresentado ao nível Apple/Nike/Revolut pelo AB Coach. Este plano junta as Fases 1 e 2 pedidas (que, depois de aprovado, são gravadas tal e qual em `docs/PRO_EXPERIENCE_V1.md`) e a lista de ficheiros da Fase 3. Base: `docs/ESTRATEGIA_PRO_MONETIZACAO.md` e `docs/PESQUISA_CONCORRENCIA_PRO.md` (mesmo dia), revalidados contra o código atual.

**Decisões do dono nesta sessão:** preço 4,99 EUR/mês e 34,99 EUR/ano; 7 dias grátis só no anual; entra na v1.0 tudo o que foi falado hoje, exceto nutrição (v1.2).

**Passo 0:** skills `remotion-dev/skills`, `superwall/skills` e `cloudai-x/threejs-skills` instaladas globalmente (`-g`, fora do repositório). Conclusão sobre `threejs-skills` e Remotion: ficam fora da app (secção 2.1), úteis só para o vídeo de pré-visualização da App Store e para o Reel.

---

## FASE 1. Auditoria e novo equilíbrio

### 1.1 Diagnóstico: porque é que hoje mal se sente diferença

1. **O PRO é quase vazio e mudo.** `PRO_BENEFITS` (`ProUpgradeSheet.jsx:21`) lista 4 itens: selo, mesociclo, Coach 50/dia, escudo. O mesociclo é aplicado em silêncio (`ActiveWorkout.jsx:90`, `WeeklyDashboard.jsx:64`): o gratuito nunca vê "Semana 1 de 5" nem um deload bloqueado. O escudo nunca é anunciado. Ninguém deseja o que nunca viu.
2. **O que se cobra noutras apps aqui é grátis e ilimitado:** planos de meia e maratona, voz estruturada, evolução completa de 1RM, ACWR, prontidão. Um utilizador gratuito tem mais do que o Runna ou o Fitbod dão a pagar.
3. **O selo está mal nomeado e escondido.** "Selo Respect" choca com a reação "Respect" do Clube e quase só aparece no próprio perfil.
4. **A quota do Coach nunca morde** (5/dia grátis, `20261210_...sql:21-103`). Quase ninguém chega lá.
5. **A folha é uma lista de texto, não uma demonstração.** Sem prévia de dados reais. No iOS não mostra teste nem poupança (o "Poupa X%" só existe na web, L276). A web promete "14 dias grátis", o iOS nada (não há leitura de `introPrice`).
6. **O onboarding acaba sem uma palavra sobre o PRO** (`App.jsx:1006-1012`), precisamente no momento de maior intenção (o utilizador acabou de ver o plano feito para ele).
7. **Quatro gates fantasma** em `PRO_FEATURES` (`userVerification.js:30`): `coach_unlimited`, `wearable_autoreg`, `advanced_analytics`, `ghost_pacer_pro` não são verificados em lado nenhum.
8. **Nada é medido.** Não existe nenhum evento de funil; não há forma de saber o que converte.
9. **O teste só existe para alunos de PT** (`trial_ends_at`).

### 1.2 Rebalanceamento

**Regra:** o grátis regista, cria hábito e partilha. O PRO decide, ajusta e prevê. Nunca se tira o registo; limita-se profundidade, não uso; segurança é sempre grátis.

**Grátis para sempre (motor orgânico):** registo ilimitado de força e corrida com GPS, buffer nativo, voz de parciais e Z2, mapa e mapa offline; plano semanal pelo perfil com progressão sessão a sessão; 3 meses de evolução; mapa de recuperação e prontidão de hoje; estado do ACWR; planos 5K e 10K; pausar o plano por lesão ou doença e proteger a zona; localização ao vivo por segurança; Clube completo (feed, Respect, ranking, duelos, entrar em desafios, DMs) e cartões de partilha; 6 temas do cartão; sequência e marcos; Apple Health e WHOOP; exportação; vídeos dos exercícios; AB Coach 3 conversas por semana; 3 treinos extra gerados por mês; 4 treinos personalizados; narrativa pós-treino por regras (`getFallbackNarrative`).

**PRO em 5 pilares (nutrição entra como 6.º na v1.2):**

| Pilar | O que inclui | Estado no código |
|---|---|---|
| 1. Plano que se ajusta a ti | Mesociclo 4+1 com RIR e deload, visível; **Hoje, ajustado** (cada ajuste com o porquê); regresso guiado pós-lesão (2 a 4 semanas); deteção de platô; guarda de interferência força/corrida/futebol; treinos extra gerados à vontade; refazer o plano ao mudar objetivo ou equipamento | Mesociclo existe; resto novo sobre `deload.js`, `muscleFatigue.js`, `workloadAcwr.js`, `applyLegFatigueProtection`, `strengthMetrics.js` |
| 2. Evolução completa | Histórico sem limite, gráfico por exercício, **previsão de 1RM a 8 semanas e de tempo de prova**, comparador de fotos e medidas, relatório semanal completo com "próxima semana", relatório de bloco | `StrengthEvolution`, `ProgressionCharts`, `runRecords`, `bodyPortfolio`, `weekly-recap`, `blockReportCard` |
| 3. Corrida com plano | Meia e maratona, sessões estruturadas por voz (limiar, intervalados, longão), ritmos que recalibram pelas últimas corridas e pela prontidão | `runPlan.js`, `speech.js` |
| 4. Recuperação de atleta | Prontidão calibrada à média de 30 dias, diário de hábitos ligado ao rendimento, ACWR em gráfico de 28 dias, previsão "pronto em 18 h" no mapa | `dailyBriefing`, `readinessLog`, `workloadAcwr`, `muscleFatigue` |
| 5. Estatuto e Clube | **Selo PRO** (renomeado) no feed, ranking, duelos e partilhas; 10 temas exclusivos e cartão animado; criar desafios privados; escudo de sequência anunciado; AB Coach 30/dia (uso justo) | `VerifiedBadge`, `profileCard.js`, `streakShield.js` |

**Fora da v1.0:** nutrição (v1.2, decisão do dono) e Apple Watch (exige alvo watchOS nativo e um relógio físico para testar; v1.3). Strava e Garmin dependem de o dono configurar as chaves.

**Transição justa:** nada se apaga. Histórico antigo fica guardado (só a vista longa é PRO), treinos personalizados já criados ficam todos, planos de prova iniciados vão até ao fim, temas já escolhidos mantêm-se.

### 1.3 Preço e teste

| Mercado | Mensal | Anual (por omissão) | Por mês no anual | Poupança |
|---|---|---|---|---|
| Portugal/UE | 4,99 EUR | **34,99 EUR** | 2,92 EUR | 42% |
| Brasil | R$ 14,90 | **R$ 99,90** | R$ 8,33 | 44% |
| Resto | 5,99 USD | **39,99 USD** | 3,33 USD | 44% |
| Personal Trainer | 12,99 EUR / R$ 39,90 (mantém) | | | |

- Porquê: abaixo da barreira dos 5 EUR (decisão do dono), e o mensal passa a ser âncora real para o anual (hoje 3,99/39,99 dá só 16%). Hevy cobra 2,99 USD por registo; Fitbod 15,99 e Runna 19,99 cobram o que o PRO junta.
- **Teste:** 7 dias só no anual (oferta introdutória no App Store Connect, elegibilidade via `Purchases.checkTrialOrIntroductoryPriceEligibility`, confirmada em `node_modules/@revenuecat/purchases-capacitor/dist/esm/definitions.d.ts:507`). Web (Stripe) alinhada: 7 dias só no anual. Alunos de PT mantêm 14 dias.
- **Linha temporal transparente:** Hoje, acesso PRO completo. Dia 5, aviso por notificação local. Dia 7, cobrança de 34,99 EUR, salvo se cancelares antes.
- **Regras Apple 3.1.2:** o preço faturado ("34,99 EUR por ano") é sempre o maior texto de preço; "2,92 EUR/mês" e "Poupa 42%" em texto secundário mais pequeno. Valores sempre vindos do StoreKit (`priceString`, `price`, `currencyCode`), nunca fixos no código. Sem teste elegível, o CTA passa a "Assinar PRO" e a linha temporal desaparece.
- Sem oferta de abandono na v1.0 (respeitar o "não"; testar depois com volume).

### 1.4 Os 5 gatilhos contextuais (soft paywalls com dados reais)

| # | Momento | Prévia real | Abre |
|---|---|---|---|
| 1 | **Fim do onboarding**, ao tocar "Iniciar protocolo" (uma única vez) | Curva do mesociclo do plano que acabou de ser gerado, nome e objetivo | Apresentação cinemática completa |
| 2 | Fadiga detetada (existe, melhorado) | Semana atual vs. semana ajustada com as cargas reais | Folha `plan_adjusted`, CTA "Aplicar ajuste" |
| 3 | 1.º recorde ou 3.ª sessão do mesmo exercício | Curva real de 1RM e previsão a 8 semanas desfocada | Folha `forecast` |
| 4 | 3.ª corrida ou fim do plano 5K/10K | "Pelo teu ritmo, a meia em 1:52" e semana 1 aberta | Folha `race_plan` |
| 5 | Chama em risco (7+ dias, sem treino hoje, ao fim do dia) | "O escudo PRO protegeria hoje a tua chama de 23 dias" | Folha `streak_shield` |

Gatilhos passivos (sem cadência, só quando a pessoa bate no limite): Coach 4.ª conversa da semana, 5.º treino personalizado, 4.º treino extra gerado no mês, tocar em histórico além de 3 meses, relatório de domingo.

**Cadência (`paywallCadence.js`, generaliza `valueMoment.js`):** nunca durante treino ou corrida; nunca antes da 3.ª sessão (exceção única: o gatilho 1, uma vez); no máximo um soft paywall a cada 72 h; "Agora não" silencia esse gatilho 7 dias; gatilhos 2 a 5 são cartões no painel, nunca modais ao abrir a app.

---

## FASE 2. Apresentação cinemática do AB Fitness PRO

### 2.1 Arquitetura visual

| | A. motion/react + SVG + CSS 3D | B. MP4 pré-renderizado (Remotion/HyperFrames) | C. Cena 3D leve (three.js) |
|---|---|---|---|
| Peso | 0 KB de dependências novas (`motion` 12.43 já está no bundle); chunk próprio com `React.lazy` | ~1 a 1,5 MB por clipe dentro do IPA | Nova dependência de centenas de KB minificados mais modelos e texturas |
| 60 fps no iPhone | Sim, se só animar `transform`, `opacity` e `stroke-dashoffset` | Sim (descodificação por hardware) | Arriscado no WKWebView: contexto WebGL, aquecimento e bateria |
| Personalização | Total: nome, objetivo, plano real, cartão real | Nenhuma | Possível, com muito custo |
| Offline | Sim | Sim | Sim |
| Manutenção | Acompanha a UI e o idioma | Fica velho a cada mudança de UI e exige um clipe por idioma | Alta |
| Acessibilidade | VoiceOver e `prefers-reduced-motion` nativos | Só legenda | Fraca |

**Recomendação: A.** O impacto vem de ver os **próprios dados** a ganhar vida, o que um vídeo não consegue. O `AthleteCard` já faz inclinação 3D por CSS com mola (`AthleteCard.jsx:50-128`), e um desenho de caminho SVG já existe em `BootSequence.jsx:84`. Three.js seria um motor inteiro para um cartão que o CSS já resolve. Remotion/HyperFrames ficam para o vídeo de pré-visualização da App Store e para o Reel, reaproveitando este storyboard.

### 2.2 Linguagem de movimento (perfil "Premium calmo e preciso")

| Propriedade | Escolha |
|---|---|
| Easing | Saída `cubic-bezier(0.22, 1, 0.36, 1)`; molas `stiffness 300, damping 28` (STYLESEED) |
| Unidade de tempo | 0,4 s (micro 0,2 s, movimentos grandes 0,8 s) |
| Transição entre cenas | Eixo partilhado horizontal: 24 px de deslocação mais crossfade. Nada de wipes nem rotações |
| Stagger | 60 ms, de cima para baixo |
| Intensidade | Deslocação até 24 px, escala 0,96 a 1, sem overshoot |
| Pausa | Pelo menos 0,3 s de quietude depois de cada batida |
| Momento "uau" | Um só: a revelação do cartão do atleta com o brilho metálico (cena 3) |

**Navegação:** 4 segmentos de progresso no topo (estilo Stories, sem avanço automático: WCAG 2.2.2). Tocar à direita ou deslizar para a esquerda avança; tocar à esquerda recua. Botão fechar (44 px) sempre visível. "Ver planos" no topo das cenas 1 a 3 salta diretamente para a cena 4 (é também o caminho do revisor da Apple). Orçamento de 4 pontos focais: progresso, fechar, conteúdo, CTA.

**Acessibilidade:** cada cena é uma região com `aria-label` ("Cena 2 de 4"), título anunciado em `aria-live="polite"`; a curva SVG tem `role="img"` com descrição textual (semanas, RIR, deload); foco preso dentro da apresentação; Escape fecha; alvos de 44 px. Com `prefers-reduced-motion`: sem desenho de caminho (curva aparece completa), sem inclinação, só crossfades de opacidade, brilho estático.

**Desempenho:** `backdrop-blur` desligado durante transições; `will-change` só enquanto anima; caminho SVG com no máximo 60 pontos; imagem do Coach pré-carregada; chunk carregado só ao abrir.

**Háptica:** `triggerHaptic(8)` ao mudar de cena; padrão de sucesso ao concluir a compra.

### 2.3 Storyboard e copy final (PT-PT)

Personalização: primeiro nome de `user_metadata.full_name` (como em `App.jsx:1004`); objetivo de `primaryGoal`: `hypertrophy` "ganhar massa muscular", `fat_loss` "perder gordura sem perder força", `strength` "ficar mais forte", `conditioning` "ganhar resistência". Se `sports` incluir `corrida`, acrescenta "e correr melhor". Sem nome: frase sem vocativo.

**Cena 1. Abertura com o AB Coach (≈2 s de animação, depois parada)**
- Visual: foto `/coach/ab-coach-hello.jpg` a ocupar o terço superior, a fundir em preto OLED. O título entra palavra a palavra (stagger 60 ms), o subtítulo 0,3 s depois.
- Rótulo: "AB Fitness PRO"
- Título: "{Nome}, o teu plano está feito. O PRO faz com que aprenda contigo."
- Subtítulo: "O teu objetivo é {ganhar massa muscular}. Ajusto a carga, o volume e o descanso à semana que tiveste de facto."
- Assinatura: "AB Coach"
- CTA: "Ver como funciona"

**Cena 2. O plano que se ajusta (demonstração viva)**
- Batida A (automática): a curva do mesociclo desenha-se em 0,8 s a partir do plano real (`generateMesocyclePlan`, `mesoWeekParams`): quatro semanas a subir (carga 1,00 a 1,075; RIR 3, 2, 1, 0) e a descida do deload (0,9; RIR 4). Os rótulos S1 a S5 aparecem em stagger; o ponto de hoje pulsa uma vez.
  - Rótulo: "Plano que se ajusta"
  - Título: "Quatro semanas a subir. Uma para recuperar."
  - Legenda: "A carga sobe um pouco cada semana e o deload chega antes do cansaço."
- Batida B (interativa, rotulada "Exemplo"): três chips: "Dormi mal", "Longão ontem", "Dor no ombro". Ao tocar, o cartão do treino de hoje muda com o motor real (`todayAdjusted.js` com valores de exemplo; `getBiomechanicalSubstitutes` para a troca) e cada linha alterada mostra o porquê.
  - Texto: "Toca num cenário e vê o treino de hoje mudar."
  - Linha de exemplo gerada pelo motor: "Agachamento: menos 10% de carga. Prontidão baixa e longão ontem."
- CTA: "Continuar"

**Cena 3. O teu cartão PRO (o momento "uau")**
- Visual: o `AthleteCard` real do utilizador, no tema que escolheu (novo utilizador: tema PRO de estreia), com métricas próprias passadas por `metrics` (Semana 1 de 5, objetivo, dias por semana) para não mostrar zeros. Entra com escala 0,96 a 1 e uma única passagem de brilho metálico em diagonal (gradiente CSS animado em `transform`); o Selo PRO assenta 0,3 s depois. Inclinação por toque continua ativa.
- Rótulo: "Estatuto"
- Título: "O selo que o Clube vê."
- Subtítulo: "Selo PRO no teu perfil, no ranking, nos duelos e em cada cartão que partilhas. Mais dez temas exclusivos."
- CTA: "Continuar"

**Cena 4. Escolha calma (comparação, teste e preço)**
- Rótulo: "Escolhe o teu plano"
- Título (elegível): "Experimenta 7 dias, sem pagar nada." (não elegível: "Treina com um plano que se ajusta a ti.")
- Comparação (Grátis | PRO):
  - Registar treinos e corridas | sim | sim
  - Plano semanal e progressão | sim | sim
  - Clube, ranking e partilha | sim | sim
  - Mesociclo e Hoje, ajustado | não | sim
  - Previsão de 1RM e de prova | não | sim
  - Meia e maratona com voz | não | sim
  - Evolução completa e relatórios | não | sim
  - Selo PRO e 10 temas | não | sim
- Linha temporal (só elegível): "Hoje: acesso PRO completo." / "Dia 5: avisamos-te antes de cobrar." / "Dia 7: {34,99 €} por ano, salvo se cancelares."
- Planos: Anual pré-selecionado, "{34,99 €} por ano" em destaque, por baixo "{2,92 €}/mês · Poupa {42}%"; Mensal "{4,99 €} por mês".
- CTA: "Começar 7 dias grátis" (anual elegível) ou "Assinar PRO".
- Secundário: "Continuar grátis" (botão de texto).
- Linha legal: "7 dias grátis, depois {34,99 €} por ano. Renova automaticamente até cancelares, no mínimo 24 horas antes do fim do período, nas Definições da conta Apple." Depois "Restaurar compras · Termos de Utilização · Política de Privacidade".
- Utilizador PRO: cenas 1 a 3 com o enquadramento "O teu PRO"; cena 4 mostra "O teu PRO está ativo" e "Gerir na App Store" (conta `review@abfitness.app`).

**Folha contextual (gatilhos 2 a 5 e limites):** mantém-se folha rápida, não cinemática. Topo com a prévia real do gatilho; meio com os 5 pilares numa linha cada; fundo com o mesmo bloco de compra da cena 4 (componente partilhado). Títulos: `plan_adjusted` "O teu plano pede um ajuste"; `forecast` "Vê até onde chegas em 8 semanas"; `race_plan` "Estás pronto para a meia"; `streak_shield` "Protege a tua chama"; `coach_limit` "Fala com o AB Coach todos os dias"; `custom_workouts` "Cria todos os treinos que quiseres"; `extra_workouts` "Gera treinos sempre que precisares"; `history` "A tua evolução completa"; `weekly_report` "O que fazer na próxima semana".

---

## FASE 3. Implementação (depois da aprovação)

Cada lote termina com testes, lint e commit próprio. Antes de cada commit: `git status` e `ListAgents` (há outra sessão a editar o repositório). Nada é submetido à Apple.

### Lote 0. Preparação
- Instalar as 3 skills com `-g`; gravar este documento em `docs/PRO_EXPERIENCE_V1.md`; atualizar a memória de monetização.

### Lote 1. Fundação de monetização
- Novo `src/utils/proFeatures.js` (chaves reais e `FREE_LIMITS`) que substitui `PRO_FEATURES` em `src/utils/userVerification.js` (mantém a assinatura de `canAccessFeature`).
- Novo `src/utils/paywallCadence.js`; `src/utils/valueMoment.js` passa a usá-lo.
- Novo `src/services/funnelEvents.js` e `supabase/migrations/20261214_funnel_events.sql` (insert do próprio, RLS): `pro_intro_view{scene}`, `paywall_view{reason}`, `paywall_dismiss`, `trial_start`, `purchase{plan}`, `restore`.
- `src/platform/nativePurchases.js`: expor `price`, `currencyCode`, `introPrice` e elegibilidade. Novo `src/utils/priceDisplay.js` (preço mensal equivalente e poupança a partir dos dois produtos nativos).
- `api/stripe-checkout.js`: teste de 7 dias só no anual.
- `supabase/migrations/20261215_coach_quota_v2.sql` (Coach grátis 3/semana, PRO 30/dia, novo tipo `generate` 3/mês grátis, narrativa IA só PRO) e `supabase/functions/ab-coach/index.ts` (mensagens dos limites e catálogo filtrado pelos `allowedIds`, obrigatório antes do teto de 30/dia).
- Novo `src/hooks/useProPaywall.js` mais um provider em `App.jsx` para abrir a folha ou a apresentação de qualquer sítio.

### Lote 2. Apresentação cinemática e folha
- Novos: `src/components/pro/experience/ProExperience.jsx`, `SceneCoachOpen.jsx`, `SceneAdaptivePlan.jsx`, `SceneAthleteCard.jsx`, `ScenePlans.jsx`; `src/components/pro/MesocycleCurve.jsx` (reutilizado no painel); `src/components/pro/ProPlanPicker.jsx` (bloco de compra partilhado, extraído da folha); `src/components/pro/proCopy.js` (copy e frases de objetivo).
- `src/components/pro/ProUpgradeSheet.jsx`: prévia contextual e `ProPlanPicker`; benefícios por pilares; novas razões.
- `src/components/social/AthleteCard.jsx`: prop `sheen="sweep"` (passagem metálica única, CSS).
- `App.jsx` (`handleOnboardingComplete` abre a apresentação uma vez, chave `ab_pro_intro_seen_v1`); `SidebarDrawer.jsx` (linha "AB Fitness PRO" abre a apresentação).

### Lote 3. Plano que se ajusta
- Novos: `src/engine/todayAdjusted.js`, `src/engine/returnToTraining.js`, `src/utils/plateauDetection.js`, `src/utils/planPause.js`.
- Alterados: `WeeklyDashboard.jsx` (curva do mesociclo visível, semanas 2+ em prévia no grátis, Hoje, ajustado), `ActiveWorkout.jsx`, `src/utils/mesocycleState.js` (pausar e retomar), `src/engine/deload.js`, `src/data/planFromProfile.js` (guarda de interferência com explicação), `CustomWorkoutsHub.jsx` (4 grátis), `AICoachModal.jsx` e `CoachChatMessage.jsx` (contadores e novos limites), edição de perfil (refazer plano PRO; lesões sempre grátis).

### Lote 4. Evolução completa
- Novos: `src/utils/forecasts.js` (Riegel e projeção de 1RM), `src/components/WeeklyReport.jsx`.
- Alterados: `profile/StrengthEvolution.jsx` e `ProgressionCharts.jsx` (janela de 3 meses e prévia desfocada), componente do portfólio corporal (comparador e linha do tempo), `src/utils/blockReportCard.js`, `supabase/functions/weekly-recap` (1 chamada IA por semana para PRO).

### Lote 5. Corrida com plano
- Novo `src/utils/paceRecalibration.js`; alterados `src/utils/runPlan.js`, `running/RacePlanSection.jsx`, `src/utils/speech.js`, `RunningHub.jsx`.
- Localização ao vivo (grátis): migration `20261216_live_share.sql` (token, posição, expiração), envio a partir do `RunningHub`, página pública `/ao-vivo/:token`.

### Lote 6. Recuperação de atleta
- Novo `src/utils/habitJournal.js`; alterados `src/utils/dailyBriefing.js` e `readinessLog` (linha de base de 30 dias), `DailyBriefing.jsx` (etiquetas), `src/utils/workloadAcwr.js` e gráfico de 28 dias, `MuscleRecoveryMap.jsx` e `muscleFatigue.js` (previsão de recuperação).

### Lote 7. Estatuto e Clube
- `ui/VerifiedBadge.jsx` e textos: "Selo PRO", visualmente distinto do selo de PT; visível no feed, ranking, duelos e cartões de partilha.
- `src/utils/profileCard.js` e `profile/CardCustomizeSheet.jsx`: 6 temas grátis, 10 PRO, cartão animado.
- Desafios privados: migration `20261217_private_challenges.sql` e componentes sociais.
- Escudo anunciado (gatilho 5) em `Header.jsx`, `streakShield.js`, `nativeReminders.js`; aviso do dia 5 do teste por notificação local.
- Aluno de PT: "O que o PRO fez por ti" no dia 10.

### Lote 8. Loja, revisão e verificação
- `docs/APP_STORE_FICHA.md` (secção PRO da descrição e notas de revisão: "Menu lateral > AB Fitness PRO > Ver planos") e `tmp/marketing/appstore-art/review-notes-en.txt`.
- Ações do dono (eu preparo os passos, não submeto): preços no App Store Connect (4,99/34,99 EUR e equivalentes), oferta introdutória de 7 dias no anual, novos preços na Stripe e variáveis na Vercel, aplicar as migrations e publicar o `ab-coach` com `--no-verify-jwt` (só com a tua confirmação no momento).

### Reutilização (não reescrever)
`mesoWeekParams` e `generateMesocyclePlan` (curva), `StrengthLine` em `StrengthEvolution.jsx:39-68` (padrão de gráfico), `BootSequence.jsx:84` (desenho de caminho), `AthleteCard` e `CARD_THEMES`, `getBiomechanicalSubstitutes`, `buildPlanFromProfile`, `evaluateDeloadSignals`, `setEaseModeToday`, `ModalBackdrop`/`ModalPanel`, `scrollLock.js`, `triggerHaptic`, `annualSavingsPct`/`formatPrice`, polling de ativação já existente na folha.

## Verificação
- `npm test` com os novos ficheiros `*.test.js` acrescentados à lista do `package.json` (proFeatures, paywallCadence, priceDisplay, proCopy, todayAdjusted, returnToTraining, plateauDetection, planPause, forecasts, paceRecalibration, habitJournal).
- `npx oxlint` sem avisos novos.
- `npm run dev` e percurso no navegador: onboarding novo até à cena 4; cada gatilho forçado; `prefers-reduced-motion` ligado no sistema; VoiceOver no simulador.
- `npm run ios:sync` e build no simulador (`CODE_SIGNING_ALLOWED=NO`); compra sandbox com `review-free@abfitness.app` (teste, restauro, ativação) e estado ativo com `review@abfitness.app`.
- Timeline do Safari Web Inspector num iPhone real: 60 fps nas cenas 2 e 3.
- Revisão de copy: sem travessões, sem emojis, PT-PT, nenhuma promessa sem código por trás.

---

## Estado da implementação (2026-12-05)

Commits no `main` (local, sem push): `d61c132` fundação, `b2efa30` apresentação e folha, `68f624b` plano que se ajusta, `cba71b7` evolução completa, `e0c4c71` corrida e localização ao vivo, `08a6f83` recuperação de atleta, `4c1e9fb` estatuto e Clube, mais o lote da loja e revisão. 497 testes a passar, `oxlint` sem avisos novos, `npm run ios:sync` concluído.

**Diferenças face ao plano, e porquê:**
- Navegação da apresentação: deslizar, botões, setas do teclado e toque nos segmentos de progresso. Os toques nas metades do ecrã ficaram de fora porque chocavam com os chips da cena 2 e com a inclinação do cartão da cena 3.
- O e-mail do relatório semanal (`supabase/functions/weekly-recap`) não foi alterado: outra sessão tinha esse ficheiro em edição. O relatório da semana existe na app (domingo e segunda).
- A guarda de interferência força/corrida/futebol vive dentro de "Hoje, ajustado" (jogo ontem ou amanhã, corrida dura ontem), sem ecrã próprio.
- Os gatilhos 2 a 5 aparecem como cartões no painel e na Corrida, sempre com cadência. O gatilho 3 vive no ecrã de evolução como prévia escondida, sem cartão no painel.

**Falta do dono (nada foi submetido à Apple):**
1. App Store Connect: preços 4,99 €/34,99 € (R$ 14,90/99,90, US$ 5,99/39,99) e a oferta introdutória de 7 dias grátis só no anual.
2. Stripe: novos preços mensal e anual em EUR e BRL, e variáveis na Vercel.
3. Supabase: aplicar `20261220_funnel_events`, `20261221_coach_quota_v2`, `20261222_live_share` e `20261223_private_challenges` (por esta ordem, depois da `20261214` da outra sessão) e publicar o `ab-coach` com `--no-verify-jwt`.
4. TestFlight num iPhone real: compra sandbox com `review-free@abfitness.app`, estado ativo com `review@abfitness.app`, 60 fps nas cenas 2 e 3 (Safari Web Inspector), VoiceOver e Reduzir movimento.
