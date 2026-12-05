# Estratégia PRO e Monetização

Data: 2026-12-05. Estado do repositório: `main` em `0d6de6e`. Versão final do estudo (inclui a revisão de preço com o dono, a pesquisa em `docs/PESQUISA_CONCORRENCIA_PRO.md`, nutrição e Apple Watch). Nenhuma linha de código foi alterada.

Tudo o que está na secção 1 foi lido no código (caminho indicado). Preços de concorrentes vêm de fontes públicas listadas no fim e devem ser confirmados na loja de cada país antes de serem citados em comunicação. Custos de IA usam a tabela pública do Gemini 2.5 Flash-Lite e uma estimativa de tokens feita a partir do tamanho dos ficheiros do prompt.

---

## 0. Resumo executivo

**Versão final** (consolida a auditoria, a discussão de preço com o dono e a pesquisa em `docs/PESQUISA_CONCORRENCIA_PRO.md`).

1. **O PRO de hoje vende quase nada e quase ninguém o encontra.** Só o mesociclo, 50 em vez de 5 mensagens diárias do AB Coach, o escudo de sequência e o selo estão atrás do PRO. Tudo o que Runna, Fitbod, Strava e Whoop cobram é grátis e ilimitado. E não há nenhuma porta voluntária para o PRO: com a conta demo PRO, o revisor da Apple não encontra a compra (risco de rejeição, Guideline 2.1).
2. **Dois bloqueios de submissão encontrados nesta revisão:** (a) a porta para o PRO; (b) o `.env` tem valores de exemplo em `VITE_FITBIT_CLIENT_ID`, `VITE_GARMIN_CLIENT_ID` e `VITE_STRAVA_CLIENT_ID`. Como o Vite carrega o `.env`, esses botões aparecem na app iOS e falham ao tocar (só a WHOOP tem chave real, no `.env.local`). A descrição da loja também promete Garmin, Fitbit e Strava (Guideline 2.3.1).
3. **Preço de impulso, PRO cheio.** 4,99 EUR/mês e 34,99 EUR/ano (anual por omissão, 2,92 EUR/mês), R$ 14,90/R$ 99,90 no Brasil, 5,99/39,99 USD no resto, com 7 dias grátis no anual. Fica abaixo da barreira dos 5 EUR e o que converte é o conteúdo do PRO e a entrada sem custo, não um preço permanentemente mais alto.
4. **A regra:** grátis é para *registar, criar hábito e partilhar*; PRO é para *evoluir com inteligência de atleta*. Os concorrentes ensinam três coisas: o registo é sempre grátis, cobra-se a profundidade (o Hevy limita a 4 rotinas e 3 meses de gráficos) e cobra-se a decisão (plano que se adapta, quanto treinar hoje).
5. **PRO em 6 pilares:** plano que se ajusta a ti, evolução completa, corrida com plano, recuperação de atleta, **nutrição de atleta** e estatuto (selo PRO visível em todo o Clube, como decidiu o dono).
6. **Nutrição e Apple Watch fecham o ciclo "uma só app"** (treino, corrida, recuperação, lesão e nutrição). São os pedidos mais fortes que nenhum concorrente junta, mas cada um é um produto em si: entram depois de o PRO estar a converter (v1.2 e v1.3), feitos estreitos e excelentes, não largos.

**As decisões que faltam fechar** estão na secção 9.

---

## 1. Auditoria do produto (estado real no código)

### 1.1 Funcionalidades existentes e acesso atual

