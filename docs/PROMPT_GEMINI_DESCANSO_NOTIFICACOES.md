# Descanso, Live Activity e notificações do AB Fitness (para um agente de código)

Estás a trabalhar no repositório `/Users/brunoaraujo/Downloads/AB-Fitness-main` ("AB Fitness", app de treino). O dono testou a primeira versão no iPhone e pediu quatro melhorias: o registo de séries com o teclado aberto, a Live Activity do descanso no ecrã bloqueado, a Dynamic Island, e notificações personalizadas (água e sequência de treino). Implementa-as pela ordem das secções 3 a 6.

## 1. Regras (obrigatórias)

- Lê `CLAUDE.md` e `STYLESEED.md` antes de começar. Vite + React 19 + Tailwind 4, **JavaScript** (sem TypeScript, sem bibliotecas novas; animações com `motion/react`, que já existe).
- App iOS com Capacitor 8 em `ios/` (SPM). A build web corre numa webview; tudo o que é nativo passa por `src/platform/*.js` e plugins Swift registados em `ios/App/App/AppBridgeViewController.swift` (`bridge?.registerPluginInstance(...)`).
- Design: Pure Black + White + Midnight Navy; tokens de `src/index.css`, nunca hex soltos no JSX. Zero ciano, zero laranja. Alvos de toque com 44px ou mais. Respeitar `env(safe-area-inset-*)`. No Swift, as cores do widget já estão em `RestStyle` (`ios/App/RestTimerWidget/RestTimerLiveActivity.swift`): reutiliza-as.
- Textos em **português de Portugal**, sem emojis e **sem travessões** (em-dash). Isto vale também para os textos das notificações.
- Edita só o necessário. Não reverts trabalho existente. Não inventes APIs: confirma em `node_modules/@capacitor/*` (por exemplo `node_modules/@capacitor/local-notifications/dist/esm/definitions.d.ts`) e na documentação oficial da Apple (ActivityKit, WidgetKit, App Intents). Se não conseguires confirmar algo, escreve "por confirmar" no relatório.
- Sem `git push`, sem deploys e sem migrations aplicadas sem autorização do dono. Commits locais sim, um por secção.

## 2. Verificação antes de cada commit

