# Tarefas pendentes do AB Fitness (para um agente de código)

Estás a trabalhar no repositório `/Users/brunoaraujo/Downloads/AB-Fitness-main`: o "AB Fitness", uma app de treino (força, corrida, futebol, clube social, Personal Trainer, AB Coach com IA). Vais continuar uma auditoria que já corrigiu os problemas críticos. Abaixo está o que falta, por ordem de prioridade, com os ficheiros, o defeito e o critério de aceitação de cada ponto.

## 1. Regras do projeto (obrigatórias)

- Lê primeiro `CLAUDE.md` e `STYLESEED.md`. Valem para ti como para qualquer outro agente.
- Stack: Vite + React 19 + Tailwind CSS 4, **JavaScript** (não migres para TypeScript nem para Next.js). Não adiciones bibliotecas novas (nem Framer Motion/GSAP; o projeto já usa `motion/react`).
- App iOS com Capacitor 8 em `ios/` (SPM, sem CocoaPods). A mesma build web corre na webview em `capacitor://localhost`. Tudo o que depende da plataforma passa por `src/platform/native.js` (`isNativeApp()`, `apiUrl()`, `publicOrigin()`).
- Design: tokens de `src/index.css` (`bg-app`, `bg-surface`, `bg-surface-2`, `border-white/[0.08]`, `bg-primary text-app`, etc.), nunca cores hex soltas. Zero ciano e zero laranja. Alvos de toque com pelo menos 44px. Respeitar `env(safe-area-inset-*)` em tudo o que é fixo.
- Textos da interface e comentários em **português de Portugal**, sem emojis e sem travessões (em-dash).
- Edita só as linhas necessárias. Não reescrevas ficheiros inteiros. Não reverts alterações existentes que não percebas: pergunta.
- Não inventes APIs, versões, endpoints nem nomes de campos. Confirma no código, em `node_modules` ou na documentação oficial. Se não conseguires confirmar, escreve "por confirmar" no relatório e não implementes às cegas.
- Base de dados: as migrations até `20261154` **já estão aplicadas em produção**. Nunca as edites. Qualquer alteração de SQL vai numa migration nova, a começar em `supabase/migrations/20261155_...sql`, idempotente (`CREATE OR REPLACE`, `DROP POLICY IF EXISTS`, `IF NOT EXISTS`).
- Sem segredos no código nem no relatório. As variáveis `VITE_*` são públicas; `STRIPE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY` e afins só existem no servidor (Vercel/Supabase).

## 2. O que NÃO fazes sem autorização explícita do dono

- `git push` (publica na Vercel), deploy de edge functions do Supabase, aplicar migrations, mexer em painéis da Stripe, da Apple ou do RevenueCat.
- Desligar `PRIVATE_LAUNCH_MODE` (`src/config/launchMode.js`), instalar o RevenueCat, mudar a estratégia dos vídeos (pacote da app ou R2). São decisões de produto (secção 6).
- Prepara tudo e deixa estes passos descritos no relatório final, com os comandos exatos.

## 3. Primeiro passo: ponto de restauro

O trabalho da auditoria anterior ainda **não está commitado** (cerca de 70 ficheiros alterados, incluindo `ios/`, `api/`, `src/`, `supabase/`). Antes de mudares qualquer coisa:

1. `git status` e confirma que não há outro agente a editar o repositório ao mesmo tempo.
2. Corre a verificação da secção 5. Tem de estar tudo verde (329 testes a passar, `oxlint` sem erros, build web e build do Xcode a passar).
3. Faz um commit com tudo o que está no working tree:
   `fix: auditoria iOS em 4 frentes (P0/P1, lotes B e C) antes da primeira instalacao`
4. Depois, **um commit por lote** da secção 4, cada um com a verificação da secção 5 verde.

## 4. Tarefas, por prioridade

### Lote 1. Treino, descanso e corrida (bugs visíveis no iPhone)