| Área | Funcionalidade | Onde está | Acesso hoje |
|---|---|---|---|
| Força | Registo de séries, cargas, RIR, drop-set, modo foco/lista, troca de exercício | `src/components/ActiveWorkout.jsx`, `src/components/workout/*` | Grátis |
| Força | Sobrecarga progressiva e prescrição da próxima sessão | `src/utils/strengthMetrics.js`, `src/engine/prescription.js` | Grátis |
| Força | Plano a partir do perfil (nível, objetivo, equipamento, lesões) | `src/data/planFromProfile.js`, `src/engine/*` | Grátis |
| Força | **Mesociclo de 5 semanas** com RIR alvo e deload planeado/reativo | `src/utils/mesocycleState.js`, `src/engine/deload.js`, gate em `WeeklyDashboard.jsx:64` e `ActiveWorkout.jsx:90` | **PRO** (ou teste) |
| Força | Blocos de treino e cartão de relatório do bloco | `src/utils/trainingBlocks.js`, `src/utils/blockReportCard.js` | Grátis |
| Força | Evolução de força e 1RM estimado por região | `src/components/profile/StrengthEvolution.jsx`, `src/utils/strengthEvolution.js` | Grátis, histórico completo |
| Força | Treinos personalizados | `src/components/CustomWorkoutsHub.jsx` | Grátis, sem limite |
| Força | Vídeo de cada exercício offline (474 vídeos no bundle) | `public/exercise-videos/`, `src/services/videoPrecache.js` | Grátis |
| Recuperação | Mapa de recuperação muscular (semáforo) | `src/components/MuscleRecoveryMap.jsx`, `src/utils/muscleFatigue.js` | Grátis |
| Recuperação | Prontidão diária (sono, HRV, FC repouso, check-in subjetivo) | `src/components/DailyBriefing.jsx`, `wearableManager.js` | Grátis |
| Recuperação | ACWR (carga aguda vs crónica, inclui corrida e futebol) | `src/utils/workloadAcwr.js` | Grátis |
| Recuperação | Reorganizar semana após treino falhado | `src/utils/weekReschedule.js` | Grátis |
| Corrida | GPS em segundo plano, buffer nativo, auto-pausa, parciais | `src/components/RunningHub.jsx`, plugin nativo | Grátis |
| Corrida | Voz guiada (Z2, limiar, intervalados, longão) com ducking | `src/utils/speech.js` | Grátis |
| Corrida | Planos de prova 5K a maratona | `src/utils/runPlan.js`, `src/components/running/RacePlanSection.jsx` | Grátis |
| Corrida | Pace Heatmap, recordes, meta semanal, ghost pacer | `RunningMap.jsx`, `runRecords.js`, `ghostPacer.js` | Grátis |
| Corrida | Mapa offline (cache de azulejos, pré-carga da zona) | `src/components/running/mapTileCache.js` | Grátis |
| Futebol | Modo Futebol (MD no plano, sRPE no ACWR, prevenção) | `src/utils/football.js`, `FootballWeekCard.jsx` | Grátis |
| IA | AB Coach (chat que prescreve treino validado pelo motor) | `supabase/functions/ab-coach`, `AICoachModal.jsx` | Grátis 5/dia, PRO 50/dia |
| IA | Narrativa pós-treino ("análises") | `coachInsightsService.js` (`kind: 'narrative'`) | Grátis 3/dia, PRO 10/dia |
| Wearables | Apple Health (leitura e escrita), WHOOP, Garmin, Fitbit, Strava | `src/services/wearables/*` | Grátis |
| Social | Clube: feed, Respect, ranking semanal, duelos, desafio mensal, DMs | `src/components/social/*` | Grátis |
| Social | Cartões de partilha (treino, corrida, atleta 3D, marcos) | `src/utils/*Card.js`, `src/components/share/*` | Grátis |
| Hábito | Sequência (chama), marcos, badges, hidratação | `streak.js`, `badgeRules.js`, `HydrationStrip.jsx` | Grátis |
| Hábito | **Escudo de sequência** (1 falha por semana não quebra a chama) | `App.jsx:352`, `streakShield.js` | **PRO** |
| Estatuto | **Selo azul** ("Selo Respect · Membro PRO") | `userVerification.js:isAthleteVerified`, `VerifiedBadge.jsx` | **PRO** |
| Dados | Exportação e importação | `DataPortabilityCard.jsx`, `dataPortability.js` | Grátis |
| Dados | Resumo semanal por e-mail | `supabase/functions/weekly-recap` | Grátis |
| B2B2C | Trainer Hub (grátis até 3 alunos, ilimitado pago) | `src/components/trainer/*`, migration `20261208` | Plano Trainer |
| B2B2C | Aluno que entra com código do PT ganha 14 dias de PRO | `redeem_trainer_invite_code`, `trial_ends_at` | Teste automático |

### 1.2 Onde estão os gates

| Gate | Ficheiro | Observação |
|---|---|---|
| `canAccessFeature('mesocycles')` | `WeeklyDashboard.jsx:64`, `ActiveWorkout.jsx:90` | Único uso real de `canAccessFeature`. |
| `PRO_FEATURES` | `src/utils/userVerification.js:30` | Lista `coach_unlimited`, `wearable_autoreg`, `advanced_analytics`, `ghost_pacer_pro`, mas **nenhuma destas quatro é verificada em lado nenhum**. São gates fantasma. |
| Quota do Coach | `consume_ab_coach_quota` (versão em vigor: `20261210_prelaunch_security_perf_hardening.sql:73`) | Chat 5/50, narrativa 3/10, 20 pedidos/hora para todos. PRO inclui teste ativo. |
| Escudo de sequência | `App.jsx:352`, `Header.jsx:82`, `nativeReminders.js:57` | Silencioso: o gratuito nunca sabe que existe. |
| Selo azul | `isAthleteVerified` devolve `true` para qualquer PRO | Mistura "verificado" com "pagante". |
| Wearables | `wearableManager.js` | **Sem gate.** |

### 1.3 Pontos de entrada no paywall (`ProUpgradeSheet`)

| Gatilho | Ficheiro | Quem o vê |
|---|---|---|
| Fadiga detetada (deload ou ACWR alto) | `valueMoment.js` + `WeeklyDashboard.jsx:623` | Gratuito com conta, quando há sinais. Silêncio de 7 dias. |
| Quota do Coach esgotada | `CoachChatMessage.jsx:68` | Gratuito ao 6.º pedido do dia. |
| Teste a acabar / acabado | `WeeklyDashboard.jsx:311` | Só quem teve teste (alunos de PT). |
| Plano Personal Trainer | `SidebarDrawer.jsx:547`, `TrainerPlanBar.jsx` | Abre a folha em modo `trainer`, não PRO. |

Não há mais nenhum. A razão `mesocycles` (título por omissão "O mesociclo faz parte do PRO") nunca é usada: um gratuito com perfil simplesmente não recebe os parâmetros do mesociclo, sem aviso.

### 1.4 Custo marginal real

**AB Coach (Gemini).** Modelo por omissão `gemini-2.5-flash-lite` (`ab-coach/index.ts:632`). Cada chamada envia o prompt de sistema com o **catálogo completo de exercícios** (`catalog.ts`, cerca de 70 KB de texto) mais a lista de IDs permitidos como `enum` no schema, as últimas 10 mensagens e o contexto de treino. Estimativa: cerca de 25 mil tokens de entrada e 600 a 1000 de saída.

| | Cálculo | Custo |
|---|---|---|
| Por chamada | 25k x 0,10 USD/M + 0,8k x 0,40 USD/M | **~0,0028 USD** |
| Gratuito típico (12 narrativas + 6 chats/mês) | 18 x 0,0028 | ~0,05 USD/mês |
| Gratuito no teto (5 + 3 por dia, 30 dias) | 240 x 0,0028 | ~0,67 USD/mês |
| PRO típico (2 chats/dia + narrativas) | ~80 x 0,0028 | ~0,22 USD/mês |
| PRO no teto (50 + 10 por dia, 30 dias) | 1800 x 0,0028 | **~5,0 USD/mês** |

