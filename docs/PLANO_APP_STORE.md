# Plano para pôr a AB Fitness na App Store

> **Data:** 30/11/2026 · Substitui a estrutura de `docs/PLANO_CAPACITOR.md`: o repositório passa a ser um só. A lista de plugins desse documento continua válida.
> **Ferramenta:** Capacitor. A mesma app React passa a correr dentro de uma app iOS nativa, com acesso às funções do iPhone. A versão web continua igual.

## Resumo

- **Sim, é altura de começar.** O código pode ser preparado já, sem a conta Apple (Fase 0).
- **Paga o Apple Developer no início da Fase 1, não no fim.** HealthKit, notificações, Live Activities e TestFlight só se testam num iPhone real com a conta paga.
- **O que só existe na app nativa:** Live Activities e Dynamic Island no descanso, Apple Health, GPS com o ecrã bloqueado, notificações fiáveis, hápticos a sério e a voz do coach a baixar o Spotify em vez de o pausar.
- **Maior impacto no negócio:** dentro da app iOS, a subscrição PRO tem de ser vendida pela Apple (compra dentro da app). A Apple fica com 15 % no Small Business Program. O Stripe continua para quem assina na web.
- **Tempo estimado:** cerca de 4 a 6 semanas de trabalho até à submissão. A revisão da Apple costuma demorar 1 a 3 dias.

---

## O que já está pronto para a revisão da Apple

- **Eliminar a conta dentro da app** (regra 5.1.1(v)): `DeleteAccountSheet.jsx`.
- **Política de privacidade, termos e aviso médico públicos:** `/privacidade`, `/termos` e `/aviso-medico`.
- **Login só com email:** não obriga a Sign in with Apple (regra 4.8).
- **Em falta: denunciar e bloquear no feed.** A regra 1.2 exige que uma app com fotos e publicações dos utilizadores permita denunciar conteúdo e bloquear pessoas. Hoje não existe; entra na Fase 0.
- **Funciona sem rede:** treino offline, fila de sincronização e vídeos guardados.

---

## Estado em 30/11/2026: Fase 0 feita

Decisões: Bundle ID `app.abfitness`, conta Individual, 3,99 €/mês.

- **Feito e verificado:**
  - Capacitor 8.6.3 e projeto Xcode em `ios/`, que compila para o simulador e arranca num iPhone 17 simulado;
  - ícone a partir do logótipo vetorial, ecrã de arranque preto, modo escuro fixo;
  - ponte `src/platform/native.js`;
  - APIs com endereço absoluto e CORS para `capacitor://localhost` (`api/_cors.js`);
  - Universal Links (`public/.well-known/apple-app-site-association` e `src/platform/nativeBoot.js`);
  - service worker e convite de instalação desligados na app;
  - checkout Stripe escondido no iPhone;
  - hápticos nativos;
  - denunciar e bloquear (folha no feed e na ficha do amigo, separador Moderação no admin, migration `20261152`).
- **Passa para a Fase 1 (precisa da conta Apple e de um iPhone real):**
  - Team ID `SL743YKBUB` já no ficheiro `apple-app-site-association` (feito em 2026-11-30);
  - ativar Associated Domains e a capability **HealthKit** no Xcode;
  - login dos wearables dentro da app (abrir a Strava ou a WHOOP numa janela segura do iOS e voltar à app).
- **Comandos:** `npm run ios:sync` (compila a web e copia para o Xcode) e `npm run ios:open` (abre o projeto no Xcode).

---

## Fase 0: preparar o código (eu, sem conta Apple, cerca de 1 semana)

Nada disto muda a versão web.

1. **Capacitor no mesmo repositório:** `npx cap add ios` cria a pasta `ios/` (projeto Xcode) ao lado de `src/`. Um só repositório, um só build (`npm run build` e depois `npx cap sync`).
2. **Bundle ID:** a identidade permanente da app na Apple; não se muda depois de publicada. Proposta: `app.abfitness`.
3. **Ponte de plataforma (`src/platform/native.js`):** um único ponto de entrada que sabe se a app está no iPhone ou na web, e chama a função nativa ou o equivalente web (hápticos, notificações, saúde, áudio).
4. **APIs com endereço absoluto:** dentro da app, `/api/...` passa a `https://www.abfitness.app/api/...`. Isto obriga a:
   - autorizar a origem da app (`capacitor://localhost`) nas APIs da Vercel;
   - acrescentar essa origem à lista de origens do checkout.
5. **Links que abrem a app (Universal Links):** o ficheiro `apple-app-site-association` no domínio faz com que estes links abram a app em vez do Safari:
   - confirmação de email;
   - repor palavra-passe;
   - regresso do login da WHOOP, da Strava e dos outros wearables.