```
npm test
npx oxlint            # 0 erros
npm run build
npm run ios:sync
cd ios/App && xcodebuild -project App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

Tem de acabar em `** BUILD SUCCEEDED **`. Lógica pura nova (textos das notificações, horários, contagens) vai para funções em `src/utils/` com testes `*.test.js`, acrescentados ao script `test` do `package.json`.

## 3. Registar séries com o teclado aberto (prioridade máxima)

**Problema (print do dono):** durante o descanso, ao tocar em "Carga (kg)", o teclado numérico abre e o cartão flutuante do descanso (`src/components/RestTimer.jsx`) fica por cima dos campos de carga e repetições. A barra "Anterior / Exercício 2 de 7 / Próximo" (`src/components/workout/WorkoutDock.jsx`) também sobe por cima do teclado. Sobra pouco ecrã para o que importa. O teclado numérico do iOS não tem botão para fechar, porque `src/platform/nativeBoot.js` esconde a barra nativa (`Keyboard.setAccessoryBarVisible({ isVisible: false })`).

**O que fazer:**

1. **Saber quando o teclado está aberto.** Criar `src/hooks/useKeyboardOpen.js`: na app nativa usar os eventos do `@capacitor/keyboard` (`keyboardWillShow` / `keyboardWillHide`; confirma os nomes no `node_modules`); na web, `focusin`/`focusout` em `input, textarea` combinado com `window.visualViewport` (altura reduzida). Devolve `{ open, height }`.
2. **Descanso compacto com o teclado aberto.** No `RestTimer.jsx`, com o teclado aberto, o cartão grande dá lugar a uma pílula pequena no cabeçalho do treino (`src/components/workout/WorkoutHeader.jsx`, junto ao cronómetro "01:10"): anel de progresso pequeno e o tempo (`1:13`), 32 a 36px de altura, que abre o cartão completo ao tocar. Nada pode tapar os campos de carga e repetições. Com o teclado fechado, o cartão volta como hoje. Transição suave com `motion/react` e respeitando `prefers-reduced-motion`.
3. **Esconder o `WorkoutDock` enquanto o teclado está aberto.**
4. **Barra própria por cima do teclado** (só com um campo de carga ou repetições em foco), colada ao topo do teclado (usar a `height` do hook ou `position: fixed` com `bottom` igual à altura do teclado):
   - no campo de carga: `−2,5` e `+2,5` (usar o incremento real do equipamento se existir; ver `src/utils/loadRounding.js`), e `Repetições` (passa o foco para o campo de repetições);
   - no campo de repetições: `−1`, `+1` e `Concluir série` (marca a série como feita, exatamente como o botão atual, e fecha o teclado);
   - sempre um botão `OK` que fecha o teclado (`blur`).
   Alvos de 44px, fundo `bg-surface-2`, borda `border-white/[0.08]`, CTA principal `bg-primary text-app`.
5. Garantir que o campo em foco fica visível por cima da barra (`scrollIntoView({ block: 'center' })` ao focar).
6. Componentes onde estão os campos: `src/components/workout/FocusExerciseCard.jsx` e `src/components/SetRow.jsx`. Lê `src/components/ActiveWorkout.jsx` para perceber o fluxo (estado do descanso em `restTimerState`, `nextSetInfo` por volta da linha 613).

**Aceitação:** no simulador de iPhone (e no browser com a janela estreita), durante um descanso, tocar na carga mostra o teclado, a pílula do descanso no cabeçalho, a barra com os botões, e os dois campos visíveis; `Concluir série` funciona e fecha o teclado.

## 4. Live Activity no ecrã bloqueado

**Problema (print do dono):** ícone de relógio genérico; o nome do exercício corta ("Puxada Frontal...") porque o tempo grande lhe tira espaço; barra fina e vazia; e mostra o exercício **anterior** (o ecrã do treino já estava na "Remada Apoiada" e a Live Activity dizia "Puxada Frontal").

Ficheiros: `ios/App/Shared/RestTimerAttributes.swift` (dados partilhados entre app e widget), `ios/App/App/RestLiveActivityPlugin.swift` (inicia e atualiza), `ios/App/RestTimerWidget/RestTimerLiveActivity.swift` (desenho), `src/platform/nativeLiveActivity.js` e `src/components/RestTimer.jsx` / `ActiveWorkout.jsx` (o que é enviado).

**O que fazer:**

1. **Conteúdo "a seguir".** No `ActiveWorkout.jsx`, enviar para a Live Activity o próximo exercício e a próxima série, não o exercício que acabou: título `A SEGUIR`, linha 1 o nome do próximo exercício, linha 2 `Série 1 de 3 · 22 kg × 10` (carga e repetições previstas; se não houver carga, só as repetições). Acrescentar os campos necessários a `RestTimerAttributes.ContentState` e ao payload de `buildRestLiveActivityPayload` (atualizar `src/platform/native.test.js`).
2. **Logo da app em vez do relógio.** O widget não tem catálogo de imagens. Criar `ios/App/RestTimerWidget/Assets.xcassets` com uma imagem `ABLogo` (PNG em 1x/2x/3x, branca sobre transparente, gerada a partir de `public/ab-logo.png` ou do traçado em `src/components/boot/logoPaths.js`) e acrescentá-lo à fase de recursos do target `RestTimerWidgetExtension` no `project.pbxproj`. Usar `Image("ABLogo")` com `.renderingMode(.template)` e `foregroundStyle(.white)`.
3. **Layout:** à esquerda o logo (28 a 32pt) dentro do quadrado navy que já existe; ao centro as duas linhas de texto com `lineLimit(1)` e `minimumScaleFactor(0.8)`; à direita o tempo numa coluna de largura fixa (`monospacedDigit`, 34 a 40pt), para o texto nunca ser empurrado. Barra de progresso com 6pt de altura, cantos redondos, a encher da esquerda para a direita até ao fim do descanso (o mesmo sentido em pausa).
4. **Fim do descanso:** quando `context.isStale` (já existe `staleDate = endDate`), mostrar `DESCANSO CONCLUÍDO` e `Hora da série 1 · Remada Apoiada`, em vez de `0:00`.
5. **Botões `+15s` e `Saltar`** no ecrã bloqueado e na Dynamic Island expandida (iOS 17 ou mais recente; manter o layout sem botões no iOS 16.2): usar `Button(intent:)` com intents que cumpram `LiveActivityIntent` (App Intents). O intent tem de estar nos dois targets (app e widget, como `RestTimerAttributes.swift`). Quando corre no processo da app, publica um `NotificationCenter` que o `RestLiveActivityPlugin` reencaminha para o JS com `notifyListeners("restAction", { action: "add15" | "skip" })`; no `nativeLiveActivity.js` expõe `onRestAction(callback)` e no `RestTimer.jsx` liga-o às funções que já existem para +15s e saltar. Confirma na documentação da Apple como um `LiveActivityIntent` corre no processo da app; se não for viável sem mais configuração, deixa os botões para depois e explica no relatório.

## 5. Dynamic Island

No mesmo `RestTimerLiveActivity.swift` (bloco `dynamicIsland`):

- **Compacta:** à esquerda o logo AB pequeno; à direita o tempo (`Text(timerInterval:countsDown:)`) com um anel de progresso fino à volta ou ao lado.
- **Mínima** (quando outra app, como o Spotify, partilha a ilha): só o anel de progresso com o logo ou os minutos.
- **Expandida:** à esquerda o logo; ao centro `A SEGUIR` e o próximo exercício e série; à direita o tempo grande; em baixo a barra de progresso e os botões `+15s` e `Saltar` (secção 4.5).
- No fim (`isStale`), `Hora da série` em vez de `0:00`.
- Testar no simulador com pausa, retoma, +15s e saltar, e verificar que nada corta com Dynamic Type grande.

## 6. Notificações personalizadas

Hoje: `src/platform/nativeNotifications.js` agenda lembretes de água **repetidos** (`schedule.on` + `repeats`) com um texto fixo; o iOS não deixa mudar o texto de uma notificação repetida. O texto atual tem um travessão ("Mantém-te hidratado — meta diária"), que é proibido.

### 6.1 Água

1. Trocar os lembretes repetidos por notificações **de hoje** (`schedule.at`, sem `repeats`), uma por horário que ainda falte no intervalo do utilizador (`buildHydrationDailySlots`), cada uma com o que falta nesse momento:
   - `Bruno, faltam 750 ml para a tua meta de 2,8 L. Um copo agora e ficas quase lá.`
   - quando falta pouco (menos de 300 ml): `Só mais um copo para fechares a meta de hoje.`
   - sem nome conhecido, sem o vocativo.
   O primeiro nome vem do perfil (`full_name` em `src/context/AuthContext.jsx` / perfil local; confirma de onde lê o `HydrationStrip`). Os mililitros vêm de `getHydrationToday()` e da meta (`computeDailyWaterTargetMl` ou `customTargetMl`) em `src/utils/hydration.js`. Formatar com `formatLiters`.
2. Reagendar sempre que a pessoa regista água (`addWaterToday`, `undoLastWaterToday` e o `HydrationStrip.jsx`), ao abrir a app e ao voltar do segundo plano (`App.jsx`, efeito de hidratação; usar `@capacitor/app` `appStateChange` ou `visibilitychange`). Quando a meta é atingida, cancelar as que faltam e agendar só uma: `Meta de água cumprida. Bom trabalho.` (só se a pessoa ainda não tiver aberto a app desde que cumpriu; se for complicado, não agendar nada).
3. Agendar também as de amanhã de manhã (o primeiro horário do dia seguinte com o texto da meta inteira), para quem não abre a app num dia.
4. Lógica pura num ficheiro novo `src/utils/hydrationNotifications.js` (dado o estado, devolve a lista `{ id, at, title, body }`), com testes.

### 6.2 Sequência de treino (o "fogo")

1. Num dia com treino planeado (ver `src/utils/streak.js`, `computeStreak`, e o plano em `getLocalCustomPlan() || WEEKLY_SCHEDULE`) e com sequência maior que 0, agendar duas notificações locais para hoje se ainda não houver treino nem corrida concluídos:
   - 19:00: `Ainda não treinaste hoje. A tua sequência de 12 dias acaba à meia-noite.`
   - 21:30: `Faltam 2h30 para perderes a sequência de 12 dias. Um treino curto chega.`
   Dias de descanso planeados não recebem nada. Com escudo de sequência ativo (`src/utils/streakShield.js`), adaptar o texto ou não enviar (decide e explica).
2. Cancelar as duas ao concluir um treino (`handleFinishWorkout` em `ActiveWorkout.jsx`) ou uma corrida (`handleFinishRun` em `RunningHub.jsx`), e recalcular ao abrir a app.
3. Ids próprios (por exemplo `3001` e `3002`) para não colidirem com o descanso (`1001`) e a água (`2001` a `2020`). Respeitar o limite de 64 notificações pendentes do iOS.
4. Pedir permissão de notificações no momento certo (primeiro treino concluído), não no arranque. Acrescentar um interruptor "Lembretes de sequência" junto do de água (ver onde fica o do `HydrationStrip`), ligado por omissão.
5. Lógica pura em `src/utils/streakNotifications.js`, com testes (dia de descanso, dia já treinado, sequência 0, escudo).

### 6.3 Sequência na Dynamic Island (contagem até à meia-noite)

Limitação: o iOS só deixa iniciar uma Live Activity com a app em primeiro plano; iniciar com a app fechada exige notificações push de um servidor (conta Apple paga). Implementa só a parte local:

1. Nova Live Activity `StreakAttributes` (ficheiro em `ios/App/Shared/`, nos dois targets) e o seu widget no `RestTimerWidgetBundle.swift`: logo AB, `Sequência de 12 dias`, e contagem até à meia-noite (`Text(timerInterval: agora...meiaNoite, countsDown: true)`), na Dynamic Island compacta só o fogo da sequência desenhado com SF Symbol `flame.fill` em branco e as horas que faltam.
2. Iniciar quando a app abre ou volta ao primeiro plano depois das 18:00, num dia com treino planeado ainda por fazer e sequência maior que 0. Terminar ao concluir um treino ou corrida, à meia-noite (`staleDate`), ou ao desligar o interruptor.
3. Métodos novos no `RestLiveActivityPlugin` (ou num plugin novo registado no `AppBridgeViewController`) e ponte em `src/platform/`.
4. Documentar no relatório o que é preciso para a versão por push (servidor e APNs), sem a implementar.

## 7. Relatório final

1. Commits (hash e título), um por secção.
2. O que ficou feito e o que não, com o motivo.
3. O que o dono tem de testar no iPhone, passo a passo (teclado durante o descanso, ecrã bloqueado, Dynamic Island com e sem Spotify, botões +15s e Saltar, notificações de água e de sequência, mudando a hora do iPhone para testar).
4. Tudo o que ficou "por confirmar".
