# Ficha da App Store — AB Fitness (PT-PT)

> **Bundle ID:** `app.abfitness` · **SKU sugerido:** `abfitness-ios` · **Idioma principal:** Português (Portugal) (`pt-PT`)

---

## 1. Metadados da Loja (App Store Connect)

- **Nome da app (≤ 30 caracteres):** `AB Fitness` (10)
- **Subtítulo (≤ 30 caracteres):** `Treino, Corrida e Apple Health` (30)
- **Texto promocional (≤ 170 caracteres):** `Planos de força com sobrecarga progressiva, corrida GPS em segundo plano, Dynamic Island no descanso e sincronização Apple Health.` (133)
- **Categorias:**
  - **Primária:** Saúde e Fitness (*Health & Fitness*)
  - **Secundária:** Desporto (*Sports*)
- **Palavras-chave (≤ 100 caracteres, sem espaços após vírgula):**
  `ginasio,musculacao,treino,corrida,gps,apple health,hipertrofia,forca,coach,mesociclo,personal` (94)
- **URL de suporte:** `https://www.abfitness.app/suporte` (e e-mail de contacto `brunoaaraujo2005@gmail.com`)
- **URL de privacidade:** `https://www.abfitness.app/privacidade`
- **URL de marketing:** `https://www.abfitness.app`

### Descrição (PT-PT)

Treina com método, sem distrações. A AB Fitness junta planeamento de força, corrida GPS e recuperação fisiológica numa só aplicação rápida, desenhada para funcionar dentro e fora do ginásio — mesmo sem rede.

**TREINO DE FORÇA COM MÉTODO**
- Planos personalizados a partir do teu nível, objetivo, equipamento disponível e lesões a proteger.
- Mesociclos de 5 semanas com progressão de carga, RIR alvo e semana de deload planeada.
- Cronómetro de descanso com **Live Activity e Dynamic Island** no ecrã bloqueado, notificações nativas e hápticos táteis.
- Biblioteca de exercícios com demonstrações visuais em vídeo guardadas no dispositivo.

**CORRIDA GPS E AUDIO-COACH**
- Rastreamento GPS em segundo plano mesmo com o ecrã bloqueado, com cálculo de parciais (splits), altimetria e ritmo.
- Feedback de voz do coach em português que baixa o volume da tua música (Spotify / Apple Music) sem a pausar.

**APPLE HEALTH E PRONTIDÃO DIÁRIA**
- Integração direta com o **Apple Health (HealthKit)** para ler sono, variabilidade cardíaca (HRV), frequência cardíaca em repouso, peso e passos, e registar treinos e corridas concluídas.
- Compatível também com WHOOP, Garmin, Fitbit e Strava.
- Mapa de recuperação muscular e índice de prontidão diária antes de cada sessão.

**AB COACH & CLUBE**
- Assistente de treino com IA (AB Coach) para ajustar sessões, trocar exercícios e responder a dúvidas. A partilha de métricas do Apple Health com a IA é opcional e desligada por omissão.
- Clube privado de amigos com partilha de sessões, selo Respect, denúncia de publicações e bloqueio de utilizadores.

**PRIVACIDADE E CONTROLO**
- Sem publicidade nem rastreamento de terceiros.
- Eliminação completa da conta e de todos os dados diretamente dentro da aplicação.

Subscrições **AB Fitness PRO** e **Personal Trainer** disponíveis com renovação automática mensal ou anual. O pagamento é cobrado na conta Apple após confirmação; a renovação é cobrada até 24 horas antes do fim do período em curso, podendo cancelar a qualquer momento nas Definições da sua conta Apple.
Termos de Utilização: https://www.abfitness.app/termos
Política de Privacidade: https://www.abfitness.app/privacidade

---

## 2. Produtos de Compra na App (App Store Connect + RevenueCat)