1. **Fim do treino deixa o descanso ativo.** `src/components/ActiveWorkout.jsx`, `handleFinishWorkout`: não termina o descanso em curso. A notificação "Descanso concluído" e a Live Activity continuam depois de o treino acabar. Corrigir: em `handleFinishWorkout`, chamar `cancelRestEndNotification()` (`src/platform/nativeNotifications.js`) e `endRestLiveActivity({ immediate: true })` (`src/platform/nativeLiveActivity.js`), e limpar o `restTimerState`. Aceitação: concluir o treino durante um descanso não deixa nada no ecrã bloqueado.
2. **Live Activity órfã depois de a app morrer.** Se o iOS matar a app a meio do descanso, ninguém termina a atividade. Em `src/platform/nativeBoot.js` (`initNativeApp`), no arranque: se o rascunho do treino (`getActiveDraft()` em `src/utils/storage.js`) não tiver `restTimerState` com `endAt` no futuro, chamar `endRestLiveActivity({ immediate: true })`. Também ao tocar "Descartar" no treino em curso.
3. **Pedidos à Live Activity fora de ordem.** `ios/App/App/RestLiveActivityPlugin.swift`: cada chamada cria um `Task {}` sem ordem garantida e o actor é reentrante nos `await`. Serializar: encadear as operações numa única fila (por exemplo, guardar a última `Task` e fazer `await previous.value` antes da seguinte) e ignorar atividades com `activityState != .active`. Na linha onde `endDate <= Date()` devolve `false`, terminar também a atividade existente.
4. **"+15s" no descanso.** `src/components/RestTimer.jsx`: somar tempo não atualiza `totalSeconds`, por isso o anel de progresso anda para trás. Atualizar `totalSeconds` ao somar e manter o anel coerente.
5. **Barra da Live Activity invertida em pausa.** `ios/App/RestTimerWidget/RestTimerLiveActivity.swift`: ativa esvazia de 1 para 0 mas em pausa enche de 0 para 1. Usar o mesmo sentido nos dois estados. Garantir que o tempo não trunca com 10:00 ou mais nem com Dynamic Type grande (`minimumScaleFactor`).
6. **Splits contam a distância da pausa.** `src/utils/runningService.js` (`computeSplits`) e `src/components/RunningHub.jsx`: os splits somam o haversine de todos os segmentos de `coordinates`, incluindo o salto entre o último ponto antes da pausa e o primeiro depois de retomar. `distanceKm` não conta esse troço. Marcar o primeiro ponto depois de retomar com `segmentBreak: true` e ignorar esse segmento em `computeSplits`. Ao retomar, fazer `kalmanFilterRef.current.Reset()`. Aceitação: um teste em `src/utils/runningService.test.js` em que uma pausa com 200 m de deslocação não acrescenta distância aos splits.
7. **HUD da corrida.** `src/components/running/RunLiveHud.jsx`: o botão de voz tem estado local e não atualiza `voiceEnabledRef` do `RunningHub`; ligar ao estado/handler real. O "Médio" fica `--:--` em corrida porque `avgPaceSeconds` não é atualizado: calcular a partir de `elapsedSeconds / distanceKm`.
8. **Tempo da corrida com a app em segundo plano.** `RunningHub.jsx`: o rascunho grava `elapsedSeconds` do estado React, que só avança no `setInterval`. Com a webview estrangulada, os pontos GPS chegam e o tempo fica parado. Ao montar o payload do rascunho, calcular o tempo a partir de `startTimestampRef`, `accumulatedPausedMsRef` e `pauseStartedAtRef`.
9. **Mapa em branco no telemóvel.** `src/components/running/RunningMap.jsx` e `RunLiveHud.jsx`: o mapa Leaflet é criado dentro de um contentor escondido (0x0) e nunca chama `invalidateSize()`. Chamar `map.invalidateSize()` quando o contentor fica visível (ResizeObserver ou ao abrir). O `RunningHub` agora fica montado e escondido (`hidden`) noutros separadores durante uma corrida (`src/App.jsx`, `runInProgress`): ao voltar ao separador "running", o mapa também tem de chamar `invalidateSize()`. O botão "Ritmo" não desenha o mapa de calor com `isLive === true`: corrigir.
10. **Cronómetro de isometria congela com o ecrã bloqueado.** `src/components/workout/FocusExerciseCard.jsx` e `src/components/SetRow.jsx`: contam com `holdSecRef.current += 1` num `setInterval`. Guardar `startedAt` e calcular `Math.floor((Date.now() - startedAt) / 1000)` em cada tick e no `visibilitychange`.
11. **Última carga perdida ao concluir.** `ActiveWorkout.jsx`: há um debounce de 400 ms nas cargas; se o atleta concluir o treino antes de ele correr, a última carga não entra. Fazer flush imediato no `handleFinishWorkout`.
12. **Desempenho em corridas longas.** `RunningHub.jsx` copia o array inteiro de coordenadas e recalcula `computeSplits` a cada ponto (custo quadrático). Splits incrementais a partir do último quilómetro fechado e `addLatLng` na polyline.