Leitura: o utilizador gratuito custa praticamente zero em IA; o custo nunca foi a razão para limitar o Coach. O risco está no outro lado: um PRO que use o teto todos os dias custa mais do que paga a 3,99 EUR. Três correções baratas (Fase 1/2): filtrar o catálogo do prompt pelos `allowedIds` que o motor já calcula (provável corte de 50 a 70% dos tokens), usar cache de contexto do Gemini para o bloco fixo do prompt (leitura em cache cerca de 10x mais barata), e baixar o teto PRO para "uso justo" de 30 chats/dia.

**Fotos e armazenamento.** Avatares e fotos de posts vão para Supabase Storage público (`socialService.js:193,362`); fotos de avaliação do PT em bucket privado com URLs assinados (`assessmentService.js`). O portfólio corporal fica no aparelho (`bodyPortfolio.js`). Vídeos de exercícios vão dentro da app (zero tráfego no iOS). Custo marginal por utilizador: desprezável dentro da quota incluída no plano Supabase. Não é argumento de packaging.

**Sync e GPS.** Linhas em Postgres e percursos simplificados. Desprezável.

**Mapas.** Os azulejos vêm de `tile.openstreetmap.org` e de `server.arcgisonline.com` (`RunningMap.jsx:31-62`), e a funcionalidade nova pré-carrega a zona para uso offline. A política de uso dos azulejos da OSM desencoraja pré-carga em massa e os mapas base da Esri têm termos próprios para uso comercial. A confirmar nos termos de cada um; **não pôr o mapa offline atrás do PRO** (seria cobrar por um recurso de terceiros) até haver um fornecedor comercial (MapTiler, Stadia, Mapbox).

---

## 2. Diagnóstico

### 2.1 Porque é que quem adora a app quase não tem motivo para assinar

1. **O valor está todo do lado grátis.** O utilizador que corre com plano de meia maratona e voz guiada, vê o mapa de recuperação, a prontidão do Apple Health, a evolução de 1RM e o ACWR, já tem mais do que o Runna e o Fitbod dão a pagar. O que fica do lado PRO é invisível (mesociclo, escudo) ou cosmético (selo).
2. **O mesociclo não é percebido como "coisa".** Para um gratuito, o plano parece completo; não há nada riscado, nenhuma semana 2/5, nenhum "deload sugerido mas bloqueado". Ninguém deseja o que nunca viu.
3. **O selo está sozinho e mal exposto.** `PRO_BENEFITS[0]` vende "Selo Respect", que tem o mesmo nome da reação do Clube ("Respect") e quase só aparece no próprio perfil. O estatuto vende (decisão do dono: o selo continua PRO), mas só se os outros o virem e se vier acompanhado de valor de treino; e tem de ser visualmente diferente do selo de PT verificado por CREF.
4. **A quota do Coach nunca morde.** 5 mensagens por dia é mais do que quase toda a gente usa; a paywall do Coach quase não dispara.
5. **Não há porta.** Mesmo quem quer pagar não encontra onde (secção 1.3).
6. **O teste só existe para alunos de PT** (fora do checkout Stripe na web). No iOS depende de uma oferta introdutória que ainda não está configurada na App Store Connect, e a folha nativa nem a menciona.

### 2.2 O que é grátis com perceção de valor altíssima vs. o que deve ficar sempre grátis

**Valor alto que concorrentes cobram (candidatos a PRO, total ou parcial):**

| Funcionalidade | Quem cobra por isto | Proposta |
|---|---|---|
| Planos de prova (meia e maratona) com sessões guiadas | Runna (19,99 USD/mês), Strava+Runna | 5K/10K grátis; meia/maratona PRO |
| Sessões estruturadas por voz (limiar, intervalados) | Runna, NRC (grátis, mas a marca é Nike) | Z2 e corrida livre grátis; estruturadas PRO |
| Mesociclo adaptativo, autorregulação por prontidão | Fitbod (15,99 USD/mês) | PRO (já é) e tornar visível |
| Histórico longo de força, 1RM por exercício, previsões | Hevy Pro, Strong Pro | 8 semanas grátis; completo + previsões PRO |
| Análise de recuperação e carga (ACWR em detalhe, tendência) | Whoop (hardware + subscrição) | Estado de hoje grátis; tendência, previsão e ajuste automático PRO |
| Coach IA com contexto do histórico | Fitbod, Ladder | Prova grátis; uso diário PRO |

**Deve ficar SEMPRE grátis (motor de aquisição, hábito e viral):**

- Registo ilimitado de treinos de força e corridas GPS, incluindo segundo plano, voz básica de parciais e mapa.
- Plano semanal básico gerado pelo perfil e sobrecarga progressiva sessão a sessão (é o "aha" do primeiro treino).
- Mapa de recuperação de hoje (é o ecrã mais partilhável e diferenciador da loja).
- Clube completo, Respect, ranking, duelos, desafio mensal, cartões de partilha. Cada barreira aqui corta o crescimento orgânico.
- Sequência e marcos (o escudo pode ser PRO, a chama não).
- Apple Health e wearables como fonte de dados (cobrar a ligação irrita; cobrar a *inteligência* sobre os dados não).
- Exportação dos próprios dados (também é obrigação do RGPD, art. 20.º).
- Vídeos dos exercícios (a licença CC BY do dataset exige crédito; não cobrar acesso ao conteúdo de terceiros).
- Mapa offline (ver 1.4).

### 2.3 Preço

**Concorrência (EUA, fontes na secção 8; confirmar por país):**

| App | Mensal | Anual | Posição |
|---|---|---|---|
| Hevy Pro | 2,99 USD (BR R$ 12,90) | 23,99 USD (BR R$ 99,90) | Registo de força |
| Garmin Connect+ | 6,99 USD | 69,99 USD | Insights sobre dados do relógio |
| Strava | 11,99 USD | 79,99 USD | Social e análise de corrida |
| Fitbod | 15,99 USD | 95,99 USD | Plano de força adaptativo |
| Runna | 19,99 USD | 119,99 USD | Planos de corrida |
| AB Fitness hoje | 3,99 EUR | 39,99 EUR (App Store) | Força + corrida + recuperação + IA |