- **Grupo de subscrições sugerido:** `AB Fitness Assinaturas`
- **Entitlements RevenueCat:** `pro` e `trainer` (o entitlement `trainer` inclui todos os benefícios de `pro`).
- **Webhook RevenueCat:** `https://www.abfitness.app/api/revenuecat-webhook` (cabeçalho `Authorization: Bearer <REVENUECAT_WEBHOOK_AUTH>`).

| Plano | Product ID (App Store Connect) | Entitlement RevenueCat | Preço base (EUR) | Periodicidade |
|---|---|---|---|---|
| AB Fitness PRO Mensal | `app.abfitness.pro.monthly` | `pro` | 3,99 € | 1 mês (14 dias grátis opcionais) |
| AB Fitness PRO Anual | `app.abfitness.pro.annual` | `pro` | ~38,99 € (escalão Apple equivalente) | 1 ano |
| AB Fitness Personal Trainer | `app.abfitness.trainer.monthly` | `trainer` | Escalão equivalente ao plano Web | 1 mês |

---

## 3. Etiquetas de Privacidade (App Privacy Nutrition Labels)

- **Rastreamento entre apps/sites (App Tracking Transparency):** **Não** (`NSPrivacyTracking = false`, sem IDFA nem SDKs de publicidade).
- **Dados recolhidos (todos ligados à identidade do utilizador; nenhum usado para publicidade ou rastreamento):**

| Categoria Apple | Exemplos na app | Finalidade | Ligado à conta? | Rastreamento? |
|---|---|---|---|---|
| **Saúde e Fitness** | Sono, HRV, FC repouso, peso, passos (Apple Health), lesões, fadiga muscular, treinos e corridas | Funcionalidade da app | Sim | Não |
| **Localização (Precisa)** | Percurso GPS durante corridas ativas (inclui segundo plano) | Funcionalidade da app | Sim | Não |
| **Informação de Contacto** | Endereço de e-mail, nome | Funcionalidade da app, gestão de conta | Sim | Não |
| **Conteúdo do Utilizador** | Fotos de perfil/treino e publicações no clube, mensagens no AB Coach | Funcionalidade da app | Sim | Não |
| **Identificadores** | ID de utilizador (Supabase UUID) | Funcionalidade da app, validação de compras | Sim | Não |
| **Compras** | Histórico de subscrições App Store (via RevenueCat) | Funcionalidade da app, gestão de conta | Sim | Não |
| **Diagnóstico (Outros dados de diagnóstico)** | Registos de erros de runtime da aplicação (`client_errors`) | Funcionalidade da app (estabilidade e correção de falhas) | Sim | Não |

---

## 4. Classificação Etária e Exportação de Cifra

- **Questionário atual da App Store Connect (escalões `4+`, `9+`, `13+`, `16+`, `18+`):**
  - Declarar **Conteúdo Gerado por Utilizadores (UGC)** no Clube privado: ativo, com filtro automático no cliente e no servidor, denúncia na app, bloqueio imediato de utilizadores, moderação por painel próprio e remoção em até 24 horas (esperado enquadramento entre `13+` e `16+` consoante avaliação da Apple para UGC social e chat privado entre amigos).
  - Declarar **Chatbot de Inteligência Artificial (AB Coach)**: ativo, com avisos explícitos no [Aviso Médico e de IA](/aviso-medico) e na interface de que se trata de IA informativa sem valor diagnóstico.
  - Declarar **Sem** violência, nudez, jogo a dinheiro real, álcool/tabaco/drogas nem acesso irrestrito à web aberta.
- **Exportação de cifra:** `ITSAppUsesNonExemptEncryption = NO` já configurado em `ios/App/App/Info.plist` (a app usa apenas HTTPS/TLS padrão do sistema iOS, isenta de documentação de exportação).

---

## 5. Notas de Revisão (App Review Notes — em inglês, prontas a colar)