### Lote 2. Plugins nativos iOS (Swift)

1. **Localização.** `ios/App/App/BackgroundLocationPlugin.swift`:
   - remover as chamadas a `requestAlwaysAuthorization()` (com "Quando em uso" + `allowsBackgroundLocationUpdates` + modo `location` em segundo plano, a corrida já continua com o ecrã bloqueado; pedir "Sempre" levanta perguntas na revisão);
   - `requestPermissions` não pode resolver antes de o utilizador responder: guardar a chamada e resolver em `locationManagerDidChangeAuthorization`;
   - `getCurrentPosition` com estado `.notDetermined`: esperar pela resposta à permissão antes de `requestLocation()`;
   - ignorar pontos em cache antigos (`location.timestamp` com mais de 10 s);
   - localização aproximada (`accuracyAuthorization == .reducedAccuracy`): chamar `requestTemporaryFullAccuracyAuthorization(withPurposeKey:)` e acrescentar `NSLocationTemporaryUsageDescriptionDictionary` ao `Info.plist` com o texto em pt-PT; no JS (`src/hooks/useRunGpsWatch.js`) mostrar um aviso quando `accurate === false`.
2. **Apple Health.** `ios/App/App/AppleHealthPlugin.swift`:
   - o sono usa uma janela fixa de 36 h e soma duas noites (13 a 16 h): limitar à última noite (por exemplo das 18:00 de ontem às 12:00 de hoje) e não somar fases sobrepostas;
   - `saveWorkout` ignora falhas de `builder.add(samples)`: tratar o erro e rejeitar a chamada;
   - corridas gravadas com a janela errada: `RunningHub.jsx` envia o início real e o tempo em movimento, e o plugin calcula `endDate = start + elapsedSeconds`. Enviar `endDateIso` real e usá-lo no plugin;
   - "autorizado" não quer dizer que haja permissão: depois de autorizar, ler dados e, se vierem vazios, explicar no `src/components/wearables/WearablesModal.jsx` onde ativar em Saúde;
   - o `WearablesModal` mostra o Apple Health mesmo sem HealthKit (iPad): verificar `isAppleHealthAvailable()` (`src/services/wearables/appleHealthService.js`).
3. **Média de descanso em segundo plano.** `src/services/restMediaSessionService.js`: nunca pausa o WAV silencioso em `markFinished` e corre também na app nativa. Na app nativa não é preciso (há Live Activity): sair cedo com `isNativeApp()`. Na web, pausar o áudio ao terminar.
4. **Configuração do projeto** (`ios/App/App.xcodeproj/project.pbxproj`, `capacitor.config.json`):
   - `capacitor.config.json`: `ios.scheme` é `"AB Fitness"`, mas o scheme chama-se `App`. Corrigir para `"App"` e partilhar o scheme em `xcshareddata` (abrir no Xcode: Product > Scheme > Manage Schemes > Shared);
   - retirar `-D COCOAPODS` das flags de Debug (o projeto usa SPM);
   - `developmentRegion` para `pt-PT` (os diálogos do sistema aparecem em inglês);
   - `MARKETING_VERSION` e `CURRENT_PROJECT_VERSION` definidos uma vez ao nível do projeto (app e widget têm de ter sempre os mesmos valores);
   - `SplashScreen.launchShowDuration: 0` mostra um ecrã preto antes de o React montar: manter o splash nativo até `SplashScreen.hide()` em `src/platform/nativeBoot.js` (`launchAutoHide: false`).
5. **Privacy Manifest.** `ios/App/App/PrivacyInfo.xcprivacy`: `NSPrivacyCollectedDataTypes` está vazio. Declarar o que a app recolhe, alinhado com `docs/APP_STORE_FICHA.md` §3 (e-mail, nome, saúde e fitness, localização precisa, fotos, conteúdo dos utilizadores, identificador de utilizador), com `Linked = true` e `Tracking = false`. Revê as razões declaradas para APIs (`SystemBootTime`, `DiskSpace`): mantém só as que o código ou as dependências usam (confirma em `node_modules/@capacitor/*/ios`).