**Discussão.** A primeira proposta (6,99 EUR) foi revista com o dono. O argumento dele é válido para uma marca nova: sem avaliações nem notoriedade a confiança é baixa, e abaixo de 5 EUR a decisão é leve e por impulso. O contraponto também fica registado: a dependência vem do hábito e não do preço, e a alavanca de impulso mais forte é a entrada sem custo (7 dias grátis), não um preço baixo para sempre. A proposta final junta as duas coisas.

**Preço final proposto:**

| Mercado | Mensal | Anual | Entrada |
|---|---|---|---|
| Portugal/UE | 4,99 EUR | 34,99 EUR (2,92 EUR/mês, poupa 42%) | 7 dias grátis no anual |
| Brasil | R$ 14,90 | R$ 99,90 | 7 dias grátis no anual |
| Resto | 5,99 USD | 39,99 USD | 7 dias grátis no anual |

**Receita líquida (estimativa).** Pressupostos: Apple 15% (Small Business Program) sobre o preço sem impostos; IVA 23% em Portugal; Brasil com cerca de 13% de impostos retidos (confirmar no relatório de vendas); EUA sem imposto no preço; Stripe web UE cerca de 1,5% + 0,25 EUR + 0,7% Billing; 1 EUR = 6 BRL indicativo.

| Plano | Líquido/mês App Store | Líquido/mês web |
|---|---|---|
| 4,99 EUR mensal | 3,45 EUR | 3,70 EUR |
| 34,99 EUR anual | 2,02 EUR | 2,29 EUR |
| R$ 14,90 mensal | R$ 11,00 (~1,84 EUR) | n/d |
| R$ 99,90 anual | R$ 6,15 (~1,03 EUR) | n/d |
| 5,99 USD mensal | 5,09 USD | 5,50 USD |
| 39,99 USD anual | 2,83 USD | 3,10 USD |

Custo de IA de um PRO típico hoje: ~0,20 EUR/mês, o que no anual brasileiro chega a ~20% da receita líquida. **Filtrar o catálogo do prompt do Coach (secção 1.4) é obrigatório antes de escalar no Brasil**; com o corte estimado de 50 a 70% fica abaixo de 10%.

**Regras:** subscritores atuais mantêm o preço; o RevenueCat Experiments testa 4,99 vs 5,99 EUR quando houver volume (baixar é fácil, subir é que custa); oferta vitalícia só depois de o mix anual estabilizar (o custo de IA é recorrente).

---

## 3. Nova arquitetura Free vs. PRO

**Frase memorável:**
- **AB Fitness (grátis):** regista tudo, treina todos os dias, partilha com o Clube.
- **AB Fitness PRO:** o plano que se ajusta a ti. Sabe quando forçar, quando aliviar, o que comer e quanto vais render na prova.

**Princípios (aprendidos com a concorrência, ver `docs/PESQUISA_CONCORRENCIA_PRO.md`):**
1. Nunca tirar o registo. Garmin e Strava levaram com a revolta quando cobraram o que era grátis.
2. Limitar profundidade, não uso (modelo Hevy: 4 rotinas, 3 meses de gráficos).
3. Cobrar a decisão (plano adaptativo, quanto treinar hoje), não o dado.
4. Segurança é sempre grátis (a Strava passou a localização ao vivo para grátis).
5. Vender o resultado, não "IA": só ~10% das pessoas preferem orientação de IA a um treinador humano (Les Mills 2026).

### 3.A Rebalanceamento do que já existe

