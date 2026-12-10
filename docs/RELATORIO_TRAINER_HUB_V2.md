# Trainer Hub v2: relatório de 10/12/2026

Todos os P0 e P1 estão corrigidos no código, e o Hub, a ficha, a prescrição e a home do atleta foram redesenhados. Está em commits locais no ramo `i18n`, sem push. **Antes de publicar a app é preciso aplicar a migração 20261228**: sem ela, a nota, as etiquetas e a mensalidade continuam sem carregar (a ficha e as lesões já abrem).

Verificação final: 716 testes a passar, lint sem erros, build ok. Os dados fictícios não entram no build.

## 1. Aplicar a migração

Na raiz do projeto (a cópia serve para o CLI não ler o `.env`, que o faz falhar):

```bash
D=$(mktemp -d) && cp -R supabase "$D/" && cd "$D" && \
npx -y supabase@2 db query --linked --project-ref tegdtjmglvrvgerrtivx \
  -f supabase/migrations/20261228_trainer_hub_roster_reads.sql
```

- Não uses `db push`: as migrações antigas foram aplicadas à mão e não estão todas registadas.
- Pode ser aplicada já, com a versão atual da app em produção: só cria uma função e acrescenta colunas a outra.
- Foi ensaiada duas vezes seguidas num Postgres local com as tabelas necessárias. O PT lê só os seus vínculos ativos. Outro PT e o atleta recebem zero linhas. O `SELECT` direto do atleta a `private_notes` e `tags` continua recusado (42501). Sem sessão, as duas funções são recusadas.

**Depois de aplicar, confirma:** abre a ficha de um atleta com lesões e uma mensalidade configurada. Deves ver a nota, a mensalidade e as lesões na prescrição.

**Migrações locais que faltam em produção:**

| Migração | Efeito de faltar |
|---|---|
| `20261142_mesocycles.sql` | é a causa do 404 em `mesocycles` (B12) |
| `20261143_engine_p2_calibration_metrics.sql` | faltam as métricas de calibração do motor de treino |
| `20261228_trainer_hub_roster_reads.sql` | a deste trabalho |

A lista vem de comparar tabelas, colunas e funções. Não deteta diferenças em políticas, permissões ou no corpo das funções.

## 2. Problemas corrigidos

Caminhos a partir de `src/`. "Ecrã" quer dizer visto com dados fictícios.

| Item | Estado | Onde | Teste |
|---|---|---|---|
| A1 ficha com 403 | Corrigido, depende da migração | `services/trainerService.js:137` e `:321` | `trainerReads.test.js`, ensaio da migração |
| A2 mensalidades | Corrigido, depende da migração. Um só pedido para a lista | `services/trainerService.js:129`, `components/trainer/AthleteBillingHabitsPanel.jsx:271` | `trainerReads.test.js`, ecrã |
| A3 erros engolidos | Corrigido. Só "tabela não existe" conta como vazio | `services/trainerReadResult.js:8`, `hooks/useMyTrainer.js:36` | `trainerReads.test.js`, ecrã |
| A4 semana verde com 0 treinos | Corrigido | `components/trainer/WeekStrip.jsx:26` | `trainerHubUi.test.js`, ecrã |
| A5 alerta de ACWR | Ramo retirado | `components/trainer/trainerAnalytics.js:449` | `trainerPriority.test.js` |
| B1 rótulos e idioma | Corrigido em toda a pasta `trainer` | `components/trainer/WeekStrip.jsx:12`, `RosterPanel.jsx:54` | `trainerHubUi.test.js` |
| B2 duplo toque em Prescrever | Corrigido | `components/trainer/TrainerHubView.jsx:116` | Sem teste automático |
| B3 carregamento duplicado | Corrigido, com puxar para atualizar | `components/trainer/TrainerHubView.jsx:58`, `RosterPanel.jsx:50` | Ecrã |
| B4 linha inacessível | Corrigido. Dois botões lado a lado, com o motivo em texto | `components/trainer/RosterRow.jsx:46` | Árvore de acessibilidade |
| B5 alvos pequenos | Corrigido, 44 px | `components/trainer/` | Medido a 375, 390 e 1280 |
| B6 prioridade incoerente | Corrigido, uma só regra | `components/trainer/trainerAnalytics.js:449` | `trainerPriority.test.js` |
| B7 cabeçalho sempre vermelho | O bloco desapareceu. A cor está na linha de cada atleta | `components/trainer/RosterRow.jsx` | Ecrã |
| B8 texto do atleta ao PT | Corrigido: "Prescrito por ti" | `components/trainer/AthleteFeedback.jsx:134` | Ecrã |
| B9 texto do PT ao atleta | Corrigido, por papel | `components/trainer/TrainerChatSheet.jsx:180` | Ecrã |
| B10 dois CTAs brancos | Corrigido. O plano está no menu ••• | `components/trainer/TrainerHubView.jsx:293` | Ecrã |
| B11 botão tapado | Corrigido | `components/trainer/ProgramBuilderSheet.jsx:685` | Ecrã |
| B12 migrações em falta | Listadas acima, nada aplicado | | |