6. **Desligar o que é só da web dentro da app:**
   - o service worker;
   - o convite para "instalar a app";
   - os botões de pagamento Stripe (a regra 3.1.1 proíbe vender a subscrição fora da Apple dentro da app);
   - o "Gerir subscrição" da Stripe.
7. **Ecrã e teclado:** áreas seguras (notch e Dynamic Island), barra de estado preta, teclado sem empurrar o layout.
8. **Ecrã de arranque nativo:** preto, com o logótipo, a passar sem salto para a nossa abertura animada.
9. **Denunciar e bloquear no feed (regra 1.2):** botão "Denunciar" nas publicações e "Bloquear" nos perfis, uma tabela de denúncias e a moderação no painel de admin.

---

## Fase 1: funcionalidades nativas (eu; tu pagas o Apple Developer no início)

- **Bloco 1 feito e verificado no simulador (30/11/2026):**
  - `Info.plist` atualizado (`pt-PT`, `ITSAppUsesNonExemptEncryption = false`, descrições de câmara, fotos e localização em uso) + `PrivacyInfo.xcprivacy` registado no Xcode;
  - notificações locais (`@capacitor/local-notifications`) via `src/platform/nativeNotifications.js`: fim do descanso em `RestTimer.jsx` e lembretes recorrentes de água em `hydration.js` / `HydrationStrip.jsx`;
  - voz do coach nativa (`CoachSpeechPlugin.swift` + `AppBridgeViewController.swift`) com `AVAudioSession` `.duckOthers` e `AVSpeechSynthesizer`, ligada a `src/utils/speech.js` (baixa a música sem a pausar).
  - *Nota:* falta acrescentar o lembrete de treino nas notificações locais e validar o *ducking* com áudio real num iPhone físico.
- **Bloco 2 feito e verificado no simulador (30/11/2026):**
  - Live Activity & Dynamic Island do descanso (`ios/App/Shared/RestTimerAttributes.swift`, extensão `RestTimerWidgetExtension` em `ios/App/RestTimerWidget/`, `NSSupportsLiveActivities = true`);
  - plugin Capacitor local `RestLiveActivityPlugin.swift` + ponte `src/platform/nativeLiveActivity.js` ligada a `RestTimer.jsx` (iniciar, pausar, retomar, `+15s`, limpar e terminar sem servidor de push, seguindo o `STYLESEED.md`).
- **Bloco 3 feito e verificado no simulador (30/11/2026):**
  - Apple Health (`AppleHealthPlugin.swift`, `appleHealthService.js`, `wearableManager.js`, `WearablesModal.jsx`, `WearableReadinessCard.jsx`, `DailyBriefing.jsx`, `activeWorkoutHelpers.js`): leitura de sono, HRV, FC em repouso, peso e passos + escrita de treinos/corridas;
  - consentimento explícito desligado por defeito antes de enviar métricas do Apple Health ao AB Coach (regra 5.1.3, em `coachService.js` e `WearablesModal.jsx`) + atualização da Política de Privacidade (`src/legal/privacidade.js`);
  - GPS em segundo plano (`BackgroundLocationPlugin.swift`, `src/platform/nativeLocation.js`, `src/hooks/useRunGpsWatch.js`, `UIBackgroundModes = location` e `NSLocationAlwaysAndWhenInUseUsageDescription` no `Info.plist`).
  - *Nota:* falta ativar a capability **HealthKit** com o Team ID no Xcode e validar leitura/escrita reais + GPS com ecrã bloqueado num iPhone físico.

É isto que faz a Apple aceitar a app. Sem funções nativas, uma app que só embrulha um site é recusada (regra 4.2).

| Função | Como | Onde liga na app |
|---|---|---|
| Hápticos reais | `@capacitor/haptics` | `triggerHaptic` em `utils/audio.js` |
| Descanso no ecrã bloqueado e na Dynamic Island | Live Activity (extensão em Swift, ActivityKit), iniciada pela própria app, sem servidor de push | `RestTimer.jsx` |
| Notificações | `@capacitor/local-notifications`: fim do descanso, lembretes de água e lembrete de treino | `RestTimer.jsx`, `utils/hydration.js` |
| Apple Health | HealthKit: ler sono, HRV, FC em repouso, peso e passos; escrever treinos e corridas | `wearableManager.js` (mesmo formato da WHOOP) |
| Corrida com o ecrã bloqueado | GPS em segundo plano | `useRunGpsWatch.js`, `RunningHub.jsx` |
| Voz do coach sobre a música | sessão de áudio `duckOthers` | `utils/speech.js` |

