# Pendências por fazer

> **Data:** 30/11/2026 · **Responsável:** Bruno Araújo / Bruno Abel Studio (NIF `297261983`)
> **Supabase:** `tegdtjmglvrvgerrtivx` · **Vercel:** `bafitness` · **Produção:** https://www.abfitness.app
>
> Ordenadas da mais importante para a menos importante. As 3 primeiras são obrigações legais ou de proteção de dados e devem estar feitas antes de abrir ao público.

| # | Pendência | Porquê | Tempo |
|---|---|---|---|
| 1 | Faturação ativa no Google Cloud (Gemini) | RGPD: dados de treino e saúde no AB Coach | 10 min |
| 2 | Livro de Reclamações Eletrónico | Obrigatório por lei para vender online em Portugal | 15 min |
| 3 | Customer Portal da Stripe | Quem paga tem de conseguir cancelar sozinho | 10 min |
| 4 | Teste real ponta a ponta | Confirmar tudo em produção antes do público | 45 min |
| 5 | Abrir ao público | Lançamento | 5 min |
| 6 | Preço anual do PRO | Mais receita e menos cancelamentos | 10 min |
| 7 | Preço do plano Personal Trainer | Ativa o botão "Sou Personal Trainer" | 10 min |
| 8 | Resumo semanal por e-mail | Ativa o e-mail de segunda-feira | 30 min |
| 9 | Chaves de Fitbit, Strava e Garmin | Opcional: ligar mais wearables | 20 min cada |
| 10 | Sem urgência | App nativa, segurança extra, limpeza | — |

---

## 1. Faturação ativa no Google Cloud (Gemini API)

**Porquê:** só no plano pago a Google garante por contrato que o que a app envia ao Gemini não é usado para treinar modelos. O AB Coach recebe dados de treino e recuperação, por isso isto é uma questão de RGPD.

1. Abre https://console.cloud.google.com/billing.
2. Escolhe o projeto onde foi criada a `GEMINI_API_KEY` (a chave usada pela função `ab-coach`).
3. Se aparecer "free tier" ou "sem conta de faturação", clica em **Link a billing account** e associa um cartão (Pay-as-you-go).
4. Vai a **Budgets & alerts** → **Create budget**:
   - valor mensal: 20 €;
   - alertas a 50 %, 90 % e 100 %.
5. Confirma no ecrã do projeto que diz **Billing account: ativa**.

---

## 2. Livro de Reclamações Eletrónico (ASAE)

**Porquê:** obrigatório para quem vende online a consumidores em Portugal. O link no rodapé da app já existe; falta o registo.

1. Abre https://www.livroreclamacoes.pt e escolhe **Operadores Económicos** → **Registar**.
2. Entra com a Chave Móvel Digital ou com as credenciais do Portal das Finanças do NIF `297261983`.
3. Preenche os dados do operador: **Bruno Abel Studio**, NIF `297261983`, morada fiscal e e-mail de contacto.
4. Acrescenta o estabelecimento:
   - tipo: **Loja online / comércio eletrónico**;
   - nome: **AB Fitness**;
   - endereço eletrónico: `https://www.abfitness.app`;
   - atividade: aplicação de treino por subscrição;
   - entidade reguladora: **ASAE**.
5. Submete e guarda o comprovativo (PDF) junto do registo de atividades de tratamento (ROPA).
6. Confirma que recebeste o e-mail de confirmação do registo. A partir daí, as reclamações chegam a esse e-mail e tens 15 dias úteis para responder.

---

## 3. Customer Portal da Stripe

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

---

## 4. Teste real ponta a ponta em produção

Faz isto num telemóvel, primeiro numa janela anónima e depois na app instalada. Anota o que falhar e manda-me.

**Conta**
1. Regista uma conta nova em https://www.abfitness.app com um e-mail real (Gmail ou Outlook).
2. Confirma que o e-mail chega de `no-reply@abfitness.app`, fora do spam e em PT-PT, e que o link entra na conta.
3. Testa **Repor palavra-passe**.
4. Faz o onboarding. Para testar o futebol, escolhe **Futebol**, marca o dia do jogo e a posição.

**Treino**
5. Vê a abertura (barra a carregar e o logótipo a desenhar-se).
6. Faz um treino curto:
   - confirma que as cargas sugeridas existem no ginásio (halteres de 2 ou 2,5 kg);
   - troca um exercício;
   - fecha a app a meio e confirma que aparece **Retomar**;
   - conclui o treino.
7. Testa **Treino livre** (separador dos treinos personalizados) e o botão **+ Exercício** a meio de um treino.
8. Com o Modo Futebol ativo: regista um treino de equipa no cartão **Semana de jogo** e confirma que o mapa de recuperação mostra as pernas mais cansadas. Faz o treino **Prevenção (15 min)**.
9. Faz uma corrida curta ao ar livre: GPS, auto-pause num semáforo e parciais.