| Funcionalidade | Hoje | Proposta | Justificação | Risco |
|---|---|---|---|---|
| Registo de força e corrida, GPS | Grátis | Grátis | Hábito e funil | Nenhum |
| Plano semanal pelo perfil + progressão sessão a sessão | Grátis | Grátis | "Aha" do 1.º treino | Nenhum |
| Treinos extra gerados (Coach ou motor: "30 min", "só halteres", "hotel") | Coach 5/dia grátis | Grátis 3/mês; PRO à vontade | Medida simples de valor (ideia do dono); o plano base nunca é limitado | Baixo |
| Refazer o plano ao mudar de objetivo ou equipamento | Grátis | PRO | Personalização contínua | Baixo |
| Mudar lesões ou dores e regenerar o plano | Grátis | **Grátis sempre** | Segurança | Nenhum |
| Treinos personalizados | Ilimitados | Grátis até 4; PRO ilimitado (quem já tem mais mantém todos) | Modelo Hevy, aceite pelo mercado | Baixo |
| Mesociclo, RIR por semana, deload | PRO invisível | PRO visível: "Semana 1 de 5" e deload previsto mostrados ao gratuito, semana 2+ em prévia | Desejo nasce de ver o que falta | Baixo |
| Deload reativo (fadiga) | PRO, paywall de valor | PRO com prévia real da semana ajustada | Maior dor, maior confiança | Baixo |
| Evolução de força / 1RM | Grátis, completo | Grátis 3 meses; PRO completo, gráfico por exercício, volume por músculo, previsão | Modelo Hevy | Médio: nada se apaga; utilizadores atuais ficam com tudo 90 dias |
| Fotos e medidas (portfólio) | Grátis | Grátis registar; PRO comparador lado a lado e linha do tempo | Registo grátis, análise PRO | Baixo |
| Mapa de recuperação | Grátis | Grátis o de hoje; PRO a previsão "pronto em 18 h" | O mapa é o anúncio da app | Baixo |
| Prontidão diária | Grátis | Grátis o número; PRO a autorregulação e a linha de base pessoal | Dado grátis, decisão PRO | Baixo |
| ACWR | Grátis | Grátis o estado; PRO gráfico 28 dias e ajuste automático | Medo de lesão é motivador honesto | Baixo |
| Planos de prova | Grátis | 5K/10K grátis; meia/maratona PRO (semana 1 em prévia; planos iniciados mantidos) | Núcleo pago do Runna | Médio |
| Voz guiada | Grátis | Parciais e Z2 grátis; limiar, intervalados e longão PRO | Produto pago do Runna | Baixo |
| Pace Heatmap, recordes, ghost pacer, mapa offline | Grátis | Grátis | Viral, hábito, licença dos azulejos | Nenhum |
| Modo Futebol | Grátis | Grátis o plano à volta do jogo; PRO o ajuste automático pós-jogo | Nicho de alta intenção | Baixo |
| Blocos de treino | Grátis | Grátis criar; PRO relatório antes/depois | Fecho de bloco é momento de reflexão | Baixo |
| AB Coach chat | 5/dia | Grátis 3/semana com contador; PRO 30/dia (uso justo) | 5/dia nunca morde | Médio |
| Narrativa pós-treino | 3/dia IA | Grátis por regras (`getFallbackNarrative`); PRO IA com contexto | Custo zero no grátis | Baixo |
| Escudo de sequência | PRO silencioso | PRO anunciado no momento do risco | Aversão à perda | Médio |
| **Selo** | PRO ("Selo Respect") | **PRO, mantido por decisão do dono** e visível no feed, ranking, duelos, cartão e imagens partilhadas. Renomear para "Selo PRO" (choca com o Respect do Clube) e manter visualmente diferente do selo de PT verificado por CREF | Estatuto vende (Meta Verified, X Premium); só vende se os outros o virem | Baixo |
| Temas do cartão (16) | Grátis | 6 grátis, 10 PRO, mais cartão animado PRO | Estatuto sem bloquear partilha | Baixo |
| Desafios do Clube | Desafio mensal grátis | Entrar grátis; criar desafio privado PRO | Quem cria convida: alimenta o viral | Baixo |
| Wearables e Apple Health | Grátis | Grátis | Fonte de dados | Nenhum |
| Exportação | Grátis | Grátis | RGPD | Nenhum |

Limpeza técnica: substituir os quatro gates fantasma de `PRO_FEATURES` por chaves reais e testadas (`mesocycles`, `extra_generated_workouts`, `plan_regenerate`, `custom_workouts_unlimited`, `strength_history_full`, `body_compare`, `race_plans_long`, `structured_voice`, `acwr_detail`, `readiness_autoreg`, `coach_daily`, `streak_shield`, `card_themes_pro`, `private_challenges`, `block_report`, `nutrition_smart`).

### 3.B Funcionalidades novas

A tese defensável: **ninguém junta força, corrida, recuperação e nutrição num só modelo de carga.** O Runna não sabe que fizeste agachamento pesado ontem; o Fitbod não sabe que tens tiradas amanhã; o Whoop sabe que estás cansado mas não muda o treino; a MacroFactor mantém nutrição e treino em apps separadas.

| # | Funcionalidade | Plano | O que faz | Esforço | Base existente |
|---|---|---|---|---|---|
| 1 | **Pausar plano por lesão ou doença** | Grátis | Pausa, protege a zona lesionada e retoma sem perder o mesociclo | Baixo | perfil de lesões, `mesocycleState.js` |
| 2 | **Regresso guiado pós-lesão** | PRO | 2 a 4 semanas progressivas adaptadas à zona e à gravidade, com aviso médico | Médio | `avisoMedico.js`, motor |
| 3 | **"Hoje, ajustado"** | PRO | Um porquê legível por cada ajuste ("-10% no agachamento: prontidão 58 e longão ontem") | Médio | `deload.js`, `muscleFatigue.js`, `workloadAcwr.js` |
| 4 | **Relatório semanal do atleta** | Grátis 3 números; PRO análise e "próxima semana" | Domingo, na app e por e-mail; 1 chamada IA por semana | Baixo/médio | `weekly-recap`, Resend |
| 5 | **Previsões** | PRO | Tempo de prova (Riegel) e 1RM a 8 semanas | Baixo | `runRecords.js`, `strengthEvolution.js` |
| 6 | **Deteção de platô** | PRO | 3 sessões sem progresso: troca de variação ou faixa de reps | Médio | `strengthMetrics.js` |
| 7 | **Diário de hábitos ligado ao rendimento** | PRO | Etiquetas (álcool, stress, sono curto, viagem) e o efeito no treino após 4 semanas | Médio | `readinessLog.js` |
| 8 | **Ritmos de corrida que recalibram** | PRO | Ritmos alvo pelas últimas corridas e pela prontidão | Médio | `runPlan.js` |
| 9 | **Guarda de interferência força-corrida-futebol** | PRO | Afasta pernas pesadas de intervalados, longão e jogo, e explica | Médio | `applyLegFatigueProtection` |
| 10 | **Localização ao vivo por segurança** | Grátis | Partilhar o percurso com até 3 contactos | Médio | GPS nativo |
| 11 | **Nutrição de atleta** | Ver secção 4 | | Alto | `hydration.js` |
| 12 | **Apple Watch** | Ver secção 5 | | Alto | Live Activities |

### 3.C Os 6 pilares do PRO (como se vende)

1. **Plano que se ajusta a ti:** mesociclo e deload, "Hoje, ajustado", regresso guiado pós-lesão, deteção de platô, treinos extra gerados à vontade, refazer o plano.
2. **Evolução completa:** histórico sem limite, gráfico por exercício, previsões de 1RM e de prova, comparador de fotos e medidas, relatórios semanal e de bloco.
3. **Corrida com plano:** meia e maratona, sessões estruturadas por voz, ritmos que recalibram.
4. **Recuperação de atleta:** prontidão calibrada, diário de hábitos, carga em detalhe, previsão de recuperação.
5. **Nutrição de atleta:** metas que mudam com o treino do dia, registo por foto, gasto adaptativo, nutrição de prova (secção 4).
6. **Estatuto e Clube:** Selo PRO em todo o lado, temas exclusivos e cartão animado, desafios privados, AB Coach diário.

