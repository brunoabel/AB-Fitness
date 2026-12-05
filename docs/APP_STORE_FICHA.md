# Ficha da App Store — AB Fitness (PT-PT)

> **Bundle ID:** `app.abfitness` · **SKU sugerido:** `abfitness-ios` · **Idioma principal:** Português (Portugal) (`pt-PT`)

---

## 1. Metadados da Loja (App Store Connect)

- **Nome da app (≤ 30 caracteres):** `AB Fitness` (10)
- **Subtítulo (≤ 30 caracteres):** `Treino, Corrida e Apple Health` (30)
- **Texto promocional (≤ 170 caracteres, muda sem nova versão, não conta para a pesquisa):**
  - **Em uso (campanha de Ano Novo, até meados de janeiro):** `2027 começa com método: plano de força à tua medida, corrida do 5K à maratona e recuperação muscular num só lugar. Começa hoje, ao teu ritmo.` (141)
  - **Base (voltar a este depois da campanha):** `Força, corrida e recuperação numa só app. O mapa muscular mostra o que já recuperou e o plano diz-te o que treinar hoje. Treina com método, não ao acaso.` (153)
- **Categorias:**
  - **Primária:** Saúde e Fitness (*Health & Fitness*)
  - **Secundária:** Desporto (*Sports*)
- **Palavras-chave (≤ 100 caracteres, sem espaços após vírgula):**
  `ginasio,musculacao,exercicios,plano,personal,maratona,hipertrofia,forca,gps,recuperacao,running,ia` (98)
  - Não repetir palavras do nome (AB, Fitness) nem do subtítulo (Treino, Corrida, Apple, Health): a Apple já as indexa e combina-as com estas (ex.: "plano" + "treino").
  - Sem marcas de terceiros (Strava, Garmin, WHOOP), mesmo integradas: diretriz 2.3.7.
  - Candidatas para o próximo teste: rotina, coach, futebol, halteres, trainer.
- **URL de suporte:** `https://www.abfitness.app/suporte` (e e-mail de contacto `brunoaaraujo2005@gmail.com`)
- **URL de privacidade:** `https://www.abfitness.app/privacidade`
- **URL de marketing:** `https://www.abfitness.app`
- **Versão:** `1.0` (igual a `MARKETING_VERSION` no Xcode) · **Copyright:** `2026 Bruno Araujo`
- **Informação para a revisão:** conta de demonstração dedicada com PRO ativo e histórico, mais uma segunda conta sem PRO (`review-free@abfitness.app`) para o revisor testar a compra em Menu lateral > "AB Fitness PRO" (credenciais só no App Store Connect, nunca no repositório). Notas em inglês em `tmp/marketing/appstore-art/review-notes-en.txt`. Lançamento: **manual** na primeira versão.

### Descrição (PT-PT)

> Texto simples, pronto a colar (a App Store não interpreta negrito nem markdown). Não conta para a pesquisa; serve para converter. 2837 de 4000 caracteres. Só a WHOOP está configurada (2026-12-05); Garmin, Fitbit e Strava ficam fora da descrição até terem chave real e serem testadas no build de produção (diretriz 2.3.1).