**Perfil e social**
10. No **Perfil**:
    - personaliza o cartão (tema e métricas);
    - partilha um Story e confirma que a imagem sai igual ao ecrã;
    - abre cada linha do **Painel**.
11. Liga a WHOOP e confirma que a prontidão aparece no briefing.

**Pagamentos**
12. Faz um checkout de teste do PRO e confirma que o selo e o mesociclo ficam ativos em menos de 30 s.
13. Abre **Gerir subscrição** e cancela (depende do ponto 3).

---

## 5. Abrir ao público

Só depois dos pontos 1 a 4.

1. Diz-me "abre ao público" e eu faço a alteração, o commit e o deploy.
   - Se preferires fazer tu: em `src/config/launchMode.js`, muda `export const PRIVATE_LAUNCH_MODE = true;` para `false`, faz commit e push.
2. Numa janela anónima, confirma que qualquer pessoa já consegue criar conta sem convite.

---

## 6. Preço anual do PRO

**Porquê:** o seletor **Anual / Mensal** já existe no paywall, mas só aparece quando há preço anual. Mostra o preço real e a poupança calculada a partir do mensal (hoje 3,99 €/mês). Sugestão: **29,99 €/ano**, uma poupança de cerca de 37 %. O valor é decisão tua.

1. Abre https://dashboard.stripe.com/products (modo Live) e abre o produto **AB Fitness PRO**.
2. **Add another price**:
   - recorrente;
   - **Yearly**;
   - valor escolhido em EUR.
3. Copia o ID do preço (começa por `price_`).
4. Na Vercel: https://vercel.com → projeto **bafitness** → **Settings → Environment Variables** → **Add**:
   - Name: `STRIPE_PRO_ANNUAL_PRICE_ID`;
   - Value: o `price_...`;
   - Environments: **Production** e **Preview**.
5. **Deployments** → no último deploy, **⋯ → Redeploy**.
6. Confirma em https://www.abfitness.app/api/stripe-prices que `proAnnual` já não aparece como `null`.
7. Abre o paywall na app e confirma que aparece "Anual" com "Poupa X%".

---

## 7. Preço do plano Personal Trainer (9,99 €/mês)

**Porquê:** o botão **Sou Personal Trainer** (menu lateral) já existe. Enquanto não houver preço, responde "ainda não está disponível".

1. Em https://dashboard.stripe.com/products (modo Live), cria o produto **AB Fitness Personal Trainer** com um preço recorrente **mensal de 9,99 €**.
2. Copia o `price_...`.
3. Na Vercel → **bafitness** → **Settings → Environment Variables** → **Add**:
   - Name: `STRIPE_TRAINER_PRICE_ID`;
   - Value: o `price_...`;
   - Environments: **Production** e **Preview**.
4. **Redeploy** do último deploy.
5. Confirma em https://www.abfitness.app/api/stripe-prices que `trainer` já não aparece como `null`.
6. Em https://dashboard.stripe.com/webhooks, confirma que o webhook da app recebe:
   - `checkout.session.completed`;
   - `customer.subscription.created`;
   - `customer.subscription.updated`;
   - `customer.subscription.deleted`.
7. Acrescenta este produto ao Customer Portal (ponto 3, passo 4).

---

## 8. Resumo semanal por e-mail (segunda-feira às 8h)

**Porquê:** o interruptor **Resumo semanal por e-mail** já existe no menu lateral (Preferências) e a função está escrita. Falta a chave de envio, a publicação e o agendamento.

### 8.1 Criar a chave da API do Resend
1. Abre https://resend.com/api-keys → **Create API Key**.
2. Nome: `ab-fitness-weekly-recap`. Permissão: **Sending access**. Domínio: `abfitness.app`.
3. Copia a chave (começa por `re_`). Só aparece uma vez e não a deves partilhar com ninguém, nem comigo.

### 8.2 Gerar o segredo do agendamento
No Terminal, dentro da pasta do projeto:
```
openssl rand -hex 32
```
Copia o resultado. É o `WEEKLY_RECAP_SECRET` e vais usá-lo duas vezes: no passo 8.3 e no 8.5.

### 8.3 Guardar os dois segredos na Supabase
O CLI novo da Supabase falha a ler o `.env` da raiz do projeto. Por isso cria-se uma cópia limpa só com a pasta `supabase/`:
```
mkdir -p /tmp/abf-deploy/supabase/functions
cp supabase/config.toml /tmp/abf-deploy/supabase/
cp -R supabase/functions/weekly-recap /tmp/abf-deploy/supabase/functions/
npx supabase secrets set RESEND_API_KEY=re_COLA_AQUI WEEKLY_RECAP_SECRET=COLA_AQUI --project-ref tegdtjmglvrvgerrtivx --workdir /tmp/abf-deploy
```