**Grátis para sempre:** registo ilimitado de força e corrida com GPS, plano semanal gerado pelo perfil com progressão, 3 meses de evolução, mapa de recuperação e prontidão de hoje, pausar o plano e proteger uma lesão, registo de nutrição manual e por código de barras, Clube, Respect, ranking, duelos e desafios, cartões de partilha, wearables, exportação, localização ao vivo por segurança.

### 3.D Paywall, momento de valor e copy

**Porta permanente (v1.0, obrigatória):** linha "AB Fitness PRO" no Perfil > Definições e no menu lateral, acima de "Sou Personal Trainer". PRO vê "Gerir subscrição". Notas de revisão corrigidas e conta demo gratuita adicional (ou instrução para ver os planos com a conta PRO).

**Seis gatilhos contextuais com dados reais:**

| # | Momento | O que mostra | CTA |
|---|---|---|---|
| 1 | Fadiga detetada (existe) | Semana atual e semana ajustada com as cargas reais | "Aplicar ajuste" |
| 2 | 1.º recorde ou 3.ª sessão do mesmo exercício | Curva de 1RM real e previsão a 8 semanas desfocada | "Ver a tua previsão" |
| 3 | 3.ª corrida ou fim de plano 5K/10K | "Pelo teu ritmo, a meia em 1:52"; semana 1 aberta | "Preparar a meia" |
| 4 | Domingo, relatório semanal | 3 números grátis; "próxima semana" em prévia | "Ver o plano da semana" |
| 5 | Chama em risco | "O escudo PRO protegeria hoje a tua chama de 23 dias" | "Proteger a chama" |
| 6 | 4.º treino personalizado ou 4.º treino extra gerado no mês | O treino que a pessoa quer, pronto, em prévia | "Gerar à vontade" |

**Cadência:** nunca durante treino ou corrida; nunca antes da 3.ª sessão; um soft paywall a cada 72 h no máximo; "Agora não" de 7 dias por gatilho (generalizar `valueMoment.js` para `paywallCadence.js`); gatilhos como cartão no painel, nunca modal ao abrir.

**`ProUpgradeSheet` reescrito:**
- **Título:** "Treina com um plano que se ajusta a ti". **Subtítulo:** "Força, corrida, recuperação e nutrição a decidir juntas o teu dia."
- **Benefícios (resultado, sem jargão):**
  1. "O plano ajusta carga e volume ao teu cansaço e guia-te no regresso depois de uma lesão."
  2. "Planos de meia e maratona com sessões por voz que mudam de ritmo contigo."
  3. "A tua evolução completa, com previsão do teu 1RM e do tempo de prova."
  4. "Selo PRO no teu perfil, no Clube e em tudo o que partilhas."
  5. "AB Coach todos os dias e um relatório semanal com o que fazer a seguir."
- **Planos:** anual pré-selecionado, "34,99 EUR por ano" em destaque, "2,92 EUR/mês" e "Poupa 42%" secundários; mensal "4,99 EUR por mês". Na App Store o preço vem do `priceString` e a poupança dos dois produtos nativos.
- **CTA:** "Começar 7 dias grátis" (elegível) ou "Assinar PRO".
- **Linha legal (3.1.2(c)):** "7 dias grátis, depois 34,99 EUR por ano. Renova automaticamente; cancela até 24 horas antes do fim do período nas Definições da conta Apple." Termos (EULA), Privacidade e Restaurar compras (já existem).
- **Títulos por contexto:** `plan_adjusted`, `forecast`, `race_plan`, `weekly_report`, `streak_shield`, `coach_limit`, `extra_workouts`, `nutrition`.

**Conformidade App Store:** 3.1.1 (só IAP na app, já cumprido), 3.1.2(a) (valor contínuo), 3.1.2(c) (preço faturado em destaque, condições do teste), 2.3.2 (descrição da loja tem de dizer o que é PRO; hoje lista o mesociclo sem o dizer), 2.3.1 (não prometer Garmin, Fitbit e Strava enquanto não estiverem configurados), 2.1 (o revisor tem de encontrar a compra).

**Confiança como diferenciador (as reclamações mais comuns dos concorrentes são cobrança e cancelamento):** notificação própria no dia 5 do teste, "cancelar" explicado na folha, nunca perder dados, exportação livre.

### 3.E B2C e B2B2C (Trainer Hub)

- **Aluno de PT:** 14 dias de PRO ao entrar com o código (existe). No dia 10, "O que o PRO fez por ti" com números reais; no dia 14, primeiro ano a 24,99 EUR (oferta promocional da App Store ou cupão Stripe). O programa do PT nunca é bloqueado (3.1.3(d)).
- **PT no plano ilimitado:** pode incluir PRO aos alunos ativos enquanto estão vinculados. Quando o aluno sai: "Mantém o teu PRO por 2,92 EUR/mês".
- **Fase 3:** nutricionistas no Hub com selo verificado por CRN (mesmo modelo do CREF).
- **Atribuição:** `trial_source` (`trainer`, `store_intro`, `vip`) para medir conversão por origem.

---

## 4. Nutrição de atleta

### 4.1 Vale a pena?

Sim, com uma condição: **feita estreita e excelente, não larga.** É o pedido de "uma só app" mais forte (utilizadores Whoop pedem integração com a MacroFactor para não registar duas vezes; a própria MacroFactor mantém treino e nutrição separados) e é a peça que fecha o ciclo treino, recuperação, lesão e nutrição que nenhum concorrente junta.