```text
Força, corrida e recuperação numa só app, que te diz o que treinar hoje.

A AB Fitness olha para o teu corpo antes de cada sessão. O mapa de recuperação mostra que músculos já estão prontos, a prontidão diária junta o teu sono e o teu coração, e o plano ajusta-se ao teu dia. Funciona dentro e fora do ginásio, mesmo sem rede.

FORÇA COM MÉTODO
• Plano criado a partir do teu nível, objetivo, equipamento e lesões a proteger.
• Com o PRO: mesociclos de 5 semanas com progressão de carga, esforço alvo (RIR) e semana de deload.
• Descanso no ecrã bloqueado e na Dynamic Island, com hápticos e notificações.
• Vídeo de demonstração de cada exercício, guardado no telemóvel para treinar sem rede.

CORRIDA GPS
• GPS em segundo plano, mesmo com o ecrã bloqueado: distância, ritmo, parciais e altimetria.
• Sessões guiadas por voz em português (Z2, limiar, intervalados, longão), que baixam o volume da tua música sem a pausar.
• Planos de prova do 5K à maratona, semana a semana.
• Recordes automáticos e meta semanal de quilómetros.

RECUPERAÇÃO E PRONTIDÃO
• Mapa de recuperação muscular: verde pronto, âmbar em recuperação, vermelho crítico.
• Prontidão diária a partir do sono, da variabilidade cardíaca (HRV) e da frequência cardíaca em repouso.
• Apple Health: lê sono, HRV, frequência cardíaca, peso e passos, e regista os teus treinos e corridas.
• Compatível com WHOOP.

FUTEBOL
• Para quem joga futebol de 11: o plano organiza-se à volta do dia de jogo, com prevenção de lesões, e a carga dos treinos de equipa e dos jogos entra na tua fadiga.

AB COACH, O TEU ASSISTENTE COM IA
• Ajusta sessões, troca exercícios e responde às tuas dúvidas de treino (5 mensagens por dia no plano gratuito, até 50 com o PRO).
• Partilhar dados do Apple Health com o Coach é opcional e vem desligado.

CLUBE
• Treina com amigos: feed de treinos e corridas, Respect, ranking semanal, duelos em quilómetros e desafio mensal.
• Cartão de atleta com os teus números, pronto a partilhar.

PARA PERSONAL TRAINERS
• Acompanha alunos, atribui programas, regista avaliações e compara a evolução de cada um.

PRIVACIDADE
• Sem publicidade nem rastreamento de terceiros.
• Apagas a conta e todos os dados dentro da app, quando quiseres.

SUBSCRIÇÕES
O AB Fitness PRO inclui o mesociclo com deload planeado, mais mensagens diárias com o AB Coach e o escudo de sequência. O plano Personal Trainer inclui o Trainer Hub com alunos ilimitados e tudo o que o PRO desbloqueia.
AB Fitness PRO e Personal Trainer, com renovação automática mensal ou anual. O pagamento é cobrado na conta Apple após confirmação. A renovação é cobrada até 24 horas antes do fim do período em curso e podes cancelar a qualquer momento nas definições da tua conta Apple.

Termos de Utilização: https://www.abfitness.app/termos
Política de Privacidade: https://www.abfitness.app/privacidade
```

---

## 2. Produtos de Compra na App (App Store Connect + RevenueCat)

- **Grupo de subscrições sugerido:** `AB Fitness Assinaturas`
- **Entitlements RevenueCat:** `pro` e `trainer` (o entitlement `trainer` inclui todos os benefícios de `pro`).
- **Webhook RevenueCat:** `https://www.abfitness.app/api/revenuecat-webhook` (cabeçalho `Authorization: Bearer <REVENUECAT_WEBHOOK_AUTH>`).

| Plano | Product ID (App Store Connect) | Entitlement RevenueCat | Preço base (EUR) | Periodicidade |
|---|---|---|---|---|
| AB Fitness PRO Mensal | `app.abfitness.pro.monthly` | `pro` | 3,99 € | 1 mês (14 dias grátis opcionais) |
| AB Fitness PRO Anual | `app.abfitness.pro.annual` | `pro` | 39,99 € (a Apple não tem escalão de 38,99 €) | 1 ano |
| AB Fitness Personal Trainer | `app.abfitness.trainer.monthly` | `trainer` | 12,99 € (R$ 39,90 no Brasil) | 1 mês |

**Localização pt-PT de cada produto** (App Store Connect: nome visível até 35 caracteres, descrição até 55):

| Product ID | Nome de referência | Nome visível | Descrição |
|---|---|---|---|
| `app.abfitness.pro.monthly` | PRO Mensal | AB Fitness PRO Mensal | Coach IA, plano adaptativo e análise de recuperação |
| `app.abfitness.pro.annual` | PRO Anual | AB Fitness PRO Anual | Todo o PRO durante 12 meses, com desconto |
| `app.abfitness.trainer.monthly` | Personal Trainer Mensal | AB Fitness Personal Trainer | Mais alunos no Trainer Hub e tudo do PRO |

**RevenueCat, offering `default` (Current):** pacote `$rc_monthly` com `app.abfitness.pro.monthly`, `$rc_annual` com `app.abfitness.pro.annual` e pacote personalizado `trainer` com `app.abfitness.trainer.monthly` (o código encontra-o pelo identificador que contém `trainer`, em `src/platform/nativePurchases.js`).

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

Demo Account (pre-populated with workouts, runs, friend activity, and active PRO status for testing — email already confirmed):
- Email: review@abfitness.app
- Password: [COLAR APP_REVIEW_DEMO_PASSWORD de .env.local ANTES DE SUBMETER]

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
