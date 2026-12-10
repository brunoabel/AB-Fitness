# Pendências por fazer

> **Atualizado:** 09/12/2026 · **Responsável:** Bruno Araújo / Bruno Abel Studio (NIF `297261983`)
> **Supabase:** `tegdtjmglvrvgerrtivx` · **Vercel:** `bafitness` · **Produção:** https://www.abfitness.app
>
> Estado: **Falta** = verificado que não está feito. **Confirmar** = só se vê num painel ou num iPhone; não há registo de estar feito.

## Antes de enviar para a Apple

| # | Pendência | Quem | Estado |
|---|---|---|---|
| 1 | Fechar o código da 1.0 (idiomas em curso noutra sessão) | Claude | Em curso |
| 2 | Build novo no TestFlight, só depois dos idiomas (decisão do Bruno, 09/12) | Claude | À espera do ponto 1 |
| 3 | Variáveis `APPLE_*` na Vercel | Bruno | Feito (09/12), falta testar no ponto 11 |
| 4 | Política de privacidade: login com Apple e Google | Claude | Feito e publicado (3 idiomas) |
| 5 | Notas de revisão em inglês: colar no App Store Connect | Bruno | Texto pronto |
| 6 | Faturação do Google Cloud (Gemini) | Bruno | Confirmar |
| 7 | Livro de Reclamações Eletrónico | Bruno | Feito (10/12) |
| 8 | Customer Portal da Stripe | Bruno | Confirmar |
| 9 | App Store Connect: contacto, palavras-passe, privacidade, idade, DSA | Bruno | Confirmar |
| 10 | Modelos de e-mail nos 3 idiomas no Supabase | Bruno | Confirmar |
| 11 | Teste no iPhone com o build novo | Bruno | Falta |
| 12 | Anexar o build e as 3 subscrições e enviar para revisão | Bruno | Falta |

### 1. Fechar o código da 1.0
- No `main` e em produção (`91f2503`): planos de corrida, dicas e fichas técnicas em inglês e os 108 exercícios novos.
- `LiveTrackPage` tem a tradução por gravar e ainda duas frases fixas em português.

### 2. Build novo no TestFlight
O último build (2026120903) saiu do `b71f3a7`. Não leva o `3feee0f`, que corrige o ecrã preso depois da compra. Próximo número: 2026120904 ou a data seguinte.

### 3. Variáveis `APPLE_*` na Vercel
As 4 variáveis estão em Production e o deploy foi refeito a 09/12. A revogação só se confirma ao apagar uma conta criada com a Apple (ponto 11).

### 4. Política de privacidade
A Política e os Termos já descrevem o login com Apple e Google nos 3 idiomas (`9d8f0b5`, `cfd4cfa`).

### 5. Notas de revisão
Texto novo em `tmp/appstore-iap/review-notes-en-v3.txt`, com os nomes dos botões em inglês e os caminhos dos menus corrigidos. Substitui a v2 e a secção 5 de `docs/APP_STORE_FICHA.md`. Antes de gravar, trocar o marcador pela palavra-passe de `review-free@abfitness.app` (no `.env.local`).

### 6. Faturação ativa no Google Cloud (Gemini API)
As notas de revisão dizem à Apple que é usado o plano pago, por isso tem de ser verdade antes do envio.

**Porquê:** só no plano pago a Google garante por contrato que o que a app envia ao Gemini não é usado para treinar modelos. O AB Coach recebe dados de treino e recuperação, por isso isto é uma questão de RGPD.

1. Abre https://console.cloud.google.com/billing.
2. Escolhe o projeto onde foi criada a `GEMINI_API_KEY` (a chave usada pela função `ab-coach`).
3. Se aparecer "free tier" ou "sem conta de faturação", clica em **Link a billing account** e associa um cartão (Pay-as-you-go).
4. Vai a **Budgets & alerts** → **Create budget**:
   - valor mensal: 20 €;
   - alertas a 50 %, 90 % e 100 %.
5. Confirma no ecrã do projeto que diz **Billing account: ativa**.

### 7. Livro de Reclamações Eletrónico
Feito pelo Bruno a 10/12. O link já está no rodapé da app e no menu lateral.

### 8. Customer Portal da Stripe
**Porquê:** o botão **Gerir subscrição** (menu lateral → Conta e Segurança) já está na app, mas só funciona com o portal ativo. Sem ele, quem paga não consegue cancelar nem mudar o cartão sozinho.

