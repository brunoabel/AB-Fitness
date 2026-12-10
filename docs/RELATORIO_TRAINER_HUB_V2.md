# Trainer Hub v2: relatório de 10/12/2026

Todos os P0 e P1 estão corrigidos, e o Hub, a ficha, a prescrição, a home do atleta e a conversa entre PT e atleta foram redesenhados. O Hub, a ficha, a prescrição e a home estão em produção desde 10/12/2026: na web (`main` d94028e) e no TestFlight (build 2026121005). A conversa nova (secção 3) está num commit local no ramo `i18n`, sem push.

Verificação final: 728 testes a passar, lint sem erros, build ok. Os dados fictícios não entram no build.

## 1. Migrações

| Migração | Estado |
|---|---|
| `20261228_trainer_hub_roster_reads.sql` | Em produção desde 10/12. Nota, etiquetas e mensalidade voltam a carregar |
| `20261142_mesocycles.sql` | Em produção desde 10/12. Acabou o 404 em `mesocycles` (B12) |
| `20261143_engine_p2_calibration_metrics.sql` | Em produção desde 10/12 |
| `20261229_mesocycles_short_weeks.sql` | Em produção desde 10/12. Aceita mesociclos de 1 a 6 semanas |
| `20261230_trainer_messages_realtime_read_only.sql` | **Por aplicar.** É a da conversa nova |

A 20261230 faz duas coisas:

- **Segurança:** quem recebe uma mensagem só pode marcá-la como lida. Até aqui, a regra de "marcar como lida" deixava o atleta mudar o texto das mensagens do PT, e o PT as do atleta.
- **Tempo real:** a tabela das mensagens entra no Realtime, para as mensagens e o "Visto" chegarem na hora. Sem ela, a conversa sincroniza a cada 12 segundos.

Foi ensaiada duas vezes seguidas num Postgres local: marcar como lida funciona, mudar o texto é recusado (42501) e a tabela fica no Realtime. Pode ser aplicada antes ou depois de publicar a app: a versão atual só atualiza `read_at`.

Na raiz do projeto (a cópia serve para o CLI não ler o `.env`, que o faz falhar):

```bash
D=$(mktemp -d) && cp -R supabase "$D/" && cd "$D" && \
npx -y supabase@2 db query --linked --project-ref tegdtjmglvrvgerrtivx \
  -f supabase/migrations/20261230_trainer_messages_realtime_read_only.sql
```

Não uses `db push`: as migrações antigas foram aplicadas à mão e não estão todas registadas.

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
| B9 texto do PT ao atleta | Corrigido, por papel | `components/trainer/TrainerChatSheet.jsx:302` | Ecrã |
| B10 dois CTAs brancos | Corrigido. O plano está no menu ••• | `components/trainer/TrainerHubView.jsx:293` | Ecrã |
| B11 botão tapado | Corrigido | `components/trainer/ProgramBuilderSheet.jsx:685` | Ecrã |
| B12 migrações em falta | Aplicadas em 10/12, ver secção 1 | | |

O 401 das cobranças (A3) não foi reproduzido. Os pedidos agora esperam pela sessão do próprio utilizador e repetem quando ela muda.

**Outros erros encontrados e corrigidos pelo caminho:**

- A home dava um dia como "Concluído" por causa de um treino de outra semana (`components/WeeklyDashboard.jsx:381`).
- O aviso de "plano novo" comparava com a semana já misturada com treinos do PT (`WeeklyDashboard.jsx:209`).
- O treino do PT desaparecia sem aviso quando a leitura falhava. Agora fica guardado no aparelho (`hooks/useMyTrainer.js:9`).
- Em inglês, a ligação ao PT dizia "connected a Marta" (`LinkTrainerSheet.jsx:129`).
- A conversa mostrava as 80 mensagens mais antigas. Numa conversa longa, as novas deixavam de aparecer (`services/trainerProService.js:107`).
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

### Conversa entre PT e atleta (antes e depois, 390x844)

![Conversa, antes e depois](trainer-hub-v2/conversa-antes-depois.jpg)