Depois do lote 2, corre também o build do Xcode (secção 5).

### Lote 3. Sincronização e dados offline

1. `src/services/athleteSyncService.js` (`sendJob`): devolve `!error` para qualquer erro, por isso uma tabela em falta ou um erro de schema bloqueia a fila para sempre. Classificar com `isPermanentSyncError(error)` (`src/utils/syncErrors.js`) e devolver `{ skip: true, error }` nos erros definitivos.
2. `src/utils/syncQueue.js` (`flushQueueOnce`): depois de um envio com sucesso remove o job com essa `key`, mesmo que entretanto um job mais recente com a mesma `key` o tenha substituído. Remover só se o job na fila tiver o mesmo `queuedAt` do que foi enviado (acrescentar `queuedAt` em `enqueueJob` se faltar). Teste em `src/utils/syncQueue.test.js`.
3. `src/utils/idbDraft.js`: o `dbPromise` fica em cache para sempre. Repor `dbPromise = null` em `onclose`, `onversionchange` e em erro, e tentar de novo uma vez. Tratar `tx.onabort` (hoje a Promise fica pendurada com quota cheia).
4. **Check-in pós-treino sem rede.** `src/services/trainerService.js` e `src/components/trainer/PostWorkoutCheckin.jsx`: é um UPDATE direto e perde-se sem rede ou se a sessão ainda estiver na fila. Pôr o check-in numa fila (padrão de `src/utils/syncQueue.js`) e reenviar depois da sessão sincronizar.
5. **Chaves antigas entre contas.** `src/utils/userDataReset.js`: as chaves `la_workout_*` (prefixo antigo) não são apagadas quando outra conta entra no aparelho. Incluí-las.

### Lote 4. Conta, pagamentos web e APIs

1. **Eliminação de conta.** `src/services/accountService.js`:
   - hoje apaga as fotos do Storage **antes** do RPC `delete_user_account_and_data`; se o RPC falhar, as fotos já se perderam. Inverter não funciona (depois do RPC já não há sessão). Mover a limpeza do Storage para `api/stripe-cancel-account.js` (ou um endpoint novo `api/delete-account.js`) com a service role, a correr depois de o RPC ter sucesso, com paginação (a listagem atual tem `limit: 100`);
   - `src/components/legal/DeleteAccountSheet.jsx`: avisar que uma subscrição feita pela App Store se cancela nas Definições da conta Apple.
2. **Checkout Stripe.** `api/stripe-checkout.js`: o 409 "já tens subscrição" só é devolvido quando existe `stripe_customer_id`; devolver 409 também quando `is_pro` está ativo por outra origem. Tratar o erro da leitura do perfil (hoje é ignorado).
3. **Preços.** `api/stripe-prices.js` e `src/services/billingService.js`: uma falha fica em cache 1 h na CDN e para sempre na sessão. Não guardar respostas de erro em cache.
4. **Endpoints de token dos wearables** (`api/whoop-token.js`, `api/fitbit-token.js`, `api/strava-token.js`, `api/garmin-token.js`): aceitam um `refreshToken` qualquer no body e renovam-no com as credenciais da app. Ler o refresh token da linha do próprio utilizador em `wearable_connections` no servidor.
5. **Timeouts nas funções da Vercel**: as chamadas `fetch` à Stripe e ao Supabase em `api/*.js` não têm `AbortController`. Acrescentar um limite (por exemplo 10 s).
6. **Webhook do RevenueCat** (`api/revenuecat-webhook.js`): grava o registo de idempotência antes de confirmar que o evento corresponde a um perfil. Gravar só depois de aplicar. (O resto da coexistência Stripe/Apple fica para quando o RevenueCat for instalado, secção 6.)
7. **Quota do AB Coach por fuso horário.** `supabase/migrations/20261136_...sql`: o dia da quota depende de `profiles.timezone`, que o cliente pode escrever. Numa migration nova, calcular o dia em UTC em `consume_ab_coach_quota` e `refund_ab_coach_quota`.

### Lote 5. AB Coach