Riscos a respeitar:
- **É um produto em si.** O MyFitnessPal e a MacroFactor são empresas inteiras. Tentar copiar um contador de calorias completo atrasa tudo o resto.
- **A base de alimentos é o que o utilizador julga.** Alimentos portugueses e brasileiros mal descritos matam a confiança.
- **Registar comida cansa.** A retenção de diários alimentares é baixa; o desenho tem de minimizar toques.
- **Saúde e segurança.** Metas muito baixas, utilizadores com historial de distúrbios alimentares e menores exigem cuidado.

### 4.2 O que fazer diferente: nutrição que sabe o que treinaste

| Peça | O que faz | Plano |
|---|---|---|
| Metas do dia pelo perfil | Calorias, proteína (faixa de 1,6 a 2,2 g/kg usada na literatura de hipertrofia) e água, a partir do peso, objetivo e nível | Grátis |
| Registo rápido | "Proteína feita?" com um toque, refeições recentes e favoritas, código de barras (Open Food Facts), base local (TACO no Brasil, tabela do INSA em Portugal, USDA FoodData Central) | Grátis |
| Ler e escrever no Apple Health | Quem já usa outra app de nutrição vê os dados entrar sem nada fazer; a AB Fitness escreve o que regista | Grátis |
| **Metas que mudam com o treino** | Dia de pernas ou longão: mais hidratos; descanso: menos; proteína constante. Usa o plano do dia e as calorias das corridas | PRO |
| **Registo por foto** | Gemini com imagem estima alimentos e porções; o utilizador confirma; macros vêm da base local. Custo por foto na ordem das décimas de cêntimo | PRO (3 por semana no grátis para provar) |
| **Gasto adaptativo** | Tendência do peso contra o que comeste estima o gasto real e corrige as metas a cada semana (o que fez a fama da MacroFactor) | PRO |
| **Nutrição de prova** | Plano de hidratos e géis por hora para longões e para o dia da prova, ligado ao plano de corrida | PRO |
| **Nutrição na recuperação** | Relatório semanal e Coach sabem que a proteína ficou abaixo da meta numa semana de volume alto e dizem-no | PRO |

### 4.3 Segurança

- Metas nunca abaixo de um mínimo seguro; défices agressivos bloqueados.
- Sinal de alerta quando a ingestão está muito baixa para o volume de treino, com sugestão de profissional.
- "Modo só proteína", sem calorias à vista, para quem não quer contar.
- Sem linguagem de "dieta" ou de culpa; integrar no aviso médico existente; rever a classificação etária.
- Licenças das bases a confirmar antes de usar: Open Food Facts (ODbL, com atribuição), TACO e INSA (termos de reutilização); USDA FoodData Central é domínio público.

### 4.4 Fases

| Fase | Entrega | Esforço |
|---|---|---|
| N1 (v1.2) | Metas do dia, check de proteína e água (junta a hidratação que já existe numa área "Nutrição"), leitura do Apple Health | ~2 semanas |
| N2 (v1.2) | Diário com base local, código de barras, favoritas, escrita no Apple Health | 3 a 4 semanas |
| N3 (v1.3) | Foto com IA, metas por dia de treino, gasto adaptativo, nutrição de prova, ligação ao Coach e ao relatório | 3 a 4 semanas |

---

## 5. Apple Watch e wearables

### 5.1 Apple Watch

O Capacitor não gera apps de relógio: é preciso um alvo watchOS nativo (SwiftUI) no projeto `ios/`, `WatchConnectivity` para falar com o iPhone e `HKWorkoutSession` para a frequência cardíaca ao vivo. Precisa de um Apple Watch real para testar.

**MVP (v1.3, 4 a 6 semanas):** treino do dia no pulso, marcar série com peso e reps já preenchidos pelo motor, descanso com háptico, FC ao vivo, iniciar e parar corrida, resumo no fim.

**Plano:** o registo no relógio fica grátis (é registo, e é o que mais segura quem treina força e corre; o Hevy também o dá grátis). PRO: complicações com a prontidão e com "Hoje, ajustado", e o ajuste automático da carga visível no pulso.

### 5.2 Estado dos wearables (verificado em 2026-12-05)

- **WHOOP:** chave real configurada (`VITE_WHOOP_CLIENT_ID` no `.env.local`).
- **Fitbit, Garmin, Strava:** o `.env` tem valores de exemplo nas três chaves `VITE_*_CLIENT_ID`. O código só esconde os botões na app iOS quando a chave está vazia (`WearablesModal.jsx:484,596,708`), por isso **hoje aparecem e falham**. Antes da submissão: apagar ou deixar vazias essas três linhas no `.env` (ou configurar as integrações) e tirar Garmin, Fitbit e Strava da descrição da loja até funcionarem.
- **Apple Health:** funciona e é a ligação principal no iOS.

---

## 6. Plano de execução

### Fase 1: v1.0 / v1.0.1

Bloqueia a submissão:
1. Porta permanente "AB Fitness PRO" (Perfil > Definições e menu lateral).
2. Notas de revisão corrigidas e conta demo gratuita adicional.
3. Chaves de exemplo da Fitbit, Garmin e Strava fora do `.env`; descrição da loja só com WHOOP e Apple Health; secção "AB FITNESS PRO" na descrição (2.3.2).
4. Folha nativa a mostrar o teste e a poupança anual com os preços nativos.