1. Abre https://dashboard.stripe.com/settings/billing/portal (confirma que estás em **modo Live**, não Test).
2. Clica em **Activate link** / **Ativar**.
3. Em **Functionality**, liga:
   - **Cancel subscriptions**: cancelamento no fim do período pago;
   - **Update payment methods**;
   - **Invoice history**.
4. Em **Subscriptions → Customers can switch plans**, liga e acrescenta os produtos **PRO** (mensal e, quando existir, anual) e **Personal Trainer**. Assim, quem é PRO muda de plano sem pagar duas subscrições.
5. Em **Business information**, confirma o nome **AB Fitness**, os links para https://www.abfitness.app/termos e https://www.abfitness.app/privacidade e o e-mail de apoio.
6. **Save**.
7. Testa: com uma conta PRO, abre o menu lateral → **Gerir subscrição** e confirma que abre a página da Stripe.

### 9. App Store Connect
1. **App Review Information:** contacto com telefone (`+351...`), palavra-passe de `review@abfitness.app` e, nas notas, a de `review-free@abfitness.app`. Os valores estão no `.env.local`.
2. **App Privacy:** etiquetas conforme `docs/APP_STORE_FICHA.md`, secção 3.
3. **Age Rating:** declarar conteúdo de utilizadores, mensagens e chatbot de IA (secção 4).
4. **Digital Services Act:** estava "In Review" a 05/12.

### 10. Modelos de e-mail no Supabase
Colar `supabase/templates/confirmation.html` e `recovery.html` em **Authentication → Email Templates**. O modelo colado a 04/12 era só em PT-BR.

### 11. Teste no iPhone com o build novo
1. Comprar o mensal e o anual no sandbox: a celebração aparece e o ecrã fecha. Testar também **Restaurar compras**.
2. Corrida com o ecrã bloqueado: GPS, voz e ritmo-alvo.
3. Treino em modo de avião, fechar a app a meio e **Retomar**.
4. Live Activity do descanso, widgets e lembretes.
5. Apple Health e WHOOP. Se a WHOOP falhar, tirar a linha da descrição da loja.
6. Telefone em inglês: app e pedidos de permissão em inglês.
7. Apagar uma conta de teste criada com a Apple (depende do ponto 3).

### 12. Enviar para revisão
Anexar o build novo à versão 1.0 e juntar as 3 subscrições. O lançamento está em modo manual: depois da aprovação, a app só sai quando carregares em publicar.

---

## Depois do lançamento

- Ficha da loja em inglês e PT-BR: textos prontos em `docs/APP_STORE_FICHA_EN_PT-BR.md`, falta colar no App Store Connect.
- Ligar os dias do plano de corrida ao motor de musculação.
- Strava e Garmin: não há chaves na Vercel.
- Registar em `schema_migrations` as migrations aplicadas à mão (20261156, 20261209, 20261211). Até lá, não usar `db push`.
- Sessão de 30 minutos, recomeçar treino a partir de qualquer ecrã, 30 exercícios sem animação.
- v1.2: novo feed e nutrição. v1.3: Apple Watch. Android por decidir.
- Limpeza de ramos antigos; `tmp/` e `data/` no `.gitignore`.

---

## Feito desde 30/11 (verificado a 09/12, salvo indicação)

- App aberta ao público (`PRIVATE_LAUNCH_MODE = false`).
- Preços PRO mensal, PRO anual e Personal Trainer ativos em `/api/stripe-prices`.
- `weekly-recap` e `error-digest` publicados e agendados. O primeiro envio automático do resumo é na segunda, 14/12.
- Contas `review@` (PRO) e `review-free@` (sem PRO) criadas e a entrar com as palavras-passe do `.env.local`.
- Universal Links com o Team ID certo; páginas de termos, privacidade e suporte no ar.
- CI verde no `main` (`91f2503`).
- Auditoria de 08/12, no código: retirar o consentimento de IA, aviso médico, código do PT sem PRO no iOS, texto do consentimento com dados de dispositivos.
- Pelas notas do projeto: acordo de apps pagas ativo, produtos, preços e 6 capturas no App Store Connect, login Apple e Google confirmado pelo Bruno, segredo da WHOOP trocado.
