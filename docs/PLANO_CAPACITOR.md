# Plano Técnico — Projeto Nativo Separado com Capacitor (iOS & Android)

> **Substituído em 30/11/2026 por [`PLANO_APP_STORE.md`](PLANO_APP_STORE.md):** um só repositório em vez de dois, e Sign in with Apple deixa de ser obrigatório (a app não tem login social). A matriz de plugins abaixo continua válida.

> **Princípio arquitetural:** A codebase Web/PWA (`AB-Fitness-main`) continua limpa e independente. O wrapper nativo vive num repositório/diretório irmão (`ab-fitness-native`) que consome o bundle estático (`dist/`) produzido por `npm run build` e ativa capacidades nativas em tempo de execução sem duplicar regras de negócio.

---

## 1. Estrutura do Projeto Separado

```text
AB-Fitness-Workspace/
├── AB-Fitness-main/          # Repositório Web/PWA (React 19 + Vite 8 + Supabase + Vercel)
└── ab-fitness-native/        # Repositório Capacitor 7 (iOS + Android + OTA)
    ├── capacitor.config.ts   # appId: app.abfitness.mobile, webDir: "www"
    ├── ios/                  # Projeto Xcode (Swift, ActivityKit Widget Extension, HealthKit)
    ├── android/              # Projeto Android Studio (Kotlin, ForegroundService, Health Connect)
    ├── scripts/sync-web.sh   # Compila ../AB-Fitness-main/dist -> copia para ./www -> npx cap sync
    └── package.json          # Apenas dependências Capacitor e plugins nativos
```

**Atualizações instantâneas (OTA):** integrar **Capgo (`@capgo/capacitor-updater`)** para publicar correções de interface, catálogo e treino sem esperar revisão da Apple/Google (reservando submissões nas lojas apenas para alterações em código nativo Swift/Kotlin).

---

## 2. Matriz de Plugins Nativos & Mapeamento para Recursos Existentes

| Limitação na Web/PWA | Plugin / Extensão Nativa | Ponto de ligação em `AB-Fitness-main` |
|---|---|---|
| Hápticos silenciosos no iOS Safari (`navigator.vibrate`) | `@capacitor/haptics` (`UIImpactFeedbackGenerator`) | `src/utils/audio.js` (`triggerHaptic`) |
| Descanso invisível no ecrã bloqueado | Widget Extension Swift (`ActivityKit` / Dynamic Island) + Android `ForegroundService` | `src/components/RestTimer.jsx` (`endAtRef`) |
| Sem integração com Apple Health / Google Fit | `capacitor-health` (HealthKit iOS + Health Connect Android): leitura de sono, HRV, FC repouso, peso + escrita de sessões | `src/services/wearables/wearableManager.js` + `src/services/fitnessProfileService.js` |
| GPS suspenso ao bloquear ecrã na corrida | `@capacitor-community/background-geolocation` | `src/hooks/useRunGpsWatch.js` + `src/components/RunningHub.jsx` |
| Lembretes de água dependem da app aberta | `@capacitor/local-notifications` (agendamento recorrente iOS/Android) | `src/utils/hydration.js` (`saveHydrationPrefs`) |
| Voz do coach pausa Spotify/Apple Music | Plugin nativo `AVAudioSession` (`duckOthers` no iOS) / `AudioFocus` (Android) | `src/utils/speech.js` (`speak`) |
| Pagamentos App Store / Google Play | **RevenueCat (`@revenuecat/purchases-capacitor`)** sincronizado via webhook para `profiles.is_pro` (coexiste com Stripe Web) | `src/components/pro/ProUpgradeSheet.jsx` + `src/context/AuthContext.jsx` |

---

## 3. Ponte de Plataforma Recomendada (`src/platform/nativeBridge.js`)

Quando arrancar a fase nativa, criar um único ficheiro fino na Web App com detecção dinâmica (`Boolean(window.Capacitor?.isNativePlatform?.())`) e **zero imports estáticos obrigatórios** para manter o build Web a 100%:

- `nativeHaptic(style)` → chama `Capacitor.Plugins.Haptics` no nativo, cai para `navigator.vibrate` na Web.
- `scheduleHydrationRemindersNative(prefs, targetMl)` → agenda notificações locais nativas ao guardar preferências em `HydrationStrip.jsx`.
- `startRestLiveActivity({ endAt, exerciseName, nextSet })` / `stopRestLiveActivity()` → atualiza Dynamic Island durante o descanso entre séries.
- `syncAppleHealthBiometrics()` → alimenta o mesmo formato normalizado de `computeReadinessIndex` usado por WHOOP/Fitbit/Garmin.

---

## 4. Checklist de Submissão (App Store & Google Play)

1. **Sign in with Apple obrigatório (iOS Guideline 4.8):** ativar Apple OAuth no Supabase Auth + botão em `AuthScreen.jsx` antes de submeter à App Store (obrigatório porque existe login com Google).
2. **Privacidade & Manifests:**
   - `PrivacyInfo.xcprivacy` (iOS 17+ Required Reason APIs para `UserDefaults` / `localStorage`);
   - Declarações claras em `Info.plist`: `NSLocationWhenInUseUsageDescription`, `NSLocationAlwaysAndWhenInUseUsageDescription` (corrida GPS), `NSHealthShareUsageDescription`, `NSHealthUpdateUsageDescription`, `NSCameraUsageDescription` / `NSPhotoLibraryUsageDescription` (fotos do clube);
   - Política de Privacidade e eliminação de conta dentro da app *(já cumprido em `DeleteAccountSheet.jsx` e `/privacidade`)*.
3. **Compras na App (Guideline 3.1.1):** no build nativo iOS/Android, ocultar botões de checkout externo Stripe e usar In-App Purchase (RevenueCat / StoreKit 2 / Google Play Billing), mantendo o mesmo `profiles.is_pro` no Supabase como fonte única de verdade.
4. **Capacidades offline & revisão:** conta demo para revisores da Apple com dados pré-populados e modo convidado funcional em modo avião.

---

## 5. Plano Faseado de Execução (4 Sprints)

1. **Sprint 1 — Shell + Hápticos + Notificações de Hidratação:** inicializar `ab-fitness-native`, configurar Bundle ID (`app.abfitness.mobile`), Splash/Ícones OLED, `@capacitor/haptics` e `@capacitor/local-notifications`.
2. **Sprint 2 — Corrida GPS em Background + Audio Ducking:** integrar `@capacitor-community/background-geolocation` e sessão de áudio `duckOthers` para corridas longas com ecrã desligado.
3. **Sprint 3 — Apple Health / Health Connect + Dynamic Island:** ligar biometria ao `wearableManager.js` e Live Activities ao `RestTimer.jsx`.
4. **Sprint 4 — StoreKit 2 / RevenueCat + Sign in with Apple + TestFlight:** validar fluxo completo de assinatura em sandbox, publicar em TestFlight / Google Internal Testing e ativar Capgo OTA.