O 401 das cobranças (A3) não foi reproduzido. Os pedidos agora esperam pela sessão do próprio utilizador e repetem quando ela muda.

**Outros erros encontrados e corrigidos pelo caminho:**

- A home dava um dia como "Concluído" por causa de um treino de outra semana (`components/WeeklyDashboard.jsx:381`).
- O aviso de "plano novo" comparava com a semana já misturada com treinos do PT (`WeeklyDashboard.jsx:209`).
- O treino do PT desaparecia sem aviso quando a leitura falhava. Agora fica guardado no aparelho (`hooks/useMyTrainer.js:9`).
- Em inglês, a ligação ao PT dizia "connected a Marta" (`LinkTrainerSheet.jsx:129`).
- A revisão do meu próprio código encontrou três: um treino expirado ocupava o dia de hoje (`athleteTrainer.js:27`, com teste), um segundo toque em "Marcar como pago" podia confirmar outra cobrança (`TrainerHubView.jsx:106`), e escrever na nota enquanto gravava podia perder texto (`AthleteWorkspace.jsx`, `saveNote`).

## 3. O que mudou de sítio

### Hub e ficha (antes e depois, 390x844)

![Hub e ficha, antes e depois](trainer-hub-v2/hub-e-ficha-antes-depois.jpg)

| Antes | Agora |
|---|---|
| 4 números no topo | Uma frase ("5 precisam de ti hoje"). Os números abrem ao tocar na linha por baixo |
| Faixa de alertas, filtro "Alerta", triângulo e ordenação "Urgência" | Uma lista em três grupos: Precisam de ti, Sem notícias, Em dia |
| Cartão do selo e barra do plano | Menu •••, com os modelos de treino |
| Etiquetas e ordenação à vista | Botão de filtro. A pesquisa aparece a partir de 8 atletas |
| Botão Prescrever em cada linha | Deslizar a linha, ou o ••• dela: prescrever, mensagem, marcar como pago |
| Ficha com 13 blocos seguidos | Bloco de hoje e 5 segmentos: Treino, Progresso, Avaliações, Pagamentos, Notas |
| Mensagem, PDF, etiquetas e arquivar espalhados | Menu ••• da ficha |
| e1RM e recuperação à vista | "Ver detalhe", em Progresso |

### Prescrição

A dor, com a frase do atleta, as lesões e o cansaço vêm primeiro. Seguem-se repetir o último treino, os modelos, o título e os exercícios.

![Folha de prescrição](trainer-hub-v2/prescricao.jpg)

### Atleta (antes e depois)

![Home do atleta, antes e depois](trainer-hub-v2/atleta-antes-depois.jpg)

| Antes | Agora |
|---|---|
| Até 4 cartões do PT por cima da semana | Uma linha com o nome do PT e, no máximo, um pendente |
| Pix, questionário, metas e mensagens na home | Folha "O meu treinador", com erro e nova tentativa por secção |
| "Ligar a um personal trainer" para quem já tem PT | "O meu treinador", que abre a mesma folha |
| Treino do PT sem dia marcado num cartão à parte | É o treino de hoje até ser feito uma vez. Depois volta o plano da app |