1. `supabase/functions/ab-coach/index.ts`, `sanitizePerfil`: descarta `wearableReadiness` e `recentCheckins`, que o cliente envia (`src/services/abCoach/coachService.js`, `getAthleteContextSummary`; formato em `buildWearableContextForCoach` de `src/services/wearables/wearableManager.js` e `getCheckinContext`). Aceitar os dois campos com validação (tipos, limites de tamanho) e acrescentá-los ao texto do perfil no prompt. O Apple Health só chega se o atleta tiver dado o consentimento (já é filtrado no cliente). Atualizar `src/engine/edgeEngine.test.js` se testar o sanitizer.
2. A mensagem 429 do Gemini é substituída por uma genérica: manter a distinção.
3. O rate limit por hora vive na memória de cada instância. Documentar no relatório; não mudar a arquitetura.
4. Deploy só com o OK do dono. Comando (o `.env` da raiz tem um valor em várias linhas que parte o CLI, por isso publica-se a partir de uma cópia só da pasta `supabase/`):
   ```
   D=$(mktemp -d) && mkdir -p $D/supabase && cp supabase/config.toml $D/supabase/ && cp -R supabase/functions $D/supabase/ && cd $D && npx -y supabase@2 functions deploy ab-coach --project-ref tegdtjmglvrvgerrtivx --no-verify-jwt --use-api
   ```
   O `--no-verify-jwt` é obrigatório (a função valida o JWT no código; sem a flag o preflight CORS falha). A pasta do repositório está ligada a outro projeto, por isso o `--project-ref` é obrigatório.

### Lote 6. Clube e moderação (App Store 1.2)

1. **Filtro de conteúdo ofensivo.** Legendas (`src/components/social/NewPostModal.jsx`), bio e username (`src/components/social/EditProfileSheet.jsx`) e mensagens (`sendDirectMessage` em `src/services/socialService.js`) não passam por nenhum filtro. Criar `src/utils/contentFilter.js` com uma lista de palavras proibidas (pt-PT, pt-BR e inglês; normalizar acentos e maiúsculas), usar antes de enviar, e numa migration nova um trigger que recusa o mesmo conteúdo em `athlete_posts.caption`, `profiles.bio`/`username` e `friend_messages.content`. Testes da função pura.
2. **Foto removida continua pública.** `admin_remove_reported_post` só apaga a linha; o ficheiro continua no bucket público `posts`. Apagar também o objeto do Storage (através de uma função da Vercel com service role chamada pelo `src/components/admin/ModerationPanel.jsx`).
3. **O autor não consegue apagar as suas publicações.** Acrescentar `deleteAthletePost` em `socialService.js` (linha + ficheiro) e a opção "Apagar publicação" no feed para o próprio autor.
4. **Painel de moderação só mostra IDs.** `ModerationPanel.jsx`: mostrar imagem e legenda (publicação) ou nome (perfil), via uma RPC nova só para `role IN ('admin','ceo')`. Acrescentar a ação "Suspender conta" (coluna nova ou tabela; definir no relatório).
5. **Denúncias repetidas.** Numa migration nova: índice único parcial em `content_reports (reporter_id, target_type, target_id) WHERE status = 'open'`; tratar o erro de duplicado no cliente como "Já denunciaste".
6. **Validação de publicações no servidor.** `athlete_posts`: `CHECK` para `image_url` começar pelo URL público do bucket `posts` do projeto e `char_length(caption) <= 500` (confirma o limite usado no cliente).
7. **Termos.** `src/legal/termos.js`: ainda manda denunciar por e-mail. Referir a denúncia e o bloqueio dentro da app e a tolerância zero com conteúdo abusivo.
8. Pequenos: `src/components/social/DirectMessageSheet.jsx` sem fecho por Escape nem bloqueio de scroll (usar `lockBodyScroll`/`unlockBodyScroll` de `src/utils/scrollLock.js`); `HeadToHeadSheet.jsx` mostra "@undefined" quando falta o username; alvos de toque abaixo de 44px em `DirectMessageSheet.jsx` (respostas rápidas), `HeadToHeadSheet.jsx`, `SocialRequestsAndInvite.jsx`, `SquadLeaderboardView.jsx`, `EditProfileSheet.jsx` (botão da câmara).

### Lote 7. Trainer Hub, onboarding, perfil e polimento