```text
Thank you for reviewing AB Fitness.

Demo Account (pre-populated with workouts, runs, and active PRO status for testing — email already confirmed):
- Email: demo.ines@abfitness.test (ou outro e-mail demo confirmado — confirmar credenciais abaixo antes de submeter)
- Password: [PREENCHER PALAVRA-PASSE DA CONTA DEMO]

Native iOS Capabilities & Policy Compliance Notes:
1. Live Activities & Dynamic Island (ActivityKit / WidgetKit):
   Open any workout -> mark a set complete (or tap the rest timer) to start a live rest countdown on the Lock Screen and Dynamic Island, supporting +15s, pause/resume, and skip.
2. Apple Health (HealthKit) & Guideline 5.1.3 Consent:
   Open Profile -> Devices & Wearables -> "Conectar Apple Health". The app reads sleep, HRV, resting heart rate, weight, and daily steps to compute physiological readiness, and writes completed workouts/runs via HKWorkoutBuilder.
   By default, Apple Health metrics stay on-device and are NOT sent to our AI assistant (AB Coach / Google Gemini) unless the user explicitly enables the opt-in toggle "Partilhar com o AB Coach (IA)" inside the Apple Health card.
3. Third-Party AI Assistant & Server-Side Consent (Guideline 5.1.2(i)):
   AB Coach uses Google Gemini (paid Google Cloud API tier, no training on user prompts) to answer training questions and adjust workouts. Before any message is sent to Google Gemini, the app presents an explicit opt-in AI disclosure and consent modal recording consent server-side (`profiles.ai_consent_at` via `set_ai_consent`). The server (`ab-coach` Edge Function) strictly enforces `has_ai_consent()` and rejects requests without prior user consent. Users can also opt out of sharing Apple Health data with AI independently.
4. Pix for Independent Personal Trainers (Guidelines 3.1.1, 3.1.3(e) & 3.1.5):
   All digital subscriptions for AB Fitness (PRO Monthly, PRO Annual, and Personal Trainer software plan) inside the iOS app are sold exclusively via Apple In-App Purchase (StoreKit 2 / RevenueCat), with a "Restaurar compras" button and no external checkout links or VIP promo-code input on iOS.
   Separately, the Trainer Hub allows independent Brazilian personal trainers to record offline/real-world 1-on-1 coaching fees with their existing clients using a static Pix BR Code (QR / copy-paste) paid directly between client and trainer outside the app. AB Fitness does not process Pix payments, charges no fee, and marking a coaching fee as paid NEVER unlocks any digital feature or subscription inside the app.
5. Background Location (CoreLocation):
   Open the Run tab -> Start Run. Background GPS updates (`allowsBackgroundLocationUpdates = true`) are activated strictly while a run session is active and stopped immediately when paused or ended.
6. Audio Ducking & Local Notifications:
   Voice cues during runs/rest use AVAudioSession (.playback, .duckOthers) so background music lowers briefly instead of pausing. Rest completion and hydration reminders schedule local notifications.
7. UGC Moderation (Guideline 1.2) & Account Deletion (Guideline 5.1.1(v)):
   The social feed includes Report ("Denunciar") and Block ("Bloquear") actions on posts and friend profiles, backed by automated text filtering and a dedicated moderation queue reviewed within 24 hours. Full in-app account deletion is available under Profile -> Settings -> Delete Account ("Eliminar conta") and on the access gate screen.
```

---

## 6. Roteiro de Capturas de Ecrã (iPhone 6,9" e 6,5")

Capturar no Simulador **iPhone 17 / 18 Pro Max** (6,9") e redimensionar se necessário para 6,5":
1. **Painel semanal + Prontidão & Hidratação** (visão geral limpa em modo escuro OLED).
2. **Treino ativo com Dynamic Island / Cronómetro de descanso** (mostrar séries, carga e descanso).
3. **Mapa de Recuperação Muscular** (visual de fadiga por grupo muscular).
4. **Corrida GPS com mapa e splits** (percurso, ritmo e altimetria).
5. **Dispositivos & Wearables (Apple Health)** (HRV, sono, prontidão e controlo de privacidade).
6. **AB Coach** (ajuste de treino personalizado).