O check-in depois do treino só aparece em treinos prescritos pelo PT (`components/ActiveWorkout.jsx:647`). Os iniciantes escolhem o esforço em palavras.

Outros estados: [home do atleta](trainer-hub-v2/atleta-estados.jpg), [Hub vazio, 1 atleta, erro, detalhe e resposta](trainer-hub-v2/estados-e-detalhe.jpg), [computador](trainer-hub-v2/computador.jpg).

## 4. Regras de interface e acessibilidade

| Vista | Pontos focais | Botões brancos |
|---|---|---|
| Hub | 4: frase, resumo, lista, Convidar | 1 (0 no ecrã de erro) |
| Ficha | 4: motivo, ação, segmentos, conteúdo | 1 |
| Prescrição | 4: saúde, repetir, treino, atribuir | 1 |
| Home do atleta, primeiro ecrã | 4: saudação, linha do PT, semana, treino | 0 (Iniciar treino é safira) |
| O meu treinador | Uma lista de secções | 1 com Pix por pagar, 0 sem ele |

- **Contraste AA:** medido em todos os ecrãs do Hub e da folha do atleta, sem falhas.
- **Leitor de ecrã:** cada linha lê nome, motivo e dias treinados. Os segmentos mudam com as setas. Os campos têm nome, e o foco entra e sai das folhas.
- **Movimento reduzido:** nenhuma animação ativa ao abrir a ficha.
- **Texto grande:** testei a 320 px de largura, sem cortes no motivo nem scroll lateral. A app inteira usa tamanhos fixos e bloqueia o zoom em `index.html`, por isso não segue o tamanho de texto do iOS. Resolver isso é um trabalho à parte.

## 5. Decisões e limites

- A linha diz "Reportou dor há 19 d", sem o local: a app não guarda o local da dor. A frase do atleta está na ficha e na prescrição.
- "Pagamentos e hábitos" chama-se "Pagamentos", para os 5 segmentos caberem no iPhone SE. As metas continuam lá dentro.
- No iPhone SE (375x667), com a linha do PT, o botão "Iniciar treino" fica atrás da barra de navegação. A semana e o título do treino cabem no primeiro ecrã.
- A 320 px, os botões dos dias da semana na prescrição têm 37 px de largura.
- Na home há alvos abaixo de 44 px que não são do Trainer Hub: Coach, sequência, "Ver lista", "Ver com o PRO" e água. Não mexi.
- **Trabalho futuro:** calcular o ACWR no servidor. A lógica está em `src/utils/workloadAcwr.js`.
- A skill `engineering:testing-strategy` não foi usada. O UXKIN pede um plano pago, por isso segui as convenções do iOS.

## 6. Só se testa num iPhone real

```bash
npm run ios:sync
```

Depois abre o projeto no Xcode, corre no iPhone e envia para o TestFlight. Vê estes pontos:

1. Deslizar a linha de um atleta, puxar para atualizar e arrastar da margem para voltar.
2. Vibração ao abrir as ações e ao confirmar.
3. VoiceOver na lista, nos segmentos e na folha "O meu treinador".
4. Teclado aberto na conversa, na resposta e na prescrição.
5. Modo de avião: o treino do PT continua na home.
6. Duas contas reais: o PT prescreve, o atleta treina e responde ao check-in, e o PT vê a resposta.

## 7. Voltar a ver com dados fictícios

Com `npm run dev`, abre `/?demo=<cenário>`:

- **PT:** `hub-0`, `hub-1`, `hub-3`, `hub-15`, `hub-erro`, `hub-limite`
- **Atleta:** `atleta-sem-pt`, `atleta-pt`, `atleta-treino`, `atleta-sem-dia`, `atleta-resposta`, `atleta-mensagem`, `atleta-pendentes`, `atleta-erro`