| Antes | Agora |
|---|---|
| Data e hora completas em cada mensagem | Separador por dia ("Hoje", "Terça-feira") e hora só na última de cada grupo |
| Sem forma de saber se o outro leu | "Visto" por baixo da última mensagem lida |
| Ao abrir, nada marcava onde se tinha parado | Linha "Mensagens novas" antes da primeira por ler |
| A mensagem só aparecia depois de o servidor responder | Aparece logo, com "A enviar...". Se falhar, o texto e o link voltam à caixa de escrita |
| Um erro ao carregar mostrava "Sem mensagens ainda" | Mensagem de erro e "Tentar de novo" |
| Conversa vazia só com uma frase | Respostas rápidas por papel, que vão para a caixa de escrita para se poderem completar |
| Link de vídeo sem `https://` recusado | Aceite: `youtube.com/...` passa a `https://youtube.com/...`. O link mostra o site onde abre |
| Vídeo só com texto escrito | Um vídeo sem texto é enviado como "Vídeo da técnica" |
| Caixa de escrita com uma linha e campo de vídeo com "Limpar" | A caixa cresce até cerca de 5 linhas. O link tem um X para remover e o erro aparece por baixo dele |
| Sincronizava a cada 12 s, mesmo com a app em segundo plano | Tempo real quando a 20261230 estiver aplicada. Senão, 12 s só com a app à vista e logo ao voltar a ela |
| Uma mensagem nova empurrava a conversa para o fim mesmo a ler mais acima | Só desce se estiveres perto do fim ou se a mensagem for tua |
| Botão X no topo | Voltar, com a foto ou as iniciais do outro e o papel dele |
| VoiceOver sem aviso de mensagens novas | Lê "Nova mensagem de Marta: ...". Toque leve ao chegar uma mensagem |

![Estados da conversa](trainer-hub-v2/conversa-estados.jpg)

Lógica em `components/trainer/trainerChat.js`, com testes em `trainerChat.test.js`. Ecrã em `components/trainer/TrainerChatSheet.jsx`. Vista em pt-PT, pt-BR e inglês, a 320, 375, 390 e 1280 px de largura.

Outros estados: [home do atleta](trainer-hub-v2/atleta-estados.jpg), [Hub vazio, 1 atleta, erro, detalhe e resposta](trainer-hub-v2/estados-e-detalhe.jpg), [computador](trainer-hub-v2/computador.jpg).

## 4. Regras de interface e acessibilidade

| Vista | Pontos focais | Botões brancos |
|---|---|---|
| Hub | 4: frase, resumo, lista, Convidar | 1 (0 no ecrã de erro) |
| Ficha | 4: motivo, ação, segmentos, conteúdo | 1 |
| Prescrição | 4: saúde, repetir, treino, atribuir | 1 |
| Home do atleta, primeiro ecrã | 4: saudação, linha do PT, semana, treino | 0 (Iniciar treino é safira) |
| O meu treinador | Uma lista de secções | 1 com Pix por pagar, 0 sem ele |
| Conversa | 3: quem é, mensagens, caixa de escrita | 1 (enviar, só com texto ou link), 1 no ecrã de erro |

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
4. Teclado aberto na conversa, na resposta e na prescrição. Na conversa, a última mensagem tem de ficar à vista por cima do teclado.
5. Modo de avião: o treino do PT continua na home.
6. Duas contas reais: o PT prescreve, o atleta treina e responde ao check-in, e o PT vê a resposta.
7. Conversa com duas contas, depois da 20261230: a mensagem chega sem fechar a conversa e o "Visto" aparece quando o outro a abre.

## 7. Voltar a ver com dados fictícios

Com `npm run dev`, abre `/?demo=<cenário>`:

- **PT:** `hub-0`, `hub-1`, `hub-3`, `hub-15`, `hub-erro`, `hub-limite`
- **Atleta:** `atleta-sem-pt`, `atleta-pt`, `atleta-treino`, `atleta-sem-dia`, `atleta-resposta`, `atleta-mensagem`, `atleta-pendentes`, `atleta-erro`

A conversa com vários dias, um vídeo e uma mensagem por ler está em `hub-15` (Rui Costa, menu •••, Enviar mensagem), em `atleta-mensagem` e em `atleta-pendentes`. A conversa vazia está em `atleta-treino`.