v1.0.1 (1 a 2 semanas):
5. Preços novos (App Store Connect, Stripe EUR/BRL, RevenueCat) e oferta de 7 dias no anual; subscritores atuais mantêm o preço.
6. Nova copy do `ProUpgradeSheet`, Selo PRO renomeado e visível em todo o Clube, 10 temas PRO.
7. Limites de profundidade: 3 meses de evolução, 4 treinos personalizados, 3 treinos extra gerados por mês, Coach 3/semana, PRO 30/dia, narrativa grátis por regras.
8. Gates com prévia: mesociclo visível, meia/maratona e voz estruturada PRO.
9. **Pausar plano por lesão ou doença (grátis).**
10. `PRO_FEATURES` limpo e testado; `paywallCadence.js`.
11. Instrumentação: `paywall_view{reason}`, `paywall_dismiss`, `trial_start{source}`, `purchase{plan}`, `restore`, numa tabela `funnel_events` no Supabase (sem SDK de terceiros).
12. Prompt do Coach com catálogo filtrado pelos `allowedIds`.

### Fase 2: v1.1 (2 a 4 semanas após o lançamento)

1. "Hoje, ajustado".
2. Relatório semanal na app e no e-mail.
3. Previsões de prova e de 1RM.
4. Regresso guiado pós-lesão e deteção de platô.
5. Oferta de fim de teste para alunos de PT e "O que o PRO fez por ti".
6. Cache de contexto do Gemini.

**Métricas** (linha de base nas primeiras 4 semanas, depois rever):

| Métrica | Meta inicial |
|---|---|
| Utilizadores ativos que veem pelo menos 1 paywall por semana | 25 a 40% |
| Paywall para teste | 8 a 15% |
| Teste para pago (anual) | 35 a 50% |
| Instalação para pago (D30) | 2 a 4% |
| Mix anual | acima de 60% |
| Retenção D7/D30 do gratuito | não pode cair (guarda-costas) |
| Partilhas por ativo semanal | não pode cair (guarda-costas) |

### Fase 3: v1.2

1. Nutrição N1 e N2.
2. Diário de hábitos, prontidão calibrada, comparador de fotos e medidas.
3. Desafios privados, localização ao vivo, cartão animado.
4. Ritmos que recalibram e guarda de interferência.
5. Configurar Strava (maior pedido dos corredores), depois Garmin.

### Fase 4: v1.3+

1. Nutrição N3 (foto, metas por treino, gasto adaptativo, nutrição de prova).
2. Apple Watch MVP.
3. Nutricionistas no Trainer Hub com selo CRN.
4. Família/Duo PRO, reconquista, preço de estudante, testes de preço por país.
5. Fornecedor de mapas comercial antes de qualquer benefício PRO de mapas.

---

## 7. Riscos e mitigação

| Risco | Mitigação |
|---|---|
| Utilizadores atuais perdem algo que usavam | Planos iniciados até ao fim; histórico nunca apagado e completo 90 dias para quem já usa; treinos personalizados existentes mantidos; aviso na app 7 dias antes |
| Paywalls a mais | Cadência de 72 h, nunca antes da 3.ª sessão, guarda-costas D7/D30 e partilhas |
| Rejeição da Apple | Porta permanente, notas corrigidas, conta demo gratuita, wearables sem chave escondidos, 2.3.1/2.3.2 na descrição |
| Selo PRO confundido com PT certificado | Nome e desenho diferentes do selo CREF |
| Margem no Brasil | Catálogo filtrado no prompt antes de escalar |
| Nutrição incha o projeto | Fases N1 a N3 depois de o PRO converter; nada de contador completo |
| Segurança alimentar e de lesão | Mínimos seguros, modo só proteína, regresso conservador, aviso médico |
| Licenças (azulejos, bases de alimentos) | Confirmar termos; não monetizar mapas offline sem fornecedor comercial |

---

## 8. O que não muda e fontes

**Não muda:** registo, GPS, Clube, partilha, mapa de recuperação de hoje, Apple Health, exportação, pausar o plano por lesão e a segurança na corrida ficam grátis para sempre. O programa do PT nunca é bloqueado. Sem publicidade nem rastreamento de terceiros.

**Fontes:** pesquisa completa e ligações em `docs/PESQUISA_CONCORRENCIA_PRO.md`. Preços: [Hevy](https://help.hevyapp.com/hc/en-us/articles/35119778922263-Hevy-Pro-Subscription-How-to-get-Pro-and-What-Does-It-Include), [Strava](https://strava.com/pricing), [Runna](https://runna.com/pricing), [Fitbod](https://www.sensai.fit/blog/fitness-app-pricing-free-tier-comparison), [Garmin Connect+](https://www.tomsguide.com/wellness/smartwatches/garmin-launches-a-paywall-here-are-all-the-premium-connect-features-that-will-cost-you-usd6-99-a-month), [Gemini 2.5 Flash-Lite](https://developers.googleblog.com/gemini-25-flash-lite-is-now-stable-and-generally-available/).

---

## 9. Decisões para aprovação

Já decidido pelo dono: **Selo de verificação continua a ser benefício PRO**; **nutrição entra no roadmap**.

**Decisão 1: Preço.** 4,99 EUR/mês e 34,99 EUR/ano (anual por omissão), R$ 14,90/R$ 99,90, 5,99/39,99 USD, com 7 dias grátis no anual, aplicados antes da submissão; subscritores atuais mantêm o preço.

**Decisão 2: Packaging (secção 3.A).** Limites de profundidade no grátis (3 meses de evolução, 4 treinos personalizados, 3 treinos extra gerados por mês, Coach 3/semana) e PRO com meia/maratona, voz estruturada, previsões, autorregulação e os 6 pilares. Registo, Clube, mapa de recuperação de hoje, pausa por lesão e wearables ficam grátis.

**Decisão 3: Teste e B2B2C.** 7 dias só no anual, 14 dias para alunos de PT, primeiro ano a 24,99 EUR no fim do teste do aluno, e PT ilimitado a poder incluir PRO aos alunos ativos.

**Decisão 4: Ordem do roadmap.** Conversão primeiro (Fases 1 e 2), nutrição N1/N2 na v1.2, nutrição N3 e Apple Watch na v1.3.