1. `src/components/trainer/TrainerHubView.jsx`: `h-full` sem scroll no telemóvel e erros de rede silenciados.
2. `src/components/trainer/AthleteWorkspace.jsx`: `private_notes` desatualizado e erros silenciados (a corrida entre atletas já foi corrigida).
3. `src/components/trainer/ProgramBuilderSheet.jsx`: volta a pedir dados a cada clique no seletor; guardar em cache durante a sessão da folha.
4. `src/components/onboarding/OnboardingCoach.jsx`: um erro no envio deixa o ecrã preso; campos `null` no perfil rebentam.
5. `src/components/legal/LegalPageLayout.jsx`: cabeçalho sem `pt-[env(safe-area-inset-top,0px)]` (PWA instalada no iPhone).
6. `min-h-screen` (100vh) em vez de `min-h-dvh` nos ecrãs de página inteira.
7. `src/index.css`: `input { font-size: 16px !important }` parte a grelha `grid-cols-4` do Trainer Hub; aplicar o tamanho mínimo sem partir esse layout.
8. `src/components/WeeklyDashboard.jsx`: `volumeNote` é calculado e nunca mostrado (mostrar de forma discreta ou retirar o cálculo); props e variáveis mortas apontadas pelo `npx oxlint` (também em `SocialHub.jsx`, `ClubFeedView.jsx`, `CustomWorkoutsHub.jsx`).
9. `src/services/videoPrecache.js`: na app nativa os vídeos vêm no pacote e não há service worker; sair cedo com `isNativeApp()` (hoje fica à espera de `navigator.serviceWorker.ready`, que nunca resolve).
10. `exerciseBiomechanics` (chunk de 495 kB) é carregado no treino ativo só para 3 dicas. Gerar em build um mapa leve com os pontos de controlo por exercício.
11. `src/context/AuthContext.jsx`, modo convidado: com `isGuest === true`, `user` fica `null` depois de recarregar; confirmar o comportamento esperado e corrigir.
12. Página de suporte: a ficha da App Store (`docs/APP_STORE_FICHA.md`) aponta o URL de suporte para `/termos`. Criar `/suporte` (pré-renderizada como as páginas legais em `scripts/prerender_legal.mjs`) com contacto por e-mail e atualizar a ficha. Atualizar também a classificação etária na ficha para o questionário atual da Apple (4+, 9+, 13+, 16+, 18+), declarando conteúdo gerado por utilizadores e chatbot de IA.

## 5. Verificação (antes de cada commit)

```
npm test            # node --test; hoje: 329 testes, todos a passar
npx oxlint          # 0 erros (os avisos antigos podem ficar)
npm run build       # build web + páginas legais pré-renderizadas
```

Se mexeres em `ios/` ou em código usado pela app nativa:

```
npm run ios:sync
cd ios/App && xcodebuild -project App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

Tem de terminar em `** BUILD SUCCEEDED **`. Para cada função pura nova (filtro de conteúdo, splits, fila), acrescenta testes `*.test.js` ao lado e inclui o ficheiro no script `test` de `package.json`.

## 6. Fora do teu âmbito (decisões do dono ou testes no iPhone)

Não implementes. Lista-os no relatório só se encontrares algo novo sobre eles.

- Desligar `PRIVATE_LAUNCH_MODE` para a revisão da Apple.
- Instalar `@revenuecat/purchases-capacitor`, configurar produtos e chaves, e a coexistência Stripe/Apple no `is_pro` (os webhooks revogam-se um ao outro; o evento TRANSFER não é tratado; falta polling depois da compra; convidados não podem comprar).
- OAuth dos wearables dentro da app (hoje a app pede para ligar no site; a solução completa é ASWebAuthenticationSession) e as APIs da Garmin (OAuth 1.0a) e da WHOOP (campos de sono, refresh em 401, chamadas diretas bloqueadas por CORS).
- Vídeos no pacote (cerca de 34 MB) ou no R2 (falta `capacitor://localhost` no `r2-cors.json`).
- Ativar capabilities na conta Apple, assinar e testar no iPhone: corrida com ecrã bloqueado (voz e GPS), Live Activity, Apple Health, "Guardar imagem", sons com o Spotify a tocar.

## 7. Relatório final

No fim, responde com:

1. Lista de commits (hash e título).
2. Por lote: o que ficou feito, o que ficou por fazer e porquê.
3. Migrations novas, pela ordem em que o dono as tem de aplicar no SQL Editor do Supabase.
4. Comandos de deploy pendentes (edge functions; `git push` para a Vercel).
5. O que o dono tem de testar no iPhone, por ecrã.
6. Tudo o que ficou "por confirmar" (APIs ou comportamentos que não conseguiste verificar).