**Cuidado com os dados de saúde (regra 5.1.3):** os dados do Apple Health não podem ir para terceiros sem consentimento explícito. Antes de mandar dados do HealthKit ao AB Coach (Gemini), a app pede autorização, e a política de privacidade diz isso.

---

## Fase 2: compras dentro da app (eu, com dados teus da App Store Connect)

- **Preparação de código feita (30/11/2026):**
  - lógica pura e webhook seguro `api/revenuecat-webhook.js` (`src/utils/revenueCatEntitlements.js`) com coexistência Stripe Web + App Store iOS;
  - ponte `src/platform/nativePurchases.js` e UI App Store com botão obrigatório **"Restaurar compras"** e links legais em `src/components/pro/ProUpgradeSheet.jsx`;
  - variáveis documentadas em `.env.example`.
  - *Falta apenas (quando tiveres conta Apple + RevenueCat):* instalar `@revenuecat/purchases-capacitor`, criar os 3 produtos na App Store Connect, definir `VITE_REVENUECAT_IOS_KEY` e `REVENUECAT_WEBHOOK_AUTH` na Vercel.

1. **RevenueCat** (grátis até 2 500 USD de receita mensal) para gerir as compras da Apple e, mais tarde, da Google.
2. **Produtos na App Store Connect:** PRO mensal, PRO anual e Personal Trainer, com os mesmos benefícios da web.
3. **Webhook RevenueCat para a Supabase:** um endpoint novo grava `is_pro` no perfil, igual ao Stripe. A conta continua a ser a fonte única: quem assina na web também tem PRO no iPhone, e vice-versa.
4. **Botão "Restaurar compras":** obrigatório.
5. **Inscrição no App Store Small Business Program:** comissão de 15 % em vez de 30 %.

---

## Fase 3: conta, ficha da loja e submissão (tu e eu)

- **Preparação da ficha feita (30/11/2026):** rascunho completo pronto a colar em [`docs/APP_STORE_FICHA.md`](APP_STORE_FICHA.md) (metadados PT-PT, produtos IAP, etiquetas de privacidade, notas de revisão em inglês e roteiro de capturas).

**Tu:**
1. **Apple Developer Program:** 99 USD/ano, em https://developer.apple.com/programs/enroll.
   - Como empresário em nome individual, o caminho simples é inscrever-te como **Individual**. Na loja aparece o teu nome como vendedor.
   - Para aparecer "Bruno Abel Studio" é preciso inscrição como Organização, com número D-U-N-S, e isso só vale para entidades com personalidade jurídica.
2. **App Store Connect → Business:**
   - aceitar o acordo de apps pagas;
   - dados bancários;
   - formulários fiscais (W-8BEN para Portugal).
3. Inscrição no **Small Business Program**.

**Eu preparo, tu revês:**
4. **Ficha da app em PT-PT:**
   - nome;
   - subtítulo;
   - descrição;
   - palavras-chave;
   - capturas de ecrã para iPhone de 6,9" e 6,5";
   - URL de suporte e de privacidade.
5. **"Etiquetas de privacidade":**
   - dados de saúde e de fitness;
   - localização;
   - email;
   - fotos;
   - identificadores.
   Todos ligados à conta e nenhum usado para publicidade.
6. **Classificação etária e exportação de cifra:** a app usa só a cifra padrão, por isso está isenta.
7. **Conta de demonstração para o revisor,** com treinos e corridas já registados, e notas de revisão a explicar o HealthKit, o GPS em segundo plano e a Live Activity.
8. **TestFlight:** tu e uns amigos testam durante 1 a 2 semanas e depois submetemos.

---

## Atualizações depois de publicada

- **Interface e treino:** as mudanças podem chegar pela atualização do pacote web, com o Capgo (o "OTA" do plano antigo). A Apple permite-o desde que não mude o propósito da app (regra 2.5.2).
- **Código nativo:** mudanças nativas (Swift, permissões) vão sempre por nova versão na loja.

## Android (Google Play), depois do iOS

O mesmo código Capacitor serve. Faltam:
- a conta Google Play (25 USD, pagamento único);
- o Health Connect no lugar do HealthKit;
- as compras da Google via RevenueCat.

## Decisões tuas antes de começar a Fase 0

1. **Bundle ID:** `app.abfitness` serve? É permanente.
2. **Conta Apple:** Individual (o teu nome na loja) ou Organização (precisa de empresa e D-U-N-S)?
3. **Preços na App Store:** os mesmos 3,99 €/mês? A Apple tem escalões fixos e 3,99 € existe.