### 8.4 Publicar a função
```
npx supabase functions deploy weekly-recap --no-verify-jwt --project-ref tegdtjmglvrvgerrtivx --workdir /tmp/abf-deploy --yes
```
O `--no-verify-jwt` é intencional: a função é chamada pelo agendamento, que se identifica com o segredo, e pelo link "Deixar de receber" do e-mail.

### 8.5 Agendar todas as segundas-feiras
Em https://supabase.com/dashboard/project/tegdtjmglvrvgerrtivx/sql/new cola o SQL abaixo, substitui `COLA_AQUI_O_SEGREDO` pelo mesmo segredo do passo 8.2 e corre:
```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- O segredo fica no Vault (cifrado), nunca no texto do agendamento
select vault.create_secret('COLA_AQUI_O_SEGREDO', 'weekly_recap_secret');

-- Segunda-feira às 08:00 UTC (08:00 em Lisboa no inverno, 09:00 no verão)
select cron.schedule(
  'weekly-recap',
  '0 8 * * 1',
  $$
  select net.http_post(
    url := 'https://tegdtjmglvrvgerrtivx.supabase.co/functions/v1/weekly-recap',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-recap-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'weekly_recap_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);

select jobname, schedule, active from cron.job where jobname = 'weekly-recap';
```
A última linha deve mostrar `weekly-recap | 0 8 * * 1 | true`.

### 8.6 Testar sem esperar pela segunda-feira
1. Na app, abre o menu lateral e liga **Resumo semanal por e-mail**.
2. Pede-me um teste. Eu chamo a função em modo `dryRun` para a tua conta e mostro-te o e-mail tal como sairá, sem o enviar.

---

## 9. *(Opcional)* Chaves de Fitbit, Strava e Garmin

O código já está feito. Enquanto um fornecedor não tiver chaves, o botão aparece desativado e nada se parte. Não consegui confirmar daqui quais já estão na Vercel: vê em **Settings → Environment Variables** se já existem.

1. Cria a aplicação no portal de cada fornecedor:
   - **Strava:** https://www.strava.com/settings/api;
   - **Fitbit:** https://dev.fitbit.com/apps;
   - **Garmin:** https://developer.garmin.com/gc-developer-program (precisa de aprovação da Garmin, pode demorar semanas).
2. Em todos, o **Callback / Redirect URI** é: `https://www.abfitness.app/auth/callback/wearable`.
3. Na Vercel → **bafitness** → **Settings → Environment Variables** (Production e Preview):

| Fornecedor | Variáveis |
|---|---|
| Strava | `VITE_STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` |
| Fitbit | `VITE_FITBIT_CLIENT_ID`, `FITBIT_CLIENT_SECRET` |
| Garmin | `VITE_GARMIN_CLIENT_ID`, `GARMIN_CLIENT_SECRET` |

4. **Redeploy** e testa no menu lateral → **Dispositivos & Wearables**.

A Strava é a mais útil: além de ler as atividades, a app já envia os treinos e as corridas para lá.

---

## 10. Sem urgência

- **App nativa (iOS e Android):** o plano técnico está em `docs/PLANO_CAPACITOR.md`. Desbloqueia o Apple Health e o Health Connect, as Live Activities no descanso e o GPS com o ecrã bloqueado. É um projeto de várias semanas e precisa de contas de programador da Apple (99 USD/ano) e da Google (25 USD, pagamento único).
- **Proteção contra passwords vazadas (Supabase):** só existe no plano Pro da Supabase. Ativa em **Authentication → Policies** quando mudares de plano.
- **CAPTCHA no registo (Cloudflare Turnstile):** só se aparecerem contas falsas em massa. Pede-me e eu ligo o widget.
- **Limpeza:** o ramo antigo `fix/apple-design-award-phase2` já está incluído no `main` e pode ser apagado. Diz-me e eu apago.

---

## Já feito desde a última versão das pendências (27/11 a 30/11)

- Migrações **20261147 a 20261151** aplicadas (temas do cartão, prontidão e preferências, escudo de sequência, resumo semanal, Modo Futebol).
- Função **ab-coach** publicada, com a quota diária fail-closed.
- Todas as correções P2 da auditoria 360 e as 5 melhorias de topo estão em produção.
- Em produção também:
  - cargas reais por equipamento;
  - reorganizar semana;
  - treino livre;
  - importação da Hevy e da Strong;
  - blocos de treino;
  - Modo Futebol;
  - mapa de recuperação detalhado;
  - abertura com o logótipo oficial.
