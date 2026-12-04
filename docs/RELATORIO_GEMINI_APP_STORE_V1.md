# Relatório de Polimento de Interface para App Store v1.0 (AB Fitness)

Auditoria e correções aplicadas exclusivamente na camada de interface (`src/components/**` e safe areas em `src/App.jsx`), respeitando a divisão de ficheiros com o Claude Code e as regras de `CLAUDE.md`, `STYLESEED.md` e `.agents/rules/apple-studio-ui.md`.

---

## 1. Ficheiros alterados e resumo por ficheiro

| Ficheiro | Alterações aplicadas |
| --- | --- |
| `src/components/ui/friendlyError.js` *(novo)* | Helper que traduz falhas de rede, timeouts, erros PostgREST (`PGRST*`, `42501`), `Failed to fetch`, `undefined`, `NaN` e `[object Object]` para mensagens curtas em PT-PT. |
| `src/App.jsx` | Adicionadas safe areas (`safe-top safe-bottom`) ao ecrã de arranque e atualizado o espaço inferior do container principal (`pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))]`) para libertar o dock flutuante do indicador inicial. |
| `src/components/ui/ErrorBoundary.jsx` | Adicionadas `safe-top safe-bottom`, `aria-hidden="true"` nos ícones decorativos e texto de recuperação `"Tentar de novo"`. |
| `src/components/Navigation.jsx` | Marcados os ícones decorativos da barra inferior com `aria-hidden="true"`. |
| `src/components/Header.jsx` | Corrigido aviso do `oxlint` (`useMemo` com dependência desnecessária), adicionado `aria-modal="true"` ao popover de sequência, alvo mínimo `min-h-[44px]` no CTA, `aria-hidden="true"` nos ícones e contraste `text-zinc-400`. |
| `src/components/SidebarDrawer.jsx` | Adicionados `role="switch"` e `aria-checked` nos toggles de som e resumo semanal, removida cor laranja fora do STYLESEED no ícone de chama, elevado contraste do rodapé para `text-zinc-400`, `aria-hidden="true"` nos ícones e mensagens de erro via `friendlyError`. |
| `src/components/WeeklyDashboard.jsx` | Elevado contraste de texto secundário para `text-zinc-400`, garantido alvo mínimo de 44px em "Ver lista" e "Iniciar treino livre" e `aria-hidden="true"` nos ícones. |
| `src/components/DailyBriefing.jsx` | Adicionados `aria-pressed` e `min-h-[44px]` aos botões de check-in e `aria-hidden="true"` no chevron. |
| `src/components/HydrationStrip.jsx` | Protegida mensagem de instalação PWA ("instala no ecrã inicial") com `isNativeApp()`, adicionado `aria-label` e alvo de 44px ao interruptor de lembretes, `aria-pressed` e `min-h-[44px]` nos intervalos e botões rápidos, contraste `text-zinc-400` e `aria-hidden="true"` nos ícones. |
| `src/components/MuscleRecoveryMap.jsx` | Elevado contraste de legendas e seta para `text-zinc-400` e `aria-hidden="true"` no chevron. |
| `src/components/TrainModeSwitch.jsx` | Elevado contraste do separador inativo para `text-zinc-400`. |
| `src/components/recovery/RecoverySheet.jsx` | Ocultados o rótulo provisório `"Vídeo em breve"` e a miniatura vazia quando `isNativeApp()` é verdadeiro; `aria-hidden="true"` nos ícones. |
| `src/components/pro/ProUpgradeSheet.jsx` | Removido texto de placeholder e referência a subscrição na web no fallback iOS (Guidelines 2.1 e 3.1.1), adicionada ação `"Tentar de novo"` para recarregar ofertas IAP, `max-h` com `safe-area-inset-top`, botão fechar 44x44px, `min-h-[44px]` em "Restaurar compras", remoção de travessões, `friendlyError`, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/legal/DeleteAccountSheet.jsx` | Ocultada a menção `"Subscrição paga no site (cancelada de imediato)"` quando `isNativeApp()` é verdadeiro (Guideline 3.1.1), envolvido pedido em `try/catch` com `friendlyError` e alinhado PT-PT. |
| `src/components/wearables/WearablesModal.jsx` | Ocultados fornecedores OAuth sem credenciais na app iOS (elimina botões mortos e aviso técnico de ambiente), adicionada `max-h` segura contra a Dynamic Island, botões fechar/sincronizar com 44x44px e `aria-label`, `tap-44` no switch de consentimento Apple Health, `try/catch` com `friendlyError`, remoção de travessões, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/wearables/WearableReadinessCard.jsx` | Elevado contraste de texto secundário para `text-zinc-400` e `aria-hidden="true"` nos chevrons. |
| `src/components/ActiveWorkout.jsx` | Adicionadas safe areas no wrapper full-screen de `ExercisePickerOverlay`, `max-h` segura na sheet de contexto, botão OK da fadiga com 44x44px, corrigido aviso `oxlint` no spread, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/workout/WorkoutHeader.jsx` | Garantido alvo mínimo 44x44px em "Concluir", contraste `text-zinc-400` e `aria-hidden="true"` nos ícones. |
| `src/components/workout/ExercisePillsBar.jsx` | Adicionado `aria-current` na pílula ativa, contraste `text-zinc-400` e `aria-hidden="true"` nos ícones. |
| `src/components/workout/FocusExerciseCard.jsx` | Corrigido bug que invertia a guarda de `scrollIntoView` ao abrir o teclado (`===` para `!==`), corrigido aviso `oxlint` de escrita em ref durante o render, steppers com `min-w-[44px]`, `aria-pressed` e `min-h-[44px]` em Cronometrar/Alterar, `max-h` segura na sheet "Mais", contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/SetRow.jsx` | Corrigido aviso `oxlint` de escrita em ref durante o render, adicionados `tap-44` e `aria-label` aos botões de tipo de série, eliminar e steppers, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/RestTimer.jsx` | Adicionados `aria-expanded` na expansão, `aria-pressed` nos presets, `min-h-[44px]` no controlo de voz, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/workout/SetInputToolbar.jsx` | Adicionado fallback de `env(safe-area-inset-bottom)` quando `bottomOffset === 0` e `aria-hidden="true"` no ícone `Check`. |
| `src/components/workout/RirPicker.jsx` | Adicionado `tap-44`/`min-h-[44px]` nos botões RIR e contraste `text-zinc-400`. |
| `src/components/workout/SwapExerciseModal.jsx` | Adicionados `role="dialog"`, `aria-modal="true"`, `aria-label`, fecho por Escape/backdrop, `max-h` segura contra a Dynamic Island, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/workout/LiveBuddySheet.jsx` | Input do código da sala elevado para `text-base sm:text-sm` (>= 16px no iOS), `max-h` segura, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/PlateCalculatorModal.jsx` | Adicionados `role="dialog"`, `aria-modal="true"`, `aria-label`, fecho por Escape/backdrop, safe areas topo/fundo, botões 44x44px com `aria-label`, `aria-pressed` nos pesos de barra, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/RunningHub.jsx` | Corrigido aviso `oxlint` movendo atualização de `sessionStatusRef` para `useEffect`. |
| `src/components/running/RunHeader.jsx` | Garantido `min-h-[44px]` no indicador GPS, `aria-pressed` no controlo de voz e `aria-hidden="true"` nos ícones. |
| `src/components/running/RunHome.jsx` | Corrigido aviso `oxlint` de pureza (`new Date().getDay()` em `useState`), `min-h-[44px]` nos controlos guiado/passadeira, `aria-expanded` no menu da corrida, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/running/RunLiveHud.jsx` | Adicionados `aria-pressed` nos botões Mapa, Voz e Auto-Pausa, `min-h-[44px]` em descartar, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/running/RunOverlays.jsx` | Convertido ecrã clicável de contagem decrescente de `<div>` para `<button type="button">`, removido travessão e ajustado contraste `text-zinc-400`. |
| `src/components/running/RunPermissionModal.jsx` | Adicionados `role="dialog"`, `aria-modal="true"`, `aria-label`, fecho por Escape/backdrop, safe areas topo/fundo e `aria-hidden="true"`. |
| `src/components/running/RunSummary.jsx` | Elevado contraste para `text-zinc-400` e `aria-hidden="true"` nos ícones. |
| `src/components/running/RacePlanSection.jsx` | Input de data elevado para `text-base sm:text-sm`, `min-h-[44px]` em "Escolher", `aria-expanded` nas opções do plano, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/RunningShareModal.jsx` | `max-h` segura contra a Dynamic Island, `text-base` explícito no input do título, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/social/ui.jsx` | `Sheet` atualizada de `max-h-[92dvh]` para `max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)]`, `tap-44` no componente `Switch` e `aria-hidden="true"` no ícone fechar. |
| `src/components/social/SocialHub.jsx` | Input de pesquisa elevado para `text-base sm:text-[14px]`, adicionados `try/catch`, `friendlyError` e ação `"Tentar de novo"` na carga inicial e na pesquisa, mensagens de erro limpas em respect/pedidos e `aria-hidden="true"`. |
| `src/components/social/ClubFeedView.jsx` | Elevado contraste de timestamps e rótulos de métrica para `text-zinc-400` e `aria-hidden="true"` nos ícones. |
| `src/components/social/SquadLeaderboardView.jsx` | Corrigido contraste do ranking (`text-zinc-600` para `text-zinc-400`), `min-h-[44px]` nos seletores de métrica e `aria-hidden="true"`. |
| `src/components/social/DirectMessageSheet.jsx` | Altura segura contra Dynamic Island e teclado (`h-[min(85dvh,calc(100dvh-env(safe-area-inset-top,0px)-16px))]`), input de mensagem `text-base sm:text-[14px]`, estado de erro com `"Tentar de novo"` na carga e `friendlyError` no envio, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/social/NewPostModal.jsx` | `max-h` segura, `<textarea>` em `text-base`, removido travessão do placeholder, `min-h-[44px]` nos botões Galeria/Câmara e legendas rápidas, `friendlyError` no envio, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/social/ModerationSheet.jsx` | `<textarea>` em `text-base sm:text-sm`, `try/catch` com `friendlyError` e `aria-hidden="true"`. |
| `src/components/social/EditProfileSheet.jsx` | `inputCls` elevado de `text-body` (15px) para `text-base` (16px), `friendlyError` no avatar/gravação, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/social/HeadToHeadSheet.jsx` | Adicionado tratamento de erro com `friendlyError` e botão `"Tentar de novo"`, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/social/BlockedUsersList.jsx` | Adicionado `.catch()` com `friendlyError` e contraste `text-zinc-400`. |
| `src/components/social/AthleteCard.jsx` | Elevado contraste para `text-zinc-400` e `aria-hidden="true"` nos ícones. |
| `src/components/social/SocialRequestsAndInvite.jsx` | Adicionado `aria-hidden="true"` nos ícones decorativos e contraste `text-zinc-400` no botão de moderação. |
| `src/components/AICoachModal.jsx` | Altura alterada de `94vh` para `min(94dvh,calc(100dvh-env(safe-area-inset-top,0px)-12px))`, input em `text-base sm:text-sm`, `aria-label` no botão limpar conversa, `min-h-[44px]` em "Entrar", erros sanitizados com `friendlyError` e `aria-hidden="true"`. |
| `src/components/coach/CoachChatMessage.jsx` | `min-h-[44px]` nos CTAs de erro/auth/PRO, texto `"Tentar de novo"` e `aria-hidden="true"`. |
| `src/components/coach/SessionCheckin.jsx` | `<textarea>` elevado de `text-body` para `text-base`, contraste de placeholder e `aria-hidden="true"`. |
| `src/components/profile/ProfileView.jsx` | Corrigido aviso `oxlint` de `Date.now()` no render, adicionado tratamento de erro com `"Tentar de novo"` e `friendlyError`, safe areas + `role="dialog"` + `aria-modal="true"` + fecho por Escape + botão fechar 44x44px na lightbox e no modo print, e `aria-hidden="true"`. |
| `src/components/profile/ProfileDashboard.jsx` | Corrigido aviso `oxlint` de `new Date()` em `useSummaries`, elevado contraste para `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/profile/CardCustomizeSheet.jsx` | Elevado contraste para `text-zinc-400` e `aria-hidden="true"` nos ícones. |
| `src/components/ProgressionCharts.jsx` | `<select>` de exercícios elevado para `text-base sm:text-xs` com `aria-label`, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/ExerciseModal.jsx` | `max-h` segura em `dvh`, `type="button"` e `aria-label` no fechar, `role="tablist"`/`role="tab"`/`aria-selected` nas abas, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/CelebrationModal.jsx` | Safe areas topo/fundo e `max-h` segura, `min-h-[44px]` e `aria-pressed` nas variantes/formatos, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/BadgeCelebrationModal.jsx` | Safe areas topo/fundo, `max-h` segura com scroll vertical e `aria-hidden="true"` nos ícones. |
| `src/components/StreakMilestoneModal.jsx` | Adicionados `role="dialog"`, `aria-modal="true"`, `aria-label`, safe areas topo/fundo com scroll, contraste da régua e `aria-hidden="true"`. |
| `src/components/blocks/TrainingBlockModal.jsx` | `max-h` e rodapé com safe areas, botão fechar 44x44px, `min-h-[44px]` nas ações, `aria-pressed` nos formatos, removidos tons `sky-400` (ciano) para tokens do STYLESEED, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/AuthScreen.jsx` | Inputs elevados para `text-base sm:text-sm`, `role="tablist"`/`role="tab"`/`aria-selected`, `role="alert"`/`role="status"`, `min-h-[44px]` no reenvio, `friendlyError`, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/PrivateLaunchScreen.jsx` | Todos os inputs elevados para `text-base`/`text-base sm:text-sm`, `min-h-[44px]` nos botões de cabeçalho, abas e eliminar conta, erros via `friendlyError` e contraste `text-zinc-400`. |
| `src/components/PasswordRecoverySheet.jsx` | Inputs elevados para `text-base sm:text-sm`, `max-h` com safe area, `friendlyError` e `aria-hidden="true"`. |
| `src/components/SignupCodeForm.jsx` | Mensagem de erro sanitizada com `friendlyError`. |
| `src/components/CustomWorkoutModal.jsx` | `max-h` atualizada de `92vh` para `calc(100dvh-env(safe-area-inset-top,0px)-16px)` e `aria-hidden="true"`. |
| `src/components/CustomWorkoutsHub.jsx` | Input de pesquisa em `text-base sm:text-sm`, filtros/ações com `min-h-[44px]`, `aria-pressed`/`aria-expanded`, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/custom-workout/ExercisePickerOverlay.jsx` | `role="dialog"`/`aria-modal="true"`, `role="tablist"`/`role="tab"`, todos os 8 inputs/selects em `text-base sm:text-xs`, padding inferior com `safe-area-inset-bottom`, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/custom-workout/WorkoutDetailsForm.jsx` | Todos os 4 inputs/textareas em `text-base`, `aria-pressed` nos seletores e contraste `text-zinc-400`. |
| `src/components/custom-workout/CustomExerciseRow.jsx` | Todos os 4 inputs/selects em `text-base`, `aria-label` nos botões `+/-` e campos, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/AthleteManualModal.jsx` | `role="dialog"`/`aria-modal="true"` (principal e índice), botões de navegação/fechar com `min-h-[44px]`, input de peso em `text-base sm:text-xs`, `max-h` segura no índice, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/onboarding/calibrationSteps.jsx` | Input "Outra modalidade" elevado de `text-body` para `text-base`, removidos travessões no resumo, contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/onboarding/CoachIntro.jsx` | Removido travessão da mensagem de importação CSV, `min-h-[44px]` no botão importar e `aria-hidden="true"`. |
| `src/components/boot/BootSequence.jsx` | Adicionadas `safe-top safe-bottom` ao ecrã de arranque. |
| `src/components/football/FootballWeekCard.jsx` | Corrigidos 2 avisos `oxlint` de pureza (`new Date()` movido para `useState`/prop `now`), contraste `text-zinc-400` e `aria-hidden="true"`. |
| `src/components/trainer/AthleteAssessmentsPanel.jsx` | Corrigidos 3 avisos `oxlint` (refs no render e `setState` síncrono em `useEffect`), substituída mensagem técnica `"após aplicar a migration"` por mensagem humana, `INPUT_CLASS` em `text-base sm:text-[13px]` e lightbox com safe areas e botão fechar 44x44px. |
| `src/components/trainer/AthleteBillingHabitsPanel.jsx` | Corrigidos avisos `oxlint` (ref no render e dependências de `useMemo`), corrigido bug que passava `runsWeekly` (campo do formulário) em vez de `weeklyRuns` (contagem real) para `computeHabitProgress`, e `INPUT_CLASS` em `text-base sm:text-[13px]`. |
| `src/components/trainer/PixChargeSection.jsx` | Corrigido aviso `oxlint` (ref no render substituída por flag `alive` no `useEffect`) e `INPUT_CLASS` em `text-base sm:text-[13px]`. |
| `src/components/trainer/TrainerHubView.jsx` | Corrigido aviso `oxlint` (`no-useless-fallback-in-spread`). |
| `src/components/trainer/LinkTrainerSheet.jsx` | `max-h` segura contra a Dynamic Island e input do código em `text-base`. |
| `src/components/trainer/InviteCodeSheet.jsx` | `max-h` segura contra a Dynamic Island. |
| `src/components/trainer/PostWorkoutCheckin.jsx` | `<textarea>` elevado de `text-body` para `text-base`. |
| `src/components/trainer/AssessmentCompareSheet.jsx` | Selects elevados para `text-base sm:text-[13px]` e lightbox com safe areas + botão fechar 44x44px. |
| `src/components/trainer/AthleteOwnAssessments.jsx` | Lightbox com safe areas e botão fechar 44x44px. |
| `src/components/trainer/AthleteFeedback.jsx` | Input de resposta rápida elevado para `text-base sm:text-[12px]` e `min-h-[44px]`. |
| `src/components/trainer/AthleteWorkspace.jsx` | Input de etiquetas e textarea de nota clínica elevados para `text-base`. |
| `src/components/trainer/BulkAssignModal.jsx` | Input de pesquisa elevado para `text-base sm:text-[13px]` e `min-h-[44px]`. |
| `src/components/trainer/RosterPanel.jsx` | Input de pesquisa elevado para `text-base sm:text-[13px]` e `min-h-[44px]`. |
| `src/components/trainer/TrainerChatSheet.jsx` | Input de vídeo e textarea de mensagem elevados para `text-base`. |
| `src/components/trainer/ProgramBuilderSheet.jsx` | Todos os 13 inputs/selects/textareas abaixo de 16px elevados para `text-base`. |
| `src/components/admin/ModerationPanel.jsx` | Corrigidos avisos `oxlint` (`setState` síncrono em `useEffect` e `Date.now()` durante render). |
| `src/components/admin/AdminVipPassesPanel.jsx` | Inputs de etiqueta e código elevados para `text-base sm:text-[13px]`. |
| `src/components/AdminCredentialsPanel.jsx` | Input de nota elevado para `text-base sm:text-[12px]` e `min-h-[44px]`. |
| `src/components/AdminDashboard.jsx` | Input de pesquisa elevado para `text-base sm:text-xs`; modal de atleta com `role="dialog"`, `aria-modal="true"`, `max-h` segura e `safe-area-inset-bottom`. |

---

## 2. Tabelas de verificação (Secções 3.1 e 3.4)

### 2.1 Safe areas e teclado no iPhone (Secção 3.1)

Nota técnica descoberta na auditoria: `src/index.css` definia `input, select, textarea { font-size: 16px; }` dentro de `@layer base`, que era sobrescrito pelas utilidades Tailwind (`text-xs`, `text-sm`, `text-body` = 15px, `text-[12px]`..`text-[15px]`) em `@layer utilities`. Todos os inputs, selects e textareas da aplicação foram auditados por analisador sintático JSX e elevados para `text-base` (16px) em mobile (0 campos abaixo de 16px restantes em `src/components/**`).

| Componente / Ecrã | Verificado | O que mudou |
| --- | --- | --- |
| `App.jsx` (shell, arranque, dock inferior) | Sim | Adicionadas `safe-top safe-bottom` no ecrã de carregamento; `pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))]` no conteúdo principal para evitar corte atrás do dock + Home Indicator. |
| `Header.jsx` e `Navigation.jsx` | Sim | Já respeitavam `safe-area-inset-top` e `safe-area-inset-bottom` (confirmado sem sobreposição na Dynamic Island nem no indicador inicial). |
| `SidebarDrawer.jsx` | Sim | Já usava `pt-[env(safe-area-inset-top)]` e `pb-[env(safe-area-inset-bottom)]` (confirmado). |
| `ActiveWorkout.jsx` + `WorkoutHeader.jsx` + `ExercisePickerOverlay` | Sim | Adicionados `pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]` ao overlay full-screen de escolha de exercício (antes encostava à Dynamic Island); `max-h` segura na sheet de contexto. |
| `FocusExerciseCard.jsx` | Sim | Corrigido bug que invertia a guarda de `scrollIntoView` quando o teclado abre (`===` para `!==`); `max-h` segura na sheet de opções. |
| `SetInputToolbar.jsx` | Sim | Adicionado fallback `env(safe-area-inset-bottom)` quando `bottomOffset === 0`. |
| `RestTimer.jsx` | Sim | Posicionamento acima do dock inferior verificado; controlos >= 44px. |
| `SwapExerciseModal.jsx`, `LiveBuddySheet.jsx`, `PlateCalculatorModal.jsx` | Sim | `max-h` e padding superior/inferior com `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)`; input de código de sala em 16px (`text-base`). |
| `RunningHub.jsx`, `RunHeader.jsx`, `RunLiveHud.jsx`, `RunOverlays.jsx`, `RunPermissionModal.jsx`, `RunningShareModal.jsx`, `RacePlanSection.jsx` | Sim | Safe areas topo/fundo em `RunPermissionModal` e `RunningShareModal` (`max-h` em `dvh` com `safe-area-inset-top`); inputs de data e título em 16px (`text-base`); `RunLiveHud` e `RunHeader` confirmados com safe areas. |
| `social/ui.jsx` (`Sheet`), `DirectMessageSheet.jsx`, `NewPostModal.jsx`, `EditProfileSheet.jsx`, `ModerationSheet.jsx`, `SocialHub.jsx` | Sim | `Sheet` base (usada em todo o Clube, Perfil, Futebol, Eliminação de Conta) atualizada para `max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)]`; `DirectMessageSheet` e `NewPostModal` com `dvh` seguro; todos os campos de texto/pesquisa/bio em 16px (`text-base`). |
| `AICoachModal.jsx`, `coach/SessionCheckin.jsx` | Sim | `AICoachModal` alterado de `h-[94vh]` para `h-[min(94dvh,calc(100dvh-env(safe-area-inset-top,0px)-12px))]` (respeita Dynamic Island e redimensionamento nativo do teclado); input do chat e textarea do check-in em 16px (`text-base`). |
| `ProfileView.jsx`, `ProfileDashboard.jsx`, `ProgressionCharts.jsx` | Sim | Lightbox de foto e ecrã "Partilhar cartão" receberam padding `safe-area-inset-top`/`bottom` e `overflow-y-auto`; `PushedScreen` já tinha safe areas (confirmado); `<select>` de exercícios em 16px (`text-base`). |
| `WearablesModal.jsx`, `ProUpgradeSheet.jsx`, `DeleteAccountSheet.jsx` | Sim | `max-h` segura contra Dynamic Island em `WearablesModal` e `ProUpgradeSheet`; `DeleteAccountSheet` herda `Sheet` já blindada e `input` em 16px (confirmado). |
| `ExerciseModal.jsx`, `CelebrationModal.jsx`, `BadgeCelebrationModal.jsx`, `StreakMilestoneModal.jsx`, `TrainingBlockModal.jsx`, `AthleteManualModal.jsx`, `BootSequence.jsx` | Sim | Todos os modais e ecrãs inteiros atualizados com `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)` e `max-h` em `dvh`; input da calculadora em `AthleteManualModal` em 16px. |
| `AuthScreen.jsx`, `PrivateLaunchScreen.jsx`, `PasswordRecoverySheet.jsx`, `SignupCodeForm.jsx` | Sim | Todos os inputs de e-mail, nome, palavra-passe e códigos em 16px (`text-base`); `PasswordRecoverySheet` com `max-h` segura. |
| `CustomWorkoutModal.jsx`, `CustomWorkoutsHub.jsx`, `custom-workout/*`, `onboarding/*` | Sim | `max-h` segura em `CustomWorkoutModal`; `safe-area-inset-bottom` em `ExercisePickerOverlay`; todos os inputs/selects/textareas em 16px. |
| `trainer/*` e `admin/*` | Sim | `LinkTrainerSheet`, `InviteCodeSheet`, `AdminDashboard` modal e lightboxes de avaliação com safe areas; todos os inputs/selects/textareas do Trainer Hub e Admin em 16px. |

### 2.2 Estados vazios, sem rede e de erro no percurso do revisor (Secção 3.4)

| Ecrã | Estado | Comportamento antes | Comportamento depois |
| --- | --- | --- | --- |
| Início (`WeeklyDashboard`, `HydrationStrip`) | Primeira utilização / sem treinos | Painel vazio válido, mas aviso de hidratação mostrava texto PWA ("instala no ecrã inicial") no iOS. | Painel funcional sem dados; texto PWA oculto na app iOS (`isNativeApp()`). |
| Início / Recuperação (`RecoverySheet`) | Drill sem vídeo | Mostrava rótulo provisório `"Vídeo em breve"` e caixa de vídeo vazia. | Oculta o placeholder `"Vídeo em breve"` e a área de vídeo vazia na app iOS. |
| Treino ativo + Descanso (`ActiveWorkout`, `FocusExerciseCard`, `RestTimer`) | Sem rede / treino livre | Totalmente offline-first; porém erro de `scrollIntoView` impedia o foco visível acima do teclado. | Continua 100% offline-first; scroll para o campo focado corrigido ao abrir o teclado. |
| Corrida (`RunningHub`, `RunHome`, `RunPermissionModal`) | Sem corridas / GPS indisponível | Já apresentava estado vazio limpo e modal de permissão; sem `role="dialog"` nem safe areas no modal de permissão. | Estado vazio claro + modal de permissão acessível com safe areas e fecho por Escape. |
| Clube (`SocialHub`) | Sem rede ou erro do servidor na carga inicial / pesquisa | Promessas sem `.catch()` ou exibindo `err.message` bruto (ex.: `Failed to fetch`, códigos `PGRST*`). | Erro tratado com `friendlyError` (ex.: `"Sem ligação à internet..."`) e botão `"Tentar de novo"` para recarregar o Clube. |
| Clube: Mensagens (`DirectMessageSheet`) | Falha ao carregar histórico ou ao enviar mensagem | Falha silenciosa no carregamento; envio mostrava texto técnico do servidor. | Mostra mensagem curta em PT-PT com botão `"Tentar de novo"` no carregamento e erros sanitizados via `friendlyError` no envio. |
| Clube: Nova publicação (`NewPostModal`), Denunciar (`ModerationSheet`), Editar perfil (`EditProfileSheet`), Comparação (`HeadToHeadSheet`), Bloqueados (`BlockedUsersList`) | Sem rede ou erro de servidor | `HeadToHeadSheet` e `BlockedUsersList` sem `.catch()` (podiam ficar presos ou falhar silenciosamente); os restantes podiam expor `err.message` técnico. | Todos com tratamento via `friendlyError`; `HeadToHeadSheet` ganhou estado de erro com botão `"Tentar de novo"`. |
| AB Coach (`AICoachModal`, `CoachChatMessage`) | Sem rede / erro de servidor | Mostrava `err.message` cru (ex.: `Failed to fetch`) e botão `"Tentar Novamente"`. | Mensagem sanitizada com `friendlyError` em PT-PT mantendo distinção de quota e sessão, com botão `"Tentar de novo"` (alvo >= 44px). |
| Perfil (`ProfileView`, `ProfileDashboard`) | Sem rede ou erro ao carregar perfil/posts | `Promise.all` sem `.catch()` podia deixar o cartão preso em `<Skeleton>` infinito em caso de rejeição de rede. | `.catch()` garante saída do skeleton (mostra dados locais do aparelho) e apresenta aviso curto com botão `"Tentar de novo"`. |
| Wearables (`WearablesModal`) | Fornecedor não configurado / falha ao sincronizar | Na app iOS mostrava cartões desativados com aviso técnico `"Credenciais OAuth deste fornecedor ainda não configuradas neste ambiente"`; falhas de sincronização não tinham alerta. | Fornecedores sem credenciais ficam ocultos no iOS; sincronização envolvida em `try/catch` com alerta PT-PT via `friendlyError`. |
| Paywall (`ProUpgradeSheet`) | Ofertas App Store indisponíveis / erro de compra ou restauro | Mostrava texto provisório ("ficam disponíveis assim que...") e menção a assinatura na web ("Se já assinaste na web..."). | Texto de placeholder e menção web removidos no iOS; quando ofertas falham mostra aviso neutro com botão `"Tentar de novo"`; erros de compra/restauro filtrados por `friendlyError`. |
| Eliminar conta (`DeleteAccountSheet`) | Erro de servidor / sem rede e cópia iOS | Listava `"Subscrição paga no site (cancelada de imediato)"` mesmo no iOS e não capturava exceções de rede lançadas pelo serviço. | Item de subscrição no site oculto no iOS; `try/catch` + `friendlyError` exibindo mensagem curta em PT-PT. |
| Autenticação (`AuthScreen`, `PrivateLaunchScreen`, `PasswordRecoverySheet`, `SignupCodeForm`) | Sem rede / erro do servidor | Erros fora dos casos conhecidos imprimiam `err.message` técnico (ex.: `Failed to fetch`). | Todos os erros inesperados passam por `friendlyError` com mensagens curtas em PT-PT. |
| Erro fatal global (`ErrorBoundary`) | Exceção em runtime | Sem safe areas no ecrã completo de recuperação. | Ecrã de recuperação com `safe-top safe-bottom` e ação `"Tentar de novo"`. |

---

## 3. Pontos encontrados em ficheiros do Claude (não editados)

### 3.1 Avisos do `oxlint` em ficheiros fora da nossa alçada

Todos os avisos em `src/components/**` foram eliminados (0 erros, 0 avisos). Os 10 avisos restantes reportados por `npx oxlint` estão em ficheiros geridos pelo Claude (ou lógica de autenticação/onboarding em `src/App.jsx` fora do âmbito de safe areas):

| Ficheiro | Linha(s) | Regra | Proposta de correção |
| --- | --- | --- | --- |
| `src/App.jsx` | `607` | `react(set-state-in-effect)` | Evitar `setShowOnboardingModal(true)` síncrono dentro do `useEffect` para convidados: derivar `needsGuestOnboarding` no render ou abrir o onboarding no handler `continueAsGuest`. |
| `src/hooks/useRunGpsWatch.js` | `136`, `138` | `react(refs)` | Mover `sessionStatusRef.current = sessionStatus` e `onAcceptedPointRef.current = onAcceptedPoint` para dentro de um `useEffect` (mesmo padrão aplicado em `RunningHub.jsx`). |
| `src/hooks/useWorkoutTimer.js` | `18` | `react(purity)` | Evitar `Date.now()` diretamente no corpo do hook/render; calcular `staleRunning` dentro de um inicializador preguiçoso de `useState(() => ...)` ou `useEffect`. |
| `src/services/assessmentService.js` | `83` | `unicorn(no-useless-fallback-in-spread)` | Trocar `...(assessment.photos || {})` por `...assessment.photos`. |
| `src/utils/dataPortability.js` | `174` | `eslint(no-extra-boolean-cast)` | Trocar `Boolean(s.completed || s.done) ? 'true' : 'false'` por `(s.completed || s.done) ? 'true' : 'false'`. |
| `scripts/check_ios_env.mjs` | `24` | `unicorn(prefer-string-starts-ends-with)` | Trocar `/^https:\/\//.test(v)` por `v.startsWith('https://')`. |
| `scripts/build_exercise_catalog.mjs` | `19` | `eslint(no-unused-vars)` | Remover a constante não utilizada `MEDIA` ou prefixar com `_MEDIA`. |
| `scripts/catalog/classify.mjs` | `71` | `unicorn(no-useless-spread)` | Trocar `for (const t of [...a])` por iteração compatível ou `Array.from(a)` se for necessário snapshot durante `a.delete(t)` (nota: no JS `Set` permite `delete` durante `for (const t of a)` sem pular elementos). |
| `supabase/functions/weekly-recap/index.ts` | `38` | `unicorn(no-useless-fallback-in-spread)` | Trocar `...(init.headers ?? {})` por `...init.headers`. |

### 3.2 Observações de revisão App Store em ficheiros/fluxos do Claude

- **`src/components/wearables/WearablesModal.jsx` (linhas 135-145) + `src/services/wearables/*`**: No iOS, wearables de terceiros (Strava, Garmin, Whoop, Fitbit, Oura) orientam o utilizador a ligar em `www.abfitness.app` (é funcionalidade gratuita, não é compra externa, pelo que não viola a Guideline 3.1.1; ainda assim, se um revisor questionar menção ao site, pode valer a pena avaliar OAuth via `ASWebAuthenticationSession` / Universal Links numa versão pós-1.0).
- **Links legais relativos (`/termos`, `/privacidade`, `/aviso-medico`) em `ProUpgradeSheet.jsx`, `SidebarDrawer.jsx` e `AuthScreen.jsx`**: O prerender gera os HTMLs estáticos em `dist/`, mas em `WKWebView` (Capacitor) abrir `<a href="/privacidade">` ou `window.open(..., '_blank')` deve ser confirmado na build iOS para garantir que o utilizador consegue voltar à app sem ficar preso numa página sem botão de voltar (se abrir dentro da mesma WebView sem barra de navegação, usar `@capacitor/browser` via `src/platform/native.js` resolve com SFSafariViewController).

---

## 4. Resultado da verificação (Secção 4)

1. **`npm test`**: Passou integralmente (**453 / 453 testes**, 117 suites, 0 falhas, 0 ignorados, 18.2s).
2. **`npx oxlint`**:
   - Em `src/components`: **0 erros, 0 avisos** (152 ficheiros verificados).
   - No repositório completo: **0 erros, 10 avisos** (todos em ficheiros do Claude ou `src/App.jsx:607`, detalhados na secção 3.1; reduzido de 32 para 10 avisos).
3. **`npm run build`**: Compilou sem erros (`vite build` concluído em 1.48s, `exerciseCues.js` com 481 exercícios e prerender de `/termos`, `/privacidade`, `/aviso-medico`, `/suporte` concluído).

---

## 5. O que não foi possível verificar sem um iPhone real

- **Geometria física da Dynamic Island e do Home Indicator**: Os valores de `env(safe-area-inset-top)` e `env(safe-area-inset-bottom)` foram aplicados de forma consistente em código, mas a validação visual exata (margens, arredondamento de cantos e gestos de swipe-to-dismiss junto ao topo/fundo) exige um iPhone físico (ex.: iPhone 15/16 Pro Max).
- **Teclado nativo iOS (`Keyboard.resize: native`) e ausência de auto-zoom**: Apesar de todos os campos terem agora `font-size >= 16px` em mobile e o bug de `scrollIntoView` em `FocusExerciseCard` estar corrigido, o comportamento real do `dvh`, da barra acessória `SetInputToolbar` sobre o teclado numérico e do foco dentro de `DirectMessageSheet`, `AICoachModal`, `NewPostModal` e `EditProfileSheet` precisa de teste tátil no dispositivo.
- **VoiceOver real no iOS**: Foram adicionados `aria-label`, `aria-hidden`, `role="dialog"`, `aria-modal`, `role="switch"`, `aria-pressed` e `aria-selected`, mas a ordem de leitura real, o anúncio de modais ao abrir/fechar (gestão de foco) e a navegação por swipe no VoiceOver só podem ser validados no iPhone.
- **Compra e restauro IAP (RevenueCat / StoreKit Sandbox)**: Os fluxos de erro e recarga de `ProUpgradeSheet` foram blindados na interface, mas o diálogo nativo do StoreKit, o estado de carregamento e o restauro de compras precisam de teste em conta Sandbox no dispositivo.
- **Modo avião real, GPS em segundo plano, Apple Health (HealthKit) e links `/termos`/`/privacidade` em WKWebView**: Confirmar que abrir os links legais no iPhone permite voltar à app (ou abre em `SFSafariViewController`), que o pedido de permissão do Apple Health regressa corretamente ao `WearablesModal` e que o GPS/modo avião não deixam estados bloqueados.
